import { test, expect, type Page } from '@playwright/test'
import { signAdminSessionToken } from '../src/lib/admin-session-jwt'

const initialUrl = '/models/existing-preview.glb'
const uploadedUrl = 'https://gulumen.b-cdn.net/models/new-preview.glb'
const productPath = '/admin/dashboard/products/model-test-fixture'
const fixture = {
  id: 'model-test-fixture', slug: 'model-test-fixture', name: '3D model test fixture',
  category: '3d-konyha', condition: 'Új', priceHuf: 1000, priceEur: 3,
  image: '/img/placeholder-product.svg', images: ['/img/placeholder-product.svg'],
  images360: [], colorImages: [], modelUrl: initialUrl, materials: ['PLA'],
  stock: 5, active: true, isNew: false, onSale: false, type: 'stock',
}

// Synthetic harmless glTF 2.0 scene, serialized in a GLB container. No real product asset.
function syntheticGlb(): Buffer {
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{}] }))
  const paddedLength = Math.ceil(json.length / 4) * 4
  const file = Buffer.alloc(20 + paddedLength, 0x20)
  file.write('glTF', 0)
  file.writeUInt32LE(2, 4)
  file.writeUInt32LE(file.length, 8)
  file.writeUInt32LE(paddedLength, 12)
  file.write('JSON', 16)
  json.copy(file, 20)
  return file
}

async function openFixture(page: Page, baseURL: string) {
  // Match the dedicated test server's isolated JWT configuration, not a production session.
  const prior = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'e2e-test-jwt-secret-minimum-32-chars-long'
  const cookie = await signAdminSessionToken({ ep: 0 }).finally(() => {
    if (prior === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = prior
  })
  await page.context().addCookies([{ name: 'admin_authorized', value: cookie, url: baseURL, httpOnly: true, sameSite: 'Strict' }])
  let product = { ...fixture }
  const patches: Record<string, unknown>[] = []
  const uploads: { csrf: string | null; contentType: string; body: string }[] = []
  let uploadStatus = 200
  let uploadUrl = uploadedUrl
  // All fixture product reads/writes and uploads intercepted in the isolated browser.
  await page.route('**/api/admin/products/model-test-fixture', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { product } })
    if (route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON() as Record<string, unknown>
      patches.push(body)
      product = { ...product, ...body }
      return route.fulfill({ json: { product } })
    }
    return route.abort()
  })
  await page.route('**/api/admin/upload-model', async (route) => {
    const request = route.request()
    uploads.push({ csrf: await request.headerValue('x-admin-csrf'), contentType: (await request.headerValue('content-type')) || '', body: request.postData() || '' })
    if (uploadStatus !== 200) return route.fulfill({ status: uploadStatus, json: { error: 'Teszt feltöltési hiba' } })
    return route.fulfill({ json: { success: true, url: uploadUrl } })
  })
  await page.goto(productPath)
  await expect(page.getByTestId('admin-product-model-editor')).toBeVisible()
  const editor = page.getByTestId('admin-product-model-editor')
  return { editor, patches, uploads, setUploadStatus: (status: number) => { uploadStatus = status }, setUploadUrl: (url: string) => { uploadUrl = url } }
}

async function save(page: Page) {
  const response = page.waitForResponse((response) => response.url().endsWith('/api/admin/products/model-test-fixture') && response.request().method() === 'PATCH')
  await page.getByRole('button', { name: 'Mentés', exact: true }).click()
  await response
  await expect(page.getByText('Mentve.', { exact: true })).toBeVisible()
}

test('admin model upload, paste, clear and untouched save preserve other data', async ({ page, baseURL }) => {
  const { editor, patches, uploads } = await openFixture(page, baseURL!)
  const url = editor.getByLabel('3D modell URL', { exact: true })
  await expect(url).toHaveValue(initialUrl)
  await save(page)
  expect(patches.at(-1)).not.toHaveProperty('modelUrl')
  await editor.getByLabel('3D modell feltöltése', { exact: true }).setInputFiles({ name: 'preview.glb', mimeType: 'model/gltf-binary', buffer: syntheticGlb() })
  await expect(url).toHaveValue(uploadedUrl)
  expect(uploads).toHaveLength(1)
  expect(uploads[0].csrf).toMatch(/^[a-f0-9]{64}$/)
  expect(uploads[0].contentType).toContain('multipart/form-data; boundary=')
  expect(uploads[0].body).toContain('filename="preview.glb"')
  expect(uploads[0].body).toContain('glTF')
  // Upload alone must not write product association.
  expect(patches).toHaveLength(1)
  await save(page)
  expect(patches.at(-1)).toMatchObject({ modelUrl: uploadedUrl, priceHuf: 1000, stock: 5 })
  await url.fill('https://cdn.example.com/preview.gltf?v=2')
  await save(page)
  expect(patches.at(-1)).toMatchObject({ modelUrl: 'https://cdn.example.com/preview.gltf?v=2' })
  expect(uploads).toHaveLength(1)
  await editor.getByRole('button', { name: 'Hozzárendelés eltávolítása' }).click()
  await expect(url).toHaveValue('')
  await save(page)
  expect(patches.at(-1)).toMatchObject({ modelUrl: null })
  expect(uploads).toHaveLength(1)
})

test('invalid links, failed upload, forbidden and invalid files preserve the existing model', async ({ page, baseURL }) => {
  const { editor, patches, uploads, setUploadStatus, setUploadUrl } = await openFixture(page, baseURL!)
  const url = editor.getByLabel('3D modell URL', { exact: true })
  await url.fill('http://cdn.example.com/preview.glb')
  await expect(editor.getByRole('alert')).toContainText('HTTPS')
  await page.getByRole('button', { name: 'Mentés', exact: true }).click()
  await expect(page.getByText('Ellenőrizd a 3D modell hivatkozását.')).toBeVisible()
  expect(patches).toHaveLength(0)
  await url.fill('javascript:alert(1)')
  await expect(editor.getByRole('alert')).toBeVisible()
  await editor.getByRole('button', { name: 'Modellmódosítás visszavonása' }).click()
  await expect(url).toHaveValue(initialUrl)
  const input = editor.getByLabel('3D modell feltöltése', { exact: true })
  await input.setInputFiles({ name: 'print.stl', mimeType: 'application/octet-stream', buffer: Buffer.from('not a model') })
  await expect(editor.getByRole('alert')).toContainText('Csak .glb')
  expect(uploads).toHaveLength(0)
  for (const [status, message] of [[500, 'Teszt feltöltési hiba'], [401,'Nincs jogosultság'], [403,'nincs jogosultság']] as const) {
    setUploadStatus(status)
    await input.setInputFiles({ name: 'preview.glb', mimeType: 'model/gltf-binary', buffer: syntheticGlb() })
    await expect(editor.getByRole('alert')).toContainText(message)
    await expect(url).toHaveValue(initialUrl)
  }
  setUploadStatus(200)
  setUploadUrl('javascript:alert(1)')
  await input.setInputFiles({ name: 'preview.glb', mimeType: 'model/gltf-binary', buffer: syntheticGlb() })
  await expect(editor.getByRole('alert')).toContainText('érvényes, nyilvános modellhivatkozást')
  await expect(url).toHaveValue(initialUrl)
  await save(page)
  expect(patches.at(-1)).not.toHaveProperty('modelUrl')
})

test('unauthenticated browser cannot open the admin form', async ({ page }) => {
  await page.goto(productPath)
  await expect(page).toHaveURL(/\/admin\/login/)
  await expect(page.getByTestId('admin-product-model-editor')).toHaveCount(0)
})
