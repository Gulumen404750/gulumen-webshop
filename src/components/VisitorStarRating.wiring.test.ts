import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('VisitorStarRating wiring', () => {
  const component = readFileSync(join(process.cwd(), 'src/components/VisitorStarRating.tsx'), 'utf-8')
  const home = readFileSync(join(process.cwd(), 'src/app/HomePageClient.tsx'), 'utf-8')
  const product = readFileSync(join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'), 'utf-8')

  it('renders an enabled interactive star rating block', () => {
    expect(component).toContain('VISITOR_RATINGS_ENABLED')
    expect(component).toContain('data-visitor-rating')
    expect(component).toContain('role="radiogroup"')
    expect(component).toContain('visitorRating.titleSite')
    expect(component).toContain('visitorRating.titleProduct')
  })

  it('is mounted on the home and product pages', () => {
    expect(home).toContain('<VisitorStarRating variant="site" />')
    expect(product).toContain('<VisitorStarRating variant="product" productId={product.id} />')
  })
})