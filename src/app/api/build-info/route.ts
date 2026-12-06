import { NextResponse } from 'next/server'
import { isBunnyUploadConfigured } from '@/lib/cdn'

export const dynamic = 'force-dynamic'

/** GET /api/build-info – deploy verzió (Railway git env). */
export async function GET() {
  return NextResponse.json({
    commit:
      process.env.RAILWAY_GIT_COMMIT_SHA ??
      process.env.VERCEL_GIT_COMMIT_SHA ??
      process.env.GITHUB_SHA ??
      null,
    branch:
      process.env.RAILWAY_GIT_BRANCH ??
      process.env.VERCEL_GIT_COMMIT_REF ??
      null,
    service: process.env.RAILWAY_SERVICE_NAME ?? null,
    bunnyStorageConfigured: isBunnyUploadConfigured(),
    ts: Date.now(),
  })
}