import { describe, expect, it } from 'vitest'
import { MODEL_MAX_SIZE, isValidProductModelUrlOrEmpty, validateProductModelFile, validateProductModelUrl } from './admin-model-url'

describe('public 3D model URL validation', () => {
  it.each([
    'https://gulumen.b-cdn.net/models/preview.glb',
    'https://cdn.example.com/folder/model.gltf?v=2',
    '/models/model-test.glb',
    '/models/ketto%20modell.GLB',
  ])('accepts public model %s', (url) => expect(validateProductModelUrl(url)).toEqual({ ok: true, url }))

  it.each([
    'http://example.com/model.glb', 'javascript:alert(1)', 'data:model/gltf-binary;base64,abc',
    'file:///models/a.glb', 'blob:https://example.com/model.glb', '//host.example/model.glb',
    'https://name:password@cdn.example/model.glb', 'https://x@cdn.example/model.glb',
    'https://storage.bunnycdn.com/gulumen/model.glb', 'https://gulumen.b-cdn.net/models/a.glb?AccessKey=abc',
    'https://example.com/model.glb?X-Amz-Signature=abc', 'https://example.com/model.glb?token=abc',
    '/api/private.glb', '/models/../admin/a.glb', '/models/%2e%2e%2fapi/a.glb',
    '/models/abc%5c..%5cfoo.glb', 'https://example.com/print.3mf', 'https://example.com/model.stl',
    'https://example.com/foo.html', 'https://example.com/file.glb\nignore', 'https:\\example.com\\file.glb',
    'https://example.com', '',
  ])('rejects unsafe/non-model input %s', (url) => expect(validateProductModelUrl(url).ok).toBe(false))
  it('keeps empty strings compatible for existing API clients', () => expect(isValidProductModelUrlOrEmpty('')).toBe(true))
})

describe('model upload preflight', () => {
  it('accepts a GLB magic header', async () => {
    expect(await validateProductModelFile(new File(['glTF', new Uint8Array(12)], 'preview.glb', { type: 'model/gltf-binary' }))).toBeNull()
  })
  it('accepts a single embedded glTF file', async () => {
    const gltf = JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri: 'data:application/octet-stream;base64,AAA=', byteLength: 2 }] })
    expect(await validateProductModelFile(new File([gltf], 'preview.gltf', { type: 'model/gltf+json' }))).toBeNull()
  })
  it.each(['mesh.bin', 'https://remote.example/mesh.bin', '../mesh.bin'])('rejects glTF companion URI %s', async (uri) => {
    const gltf = JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri, byteLength: 1 }] })
    expect(await validateProductModelFile(new File([gltf], 'preview.gltf'))).toMatch(/külső fájlokra/)
  })
  it('rejects absent GLB magic, wrong MIME and print source files', async () => {
    expect(await validateProductModelFile(new File(['invalid'], 'fake.glb'))).toMatch(/Érvénytelen GLB/)
    expect(await validateProductModelFile(new File(['glTF'], 'fake.glb', { type: 'text/html' }))).toMatch(/Csak/)
    expect(await validateProductModelFile(new File(['glTF'], 'source.3mf'))).toMatch(/Csak/)
    expect(await validateProductModelFile(new File([], 'empty.glb'))).toMatch(/üres/)
  })
  it('rejects files exceeding 50 MB before reading', async () => {
    const file = new File(['glTF'], 'large.glb')
    Object.defineProperty(file, 'size', { value: MODEL_MAX_SIZE + 1 })
    expect(await validateProductModelFile(file)).toMatch(/50 MB/)
  })
})
