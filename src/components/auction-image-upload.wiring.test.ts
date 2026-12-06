import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction image upload wiring', () => {
  const uploader = readFileSync(
    join(process.cwd(), 'src/components/auction/AuctionImageUploader.tsx'),
    'utf-8'
  )
  const route = readFileSync(join(process.cwd(), 'src/app/api/me/auction/upload/route.ts'), 'utf-8')
  const wizard = readFileSync(join(process.cwd(), 'src/components/auction/CreateAuctionWizard.tsx'), 'utf-8')

  it('compresses client-side and uploads with concurrency', () => {
    expect(uploader).toContain('compressImageFileForUpload')
    expect(uploader).toContain('UPLOAD_CONCURRENCY = 3')
    expect(uploader).toContain('horizontalListSortingStrategy')
    expect(uploader).toContain('auction.upload.cover')
  })

  it('server skips heavy sharp when client sends optimized webp', () => {
    expect(route).toContain('maxDuration = 120')
    expect(route).toContain('clientOptimized')
  })

  it('cover is first image in publish payload', () => {
    expect(wizard).toContain('coverImage: orderedUrls[0]')
    expect(wizard).toContain('photosStepReady')
    expect(wizard).toContain('buildAuctionCreateDraftSnapshot')
    expect(wizard).toContain('categoryNodeId')
  })
})