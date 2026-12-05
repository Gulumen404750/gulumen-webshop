import { prisma, isDbConfigured } from '@/lib/prisma'

/** Csak automatizált e2e tesztfiókok – valódi e-mail domainek soha. */
const TEST_EMAIL_RE = /^e2e-[a-z0-9-]+@test\.local$/i

export type CleanupTestUsersResult = {
  matched: number
  deleted: number
  skippedRealOrForeign: number
  emails: string[]
}

export async function cleanupE2eTestUsers(opts?: { dryRun?: boolean }): Promise<CleanupTestUsersResult> {
  if (!isDbConfigured()) throw new Error('no_db')
  const dryRun = opts?.dryRun === true

  const candidates = await prisma.user.findMany({
    where: { email: { endsWith: '@test.local' } },
    select: { id: true, email: true },
    take: 500,
  })

  const emails: string[] = []
  let deleted = 0
  let skippedRealOrForeign = 0

  for (const u of candidates) {
    if (!TEST_EMAIL_RE.test(u.email)) {
      skippedRealOrForeign++
      continue
    }
    emails.push(u.email)
    if (!dryRun) {
      await prisma.user.delete({ where: { id: u.id } })
      deleted++
    }
  }

  return {
    matched: emails.length,
    deleted: dryRun ? 0 : deleted,
    skippedRealOrForeign,
    emails,
  }
}