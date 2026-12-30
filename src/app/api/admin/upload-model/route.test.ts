import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ gate: vi.fn(), upload: vi.fn(), audit: vi.fn() }))
vi.mock('@/lib/admin-auth', () => ({ requireAdminPermission: mocks.gate }))
vi.mock('@/lib/admin-audit', () => ({ logAdminAction: mocks.audit }))
vi.mock('@/lib/cdn', () => ({ isBunnyUploadConfigured: () => true }))
vi.mock('@/lib/image-optimize', () => ({ uploadBytesToBunny: mocks.upload }))

async function post(file: File) {
  const { POST } = await import('./route')
  const formData = new FormData()
  formData.set('file', file)
  return POST(new Request('http://localhost/api/admin/upload-model', { method: 'POST', body: formData }))
}

describe('existing protected admin model upload endpoint', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.gate.mockResolvedValue({ ok: true, actor: { id: 'admin' } })
    mocks.upload.mockResolvedValue('https://gulumen.b-cdn.net/models/fixture.glb')
  })
  it('only accepts upload with existing uploads:write permission', async () => {
    const response = await post(new File(['glTF', new Uint8Array(12)], 'preview.glb', { type: 'model/gltf-binary' }))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ success: true, url: 'https://gulumen.b-cdn.net/models/fixture.glb' })
    expect(mocks.gate).toHaveBeenCalledWith('uploads:write')
    expect(mocks.upload).toHaveBeenCalledWith(expect.stringMatching(/\.glb$/), expect.any(Buffer), 'model/gltf-binary', 'models')
  })
  it.each([401, 403])('rejects unauthorized upload with status %s', async (status) => {
    mocks.gate.mockResolvedValue({ ok: false, response: new Response('Forbidden', { status }) })
    expect((await post(new File(['glTF'], 'preview.glb'))).status).toBe(status)
    expect(mocks.upload).not.toHaveBeenCalled()
  })
  it('rejects original print files and invalid GLB bytes', async () => {
    expect((await post(new File(['glTF'], 'source.3mf'))).status).toBe(400)
    expect((await post(new File(['wrong'], 'preview.glb'))).status).toBe(400)
    expect(mocks.upload).not.toHaveBeenCalled()
  })
})
