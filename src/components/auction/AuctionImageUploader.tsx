'use client'

import Image from 'next/image'
import { useCallback, useId, useRef, useState } from 'react'
import { Camera, GripVertical, Star, Trash2, Upload } from 'lucide-react'
import { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS } from '@/lib/auction-image-limits'
import { normalizeImageUrl } from '@/lib/product-images'

export type AuctionUploadedImage = {
  url: string
  localPreview?: string
}

type Props = {
  images: AuctionUploadedImage[]
  coverIndex: number
  onChange: (images: AuctionUploadedImage[], coverIndex: number) => void
}

type UploadState = { total: number; done: number; current?: string }

export function AuctionImageUploader({ images, coverIndex, onChange }: Props) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [upload, setUpload] = useState<UploadState | null>(null)
  const [error, setError] = useState('')

  const canAdd = images.length < AUCTION_MAX_PHOTOS

  const uploadFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name))
      if (list.length === 0) {
        setError('Csak képfájl tölthető fel.')
        return
      }
      const room = AUCTION_MAX_PHOTOS - images.length
      const batch = list.slice(0, room)
      setError('')
      setUpload({ total: batch.length, done: 0 })

      const next = [...images]
      let cover = coverIndex

      for (let i = 0; i < batch.length; i++) {
        const file = batch[i]!
        const preview = URL.createObjectURL(file)
        setUpload({ total: batch.length, done: i, current: file.name })
        try {
          const fd = new FormData()
          fd.set('file', file)
          const res = await fetch('/api/me/auction/upload', { method: 'POST', body: fd })
          const data = await res.json()
          if (!res.ok) {
            if (res.status === 401) {
              window.location.href = '/profil?login=1'
              return
            }
            throw new Error(data.message || data.error || 'upload_failed')
          }
          next.push({ url: normalizeImageUrl(data.url), localPreview: preview })
          if (next.length === 1) cover = 0
        } catch (e) {
          URL.revokeObjectURL(preview)
          setError(e instanceof Error ? e.message : 'Feltöltés sikertelen')
        }
        setUpload({ total: batch.length, done: i + 1 })
      }

      setUpload(null)
      onChange(next, cover)
    },
    [images, coverIndex, onChange]
  )

  function removeAt(index: number) {
    const next = images.filter((_, i) => i !== index)
    let cover = coverIndex
    if (index === coverIndex) cover = 0
    else if (index < coverIndex) cover = Math.max(0, coverIndex - 1)
    if (cover >= next.length) cover = Math.max(0, next.length - 1)
    onChange(next, cover)
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= images.length) return
    const next = [...images]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item!)
    let cover = coverIndex
    if (from === coverIndex) cover = to
    else if (from < coverIndex && to >= coverIndex) cover -= 1
    else if (from > coverIndex && to <= coverIndex) cover += 1
    onChange(next, cover)
  }

  const progressPct =
    upload && upload.total > 0 ? Math.round((upload.done / upload.total) * 100) : 0

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Legalább {AUCTION_MIN_PHOTOS}, legfeljebb {AUCTION_MAX_PHOTOS} fotó. A képeket automatikusan tömörítjük WebP formátumba.
      </p>

      {upload && (
        <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-sm" role="status">
          <p className="font-medium text-foreground">
            Feltöltés… {upload.done}/{upload.total}
            {upload.current ? ` — ${upload.current}` : ''}
          </p>
          <div className="mt-2 h-2 rounded-full bg-black/20 overflow-hidden">
            <div
              className="h-full bg-violet-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {images.map((img, index) => {
          const src = img.localPreview || img.url
          return (
            <li
              key={`${img.url}-${index}`}
              className={`relative aspect-square rounded-xl overflow-hidden border-2 ${
                index === coverIndex ? 'border-violet-500' : 'border-transparent'
              }`}
            >
              <Image src={src} alt="" fill className="object-cover" sizes="160px" unoptimized />
              <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 p-1 bg-gradient-to-t from-black/80 to-transparent">
                <button
                  type="button"
                  className="p-1.5 rounded-lg bg-black/50 text-white"
                  aria-label="Borítókép"
                  onClick={() => onChange(images, index)}
                >
                  <Star className={`w-4 h-4 ${index === coverIndex ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="p-1.5 rounded-lg bg-black/50 text-white"
                    aria-label="Fel"
                    onClick={() => move(index, index - 1)}
                  >
                    <GripVertical className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    className="p-1.5 rounded-lg bg-black/50 text-white"
                    aria-label="Törlés"
                    onClick={() => removeAt(index)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {canAdd && (
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.length) void uploadFiles(e.target.files)
              e.target.value = ''
            }}
          />
          <label
            htmlFor={inputId}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-violet-500"
          >
            <Upload className="w-4 h-4" />
            Képek feltöltése
          </label>
          <label className="inline-flex items-center gap-2 rounded-xl border border-violet-400/40 px-4 py-2.5 text-sm font-semibold text-violet-200 cursor-pointer hover:bg-violet-500/10">
            <Camera className="w-4 h-4" />
            Fotó készítése
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files?.length) void uploadFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      )}
    </div>
  )
}