import { describe, expect, it } from 'vitest'
import { approvedProductModelUrl, arDimensionsMatch, productCardPreviewColor, verifiedArModelForProduct, type VerifiedArModel } from './product-3d-preview'

const white = { id: 'white', name: 'White', hex: '#FFFFFF', images: ['/white1.png'], isBase: true }
const red = { id: 'red', name: 'Red', hex: '#F72323', images: ['/red1.png'] }
const blue = { id: 'blue', name: 'Blue', hex: '#2850E0', images: ['/blue1.png'] }

describe('product 3D approved publication binding', () => {
  it('only accepts explicit public modelUrl web GLBs on the storefront/CDN', () => {
    for (const url of ['/models/example.glb', 'https://gulumen.b-cdn.net/3d-modellek/example.glb?v=1']) expect(approvedProductModelUrl(url)).toBe(url)
    for (const url of [null, '', 'javascript:alert(1)', '//gulumen.b-cdn.net/a.glb', 'https://unrelated.example/a.glb', 'https://gulumen.b-cdn.net/a.stl', '/models/a.3mf', '/models/a.glb?AccessKey=hidden', 'https://user:pass@gulumen.b-cdn.net/a.glb', '/\\wrong.example/a.glb']) expect(approvedProductModelUrl(url)).toBeNull()
  })
  it('prefers a real nonwhite still; never chooses an unphotographed color over a photographed one', () => {
    expect(productCardPreviewColor({ colorImages: [white,red,blue], isColorable: true })?.id).toBe('red')
    expect(productCardPreviewColor({ colorImages: [white,{...red,images:[]}], isColorable: true })?.id).toBe('white')
    expect(productCardPreviewColor({ colorImages: [{...red,isBase: true},white,blue], isColorable: true })?.id).toBe('red')
  })
})

describe('verified AR scale gate', () => {
  const model: VerifiedArModel = { sku: 'SAFE-DEMO', modelUrl: '/models/synthetic.glb?v=1', dimensionsMeters: { x: 0.1, y: 0.1, z: 0.2 } }
  it('requires explicit matching SKU and versioned approved binding; no unchecked real product is enabled', () => {
    const product = { sku: model.sku, modelUrl: model.modelUrl }
    expect(verifiedArModelForProduct(product)).toBeUndefined()
    expect(verifiedArModelForProduct(product, [model])).toBe(model)
    expect(verifiedArModelForProduct({...product, sku:'different'}, [model])).toBeUndefined()
    expect(verifiedArModelForProduct({...product, modelUrl:'/models/synthetic.glb?v=2'}, [model])).toBeUndefined()
  })
  it('fails closed for missing, millimetre-valued, zero or wrong dimensions', () => {
    expect(arDimensionsMatch({x:.1005,y:.1,z:.201}, model.dimensionsMeters)).toBe(true)
    expect(arDimensionsMatch({x:100,y:100,z:200}, model.dimensionsMeters)).toBe(false)
    expect(arDimensionsMatch({x:0,y:.1,z:.2}, model.dimensionsMeters)).toBe(false)
    expect(arDimensionsMatch({x:.1,y:.1,z:.25}, model.dimensionsMeters)).toBe(false)
    expect(arDimensionsMatch(undefined, model.dimensionsMeters)).toBe(false)
  })
})
