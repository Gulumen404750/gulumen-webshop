'use client'

import { useState } from 'react'
import type { Product } from '@/lib/data'
import { useLocale } from '@/context/LocaleContext'
import { useDisplayMoney } from '@/hooks/useDisplayMoney'
import { getProductDescription } from '@/lib/data'
import { deliveryPhraseKeyForProduct } from '@/lib/delivery-times'

const tabIds = ['leiras', 'szallitas', 'visszakuldes'] as const

export function ProductTabs({ product }: { product: Product }) {
  const { t, locale } = useLocale()
  const { copy } = useDisplayMoney()
  const [active, setActive] = useState<(typeof tabIds)[number]>('leiras')

  const tabs = [
    { id: 'leiras' as const, label: t('product.tabDescription') },
    { id: 'szallitas' as const, label: t('product.tabShipping') },
    { id: 'visszakuldes' as const, label: t('product.tabReturns') },
  ]

  return (
    <div>
      <div className="flex border-b border-[var(--border)] gap-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActive(tab.id)}
            className={`py-2 px-1 border-b-2 -mb-px font-medium text-sm transition-colors ${
              active === tab.id
                ? 'border-accent text-accent'
                : 'border-transparent text-muted hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="pt-4 text-muted text-sm">
        {active === 'leiras' && <p>{getProductDescription(product, locale)}</p>}
        {active === 'szallitas' && (
          <p className="whitespace-pre-line">
            {`${t('pages.shipping.intro')}\n${t('pages.shipping.freeShipping', copy)}\n${t(deliveryPhraseKeyForProduct(product))}\n${t('pages.shipping.noPickup')}`}
          </p>
        )}
        {active === 'visszakuldes' && (
          <ul className="list-disc pl-5 space-y-1">
            <li>{t('pages.returns.costBullet')}</li>
            <li>{t('pages.returns.refundBullet')}</li>
            <li>{t('pages.returns.damagedRefundBullet')}</li>
            <li>{t('pages.returns.intro')}</li>
          </ul>
        )}
      </div>
    </div>
  )
}
