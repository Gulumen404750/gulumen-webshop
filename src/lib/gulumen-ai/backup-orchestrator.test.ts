import { describe, expect, it } from 'vitest'
import { gunzipSync } from 'zlib'
import { restoreTestBackup, verifyBackupIntegrity } from '@/lib/gulumen-ai/backup-orchestrator'
import { createHash } from 'crypto'
import { gzipSync } from 'zlib'

describe('backup-orchestrator', () => {
  it('verifies sha256 integrity', () => {
    const data = Buffer.from('{"format":"gulumen-ai-backup-v1","entries":[]}')
    const sha = createHash('sha256').update(data).digest('hex')
    expect(verifyBackupIntegrity(data, sha)).toBe(true)
    expect(verifyBackupIntegrity(data, 'deadbeef')).toBe(false)
  })

  it('restore test accepts gzip json backup', () => {
    const json = JSON.stringify({ format: 'gulumen-ai-backup-v1', entries: [{ id: '1' }] })
    const gz = gzipSync(Buffer.from(json, 'utf8'))
    expect(restoreTestBackup(gz)).toBe(true)
    expect(restoreTestBackup(Buffer.from('not-json'))).toBe(false)
    const plain = Buffer.from(json, 'utf8')
    expect(restoreTestBackup(plain)).toBe(false)
    void gunzipSync(gz)
  })
})