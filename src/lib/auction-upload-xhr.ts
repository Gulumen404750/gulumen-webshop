const UPLOAD_PATH = '/api/me/auction/upload'
const MAX_RETRIES = 3

export type AuctionUploadResult = { url: string }

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

/** XHR feltöltés százalékos előrehaladással + automatikus újrapróbálás. */
export async function uploadAuctionImageBlob(
  file: File,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<AuctionUploadResult> {
  let lastErr: Error | null = null
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    if (signal?.aborted) throw new Error('aborted')
    try {
      return await xhrOnce(file, onProgress, signal)
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error('upload_failed')
      if (lastErr.message === 'unauthorized') throw lastErr
      if (attempt < MAX_RETRIES - 1) {
        onProgress(0)
        await sleep(800 * (attempt + 1))
      }
    }
  }
  throw lastErr ?? new Error('upload_failed')
}

function xhrOnce(
  file: File,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<AuctionUploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const fd = new FormData()
    fd.set('file', file)
    fd.set('clientOptimized', '1')

    const onAbort = () => {
      xhr.abort()
      reject(new Error('aborted'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return
      onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)))
    }
    xhr.onload = () => {
      signal?.removeEventListener('abort', onAbort)
      let data: { url?: string; error?: string; message?: string } = {}
      try {
        data = JSON.parse(xhr.responseText || '{}')
      } catch {
        /* */
      }
      if (xhr.status === 401) {
        reject(new Error('unauthorized'))
        return
      }
      if (xhr.status >= 200 && xhr.status < 300 && typeof data.url === 'string') {
        resolve({ url: data.url })
        return
      }
      reject(new Error(data.error || data.message || 'upload_failed'))
    }
    xhr.onerror = () => {
      signal?.removeEventListener('abort', onAbort)
      reject(new Error('network_error'))
    }
    xhr.ontimeout = () => {
      signal?.removeEventListener('abort', onAbort)
      reject(new Error('timeout'))
    }
    xhr.timeout = 120_000
    xhr.open('POST', UPLOAD_PATH)
    xhr.send(fd)
  })
}

/** Max `concurrency` párhuzamos feladat. */
export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let next = 0
  async function runWorker() {
    while (next < items.length) {
      const i = next++
      results[i] = await worker(items[i]!, i)
    }
  }
  const n = Math.min(concurrency, items.length)
  await Promise.all(Array.from({ length: n }, () => runWorker()))
  return results
}