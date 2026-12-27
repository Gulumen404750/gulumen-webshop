/**
 * Append-only pont főkönyv + UserPointWallet cache.
 * Race condition: optimistic lock (version) + DB CHECK (balance >= 0) + idempotencyKey.
 * Elköltött, visszavonandó pont: pointDebt, későbbi jóváírásból törlesztve.
 */
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { WALLET_UPDATE_MAX_RETRIES, POINT_TX_TYPES, type PointTxType } from './constants'

export class InsufficientPointsError extends Error {
  constructor(message = 'Insufficient points') {
    super(message)
    this.name = 'InsufficientPointsError'
  }
}

export class GamificationSuspendedError extends Error {
  constructor(message = 'Gamification suspended') {
    super(message)
    this.name = 'GamificationSuspendedError'
  }
}

export type ApplyPointDeltaInput = {
  userId: string
  delta: number
  type: PointTxType
  idempotencyKey: string
  reason?: string
  referenceType?: string
  referenceId?: string
  metadata?: Record<string, unknown>
}

type WalletTx = Prisma.TransactionClient

export async function ensurePointWallet(userId: string): Promise<void> {
  await prisma.userPointWallet.upsert({
    where: { userId },
    create: { userId, balance: 0 },
    update: {},
  })
}

async function applyPointDeltaInTx(tx: WalletTx, input: ApplyPointDeltaInput) {
  const delta = Math.trunc(input.delta)
  await tx.userPointWallet.upsert({
    where: { userId: input.userId },
    create: { userId: input.userId, balance: 0 },
    update: {},
  })

  const wallet = await tx.userPointWallet.findUniqueOrThrow({
    where: { userId: input.userId },
  })

  if (wallet.gamificationSuspended && delta > 0) {
    throw new GamificationSuspendedError()
  }

  const debt = Math.max(0, wallet.pointDebt ?? 0)
  let appliedDelta = delta
  let settledDebt = 0
  if (delta > 0 && debt > 0) {
    settledDebt = Math.min(delta, debt)
    appliedDelta = delta - settledDebt
  }

  const newBalance = wallet.balance + appliedDelta
  if (newBalance < 0) {
    throw new InsufficientPointsError()
  }

  const updated = await tx.userPointWallet.updateMany({
    where: { userId: input.userId, version: wallet.version },
    data: {
      balance: newBalance,
      pointDebt: debt - settledDebt,
      version: { increment: 1 },
      lifetimeEarned: delta > 0 ? { increment: delta } : undefined,
      lifetimeRedeemed:
        appliedDelta < 0
          ? { increment: Math.abs(appliedDelta) }
          : settledDebt > 0
            ? { increment: settledDebt }
            : undefined,
    },
  })

  if (updated.count === 0) {
    throw new Error('CONCURRENT_WALLET_UPDATE')
  }

  const transaction = await tx.pointTransaction.create({
    data: {
      userId: input.userId,
      delta: appliedDelta,
      balanceAfter: newBalance,
      type: appliedDelta === 0 && settledDebt > 0 ? POINT_TX_TYPES.POINT_DEBT_SETTLE : input.type,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      metadata: {
        ...(input.metadata ?? {}),
        ...(settledDebt > 0
          ? { requestedCredit: delta, settledDebt, creditedToBalance: appliedDelta }
          : {}),
      } as Prisma.InputJsonValue,
    },
  })

  const freshWallet = await tx.userPointWallet.findUniqueOrThrow({
    where: { userId: input.userId },
  })

  return { transaction, wallet: freshWallet, duplicate: false as const }
}

/** Idempotens: ha már létezik a kulcs, visszaadja a meglévő tranzakciót. */
export async function applyPointDelta(input: ApplyPointDeltaInput) {
  const delta = Math.trunc(input.delta)
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error('Point delta must not be zero')
  }

  const existing = await prisma.pointTransaction.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  })
  if (existing) {
    const wallet = await prisma.userPointWallet.findUnique({ where: { userId: input.userId } })
    return { transaction: existing, wallet, duplicate: true as const }
  }

  for (let attempt = 0; attempt < WALLET_UPDATE_MAX_RETRIES; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => applyPointDeltaInTx(tx, input))
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const dup = await prisma.pointTransaction.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        })
        if (dup) {
          const wallet = await prisma.userPointWallet.findUnique({ where: { userId: input.userId } })
          return { transaction: dup, wallet, duplicate: true as const }
        }
      }
      if (e instanceof Error && e.message === 'CONCURRENT_WALLET_UPDATE') {
        continue
      }
      throw e
    }
  }

  throw new Error('Failed to apply point delta after retries')
}

/** Checkout foglaláshoz: ugyanaz a ledger, külső tranzakcióban. */
export async function applyPointDeltaWithTx(tx: WalletTx, input: ApplyPointDeltaInput) {
  const delta = Math.trunc(input.delta)
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error('Point delta must not be zero')
  }
  const existing = await tx.pointTransaction.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  })
  if (existing) {
    const wallet = await tx.userPointWallet.findUnique({ where: { userId: input.userId } })
    return { transaction: existing, wallet, duplicate: true as const }
  }
  return applyPointDeltaInTx(tx, input)
}

export type ClawBackPointsResult = {
  deducted: number
  debtAdded: number
  duplicate: boolean
}

/**
 * Jóváírt pontok visszavonása. Ha a tárca nem fedezi, a hiány pointDebt-re kerül,
 * és a következő jóváírásból törlesztődik. Nem nyeli el a könyvelési hibát.
 */
export async function clawBackPoints(input: {
  userId: string
  amount: number
  idempotencyKey: string
  reason?: string
  referenceType?: string
  referenceId?: string
}): Promise<ClawBackPointsResult> {
  const amount = Math.max(0, Math.trunc(input.amount))
  if (amount <= 0) return { deducted: 0, debtAdded: 0, duplicate: false }

  const existing = await prisma.pointTransaction.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  })
  if (existing) {
    const meta = (existing.metadata ?? {}) as { deducted?: number; debtAdded?: number }
    return {
      deducted: typeof meta.deducted === 'number' ? meta.deducted : Math.abs(existing.delta),
      debtAdded: typeof meta.debtAdded === 'number' ? meta.debtAdded : 0,
      duplicate: true,
    }
  }

  for (let attempt = 0; attempt < WALLET_UPDATE_MAX_RETRIES; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.userPointWallet.upsert({
          where: { userId: input.userId },
          create: { userId: input.userId, balance: 0 },
          update: {},
        })
        const wallet = await tx.userPointWallet.findUniqueOrThrow({
          where: { userId: input.userId },
        })
        const deducted = Math.min(wallet.balance, amount)
        const debtAdded = amount - deducted
        const newBalance = wallet.balance - deducted
        const newDebt = Math.max(0, wallet.pointDebt ?? 0) + debtAdded

        const updated = await tx.userPointWallet.updateMany({
          where: { userId: input.userId, version: wallet.version },
          data: {
            balance: newBalance,
            pointDebt: newDebt,
            version: { increment: 1 },
            lifetimeRedeemed: deducted > 0 ? { increment: deducted } : undefined,
          },
        })
        if (updated.count === 0) {
          throw new Error('CONCURRENT_WALLET_UPDATE')
        }

        await tx.pointTransaction.create({
          data: {
            userId: input.userId,
            delta: -deducted,
            balanceAfter: newBalance,
            type: POINT_TX_TYPES.REVERSAL,
            reason: input.reason,
            idempotencyKey: input.idempotencyKey,
            referenceType: input.referenceType,
            referenceId: input.referenceId,
            metadata: {
              requested: amount,
              deducted,
              debtAdded,
              pointDebtAfter: newDebt,
            } as Prisma.InputJsonValue,
          },
        })

        return { deducted, debtAdded, duplicate: false }
      })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const dup = await prisma.pointTransaction.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
        })
        if (dup) {
          const meta = (dup.metadata ?? {}) as { deducted?: number; debtAdded?: number }
          return {
            deducted: typeof meta.deducted === 'number' ? meta.deducted : Math.abs(dup.delta),
            debtAdded: typeof meta.debtAdded === 'number' ? meta.debtAdded : 0,
            duplicate: true,
          }
        }
      }
      if (e instanceof Error && e.message === 'CONCURRENT_WALLET_UPDATE') {
        continue
      }
      throw e
    }
  }

  throw new Error('Failed to claw back points after retries')
}

export async function getPointBalance(userId: string): Promise<number> {
  const wallet = await prisma.userPointWallet.findUnique({ where: { userId } })
  return wallet?.balance ?? 0
}

/** Reconciliation: wallet.balance vs SUM(delta). */
export async function reconcileUserPoints(userId: string): Promise<{
  walletBalance: number
  ledgerSum: number
  match: boolean
}> {
  const [wallet, agg] = await Promise.all([
    prisma.userPointWallet.findUnique({ where: { userId } }),
    prisma.pointTransaction.aggregate({
      where: { userId },
      _sum: { delta: true },
    }),
  ])
  const walletBalance = wallet?.balance ?? 0
  const ledgerSum = agg._sum.delta ?? 0
  const match = walletBalance === ledgerSum

  if (wallet && !match) {
    await prisma.userPointWallet.update({
      where: { userId },
      data: { lastReconciledAt: new Date() },
    })
  }

  return { walletBalance, ledgerSum, match }
}
