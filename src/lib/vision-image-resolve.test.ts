import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { UPLOAD_DIR } from '@/lib/image-optimize'
import { resolveVisionImageForOpenAi } from '@/lib/vision-image-resolve'

const testFile = 'vision-test-fixture.webp'
const fixturePath = path.join(process.cwd(), UPLOAD_DIR, testFile)

afterEach(async () => {
  await import('fs/promises').then(({ unlink }) => unlink(fixturePath).catch(() => {}))
})

describe('vision-image-resolve', () => {
  it('reads local /uploads as data url for OpenAI', async () => {
    await mkdir(path.join(process.cwd(), UPLOAD_DIR), { recursive: true })
  const tinyWebp = Buffer.from(
      'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAQAcJaQAA3AA/vuUAAA=',
      'base64'
    )
    await writeFile(fixturePath, tinyWebp)
    const resolved = await resolveVisionImageForOpenAi(`/uploads/${testFile}`)
    expect(resolved).toMatch(/^data:image\/webp;base64,/)
  })
})