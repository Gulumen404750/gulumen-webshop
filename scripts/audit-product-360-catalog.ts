/**
 * Katalógus 360° audit: node --import tsx scripts/audit-product-360-catalog.ts [products.json URL]
 * Alap: https://www.gulumen.com/api/products
 */
import { writeFileSync } from 'fs'
import { join } from 'path'
import type { Product } from '../src/lib/data'
import { auditProduct360Catalog } from '../src/lib/product-interactive-media'

const url = process.argv[2] ?? 'https://www.gulumen.com/api/products'

async function main() {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`fetch ${url} ${res.status}`)
  const products = (await res.json()) as Product[]
  const { withMedia, missing } = auditProduct360Catalog(products)
  const lines = [
    `# 360° katalógus audit`,
    ``,
    `Forrás: ${url}`,
    `Generálva: ${new Date().toISOString()}`,
    ``,
    `## Használható 360° / GLB (${withMedia.length})`,
    ``,
    ...withMedia.map(
      (p) =>
        `- **${p.name}** (\`${p.slug}\`) — ${p.kind === 'glb' ? 'GLB modell' : `${p.frameCount} kocka`}`
    ),
    ``,
    `## Hiányzik (${missing.length})`,
    ``,
    ...missing.map((p) => `- ${p.name} (\`${p.slug}\`)`),
    ``,
  ]
  const out = join(process.cwd(), 'docs/PRODUCT_360_CATALOG_AUDIT.md')
  writeFileSync(out, lines.join('\n'), 'utf8')
  console.log(`Wrote ${out} — with: ${withMedia.length}, missing: ${missing.length}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})