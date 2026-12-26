import { prisma, isDbConfigured } from '@/lib/prisma'
import { MarketplaceAdminPanel } from '@/components/admin/MarketplaceAdminPanel'
import { getMarketplaceFeeConfig } from '@/lib/marketplace-fees'

export const dynamic = 'force-dynamic'

export default async function AdminMarketplacePage() {
  const { requireAdminPermission } = await import('@/lib/admin-auth')
  const gate = await requireAdminPermission('dashboard:read')
  if (!gate.ok) {
    return <p className="text-muted">Nincs jogosultság.</p>
  }
  if (!isDbConfigured()) {
    return <p className="text-muted">DATABASE_URL szükséges.</p>
  }

  const [activeAuctions, pendingOrders, openDisputes, fees, variantCount, paidAgg, feeAgg] =
    await Promise.all([
      prisma.auctionListing.count({ where: { status: 'active' } }),
      prisma.auctionOrder.count({ where: { status: 'pending_payment' } }),
      prisma.marketplaceDispute.count({ where: { status: 'open' } }),
      getMarketplaceFeeConfig(),
      prisma.shopProductVariant.count(),
      prisma.auctionOrder.aggregate({
        where: { status: 'paid' },
        _sum: { finalPriceHuf: true },
        _count: true,
      }),
      prisma.auctionOrder.aggregate({
        where: { status: 'paid' },
        _sum: { sellerFeeHuf: true, buyerFeeHuf: true },
      }),
    ])

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-heading font-bold">Marketplace & készlet</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Aktív aukció" value={activeAuctions} />
        <Stat label="Függő aukciós fizetés" value={pendingOrders} />
        <Stat label="Nyitott panasz" value={openDisputes} />
        <Stat label="Shop SKU változat" value={variantCount} />
        <Stat label="Fizetett aukció (db)" value={paidAgg._count} />
        <Stat label="Fizetett forgalom (Ft)" value={paidAgg._sum.finalPriceHuf ?? 0} />
        <Stat
          label="Platform díj összesen (Ft)"
          value={(feeAgg._sum.sellerFeeHuf ?? 0) + (feeAgg._sum.buyerFeeHuf ?? 0)}
        />
      </div>
      <MarketplaceAdminPanel initialFees={fees} />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[var(--border)] p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-semibold mt-1">{value}</p>
    </div>
  )
}