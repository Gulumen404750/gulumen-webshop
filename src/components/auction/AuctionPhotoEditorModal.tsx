'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Pencil, RotateCcw, Save, X } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { uploadAuctionImageBlob } from '@/lib/auction-upload-xhr'
import { compressImageFileForUpload } from '@/lib/client-image-compress'

export type PhotoEditorResult = {
  url: string
  localPreview: string
  contentRevision: number
}

type Props = {
  open: boolean
  imageSrc: string
  contentRevision?: number
  onClose: () => void
  onSaved: (result: PhotoEditorResult) => void
}

type Edits = {
  rotation: number
  brightness: number
  contrast: number
  zoom: number
}

const defaults = (): Edits => ({
  rotation: 0,
  brightness: 100,
  contrast: 100,
  zoom: 1,
})

export function AuctionPhotoEditorModal({ open, imageSrc, contentRevision = 0, onClose, onSaved }: Props) {
  const { t } = useLocale()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [edits, setEdits] = useState<Edits>(defaults)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const render = useCallback(() => {
    const canvas = canvasRef.current
    const img = imgRef.current
    if (!canvas || !img || !img.complete) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rot = ((edits.rotation % 360) + 360) % 360
    const swap = rot === 90 || rot === 270
    const baseW = swap ? img.naturalHeight : img.naturalWidth
    const baseH = swap ? img.naturalWidth : img.naturalHeight
    const size = Math.max(baseW, baseH)
    canvas.width = Math.round(size * edits.zoom)
    canvas.height = Math.round(size * edits.zoom)
    ctx.fillStyle = '#111'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.filter = `brightness(${edits.brightness}%) contrast(${edits.contrast}%)`
    ctx.save()
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate((rot * Math.PI) / 180)
    ctx.scale(edits.zoom, edits.zoom)
    const drawW = img.naturalWidth
    const drawH = img.naturalHeight
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH)
    ctx.restore()
    ctx.filter = 'none'
  }, [edits])

  useEffect(() => {
    if (!open) return
    setEdits(defaults())
    setError('')
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      imgRef.current = img
      render()
    }
    img.onerror = () => setError(t('auction.editor.loadError'))
    img.src = imageSrc
  }, [open, imageSrc, render, t])

  useEffect(() => {
    if (open) render()
  }, [edits, open, render])

  async function save() {
    setError('')
    const canvas = canvasRef.current
    if (!canvas) return
    setBusy(true)
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.92))
      if (!blob) throw new Error('export_failed')
      const file = new File([blob], 'edited.webp', { type: 'image/webp' })
      const compressed = await compressImageFileForUpload(file)
      const { url } = await uploadAuctionImageBlob(compressed, () => {})
      const preview = URL.createObjectURL(compressed)
      onSaved({
        url,
        localPreview: preview,
        contentRevision: (contentRevision ?? 0) + 1,
      })
      onClose()
    } catch {
      setError(t('auction.editor.saveError'))
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[400] flex flex-col bg-black/90 backdrop-blur-sm">
      <header className="flex items-center justify-between px-4 py-3 text-white">
        <p className="text-sm font-semibold flex items-center gap-2">
          <Pencil className="h-4 w-4" />
          {t('auction.editor.title')}
        </p>
        <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-white/10" aria-label={t('auction.editor.cancel')}>
          <X className="h-5 w-5" />
        </button>
      </header>
      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        <canvas ref={canvasRef} className="max-h-[60vh] max-w-full rounded-lg shadow-xl" />
      </div>
      <EditorToolbar>
        <ToolbarButton label={t('auction.editor.rotateLeft')} onClick={() => setEdits((e) => ({ ...e, rotation: e.rotation - 90 }))} />
        <ToolbarButton label={t('auction.editor.rotateRight')} onClick={() => setEdits((e) => ({ ...e, rotation: e.rotation + 90 }))} />
        <label className="text-xs text-white/80 flex flex-col gap-1 min-w-[120px]">
          {t('auction.editor.brightness')}
          <input
            type="range"
            min={50}
            max={150}
            value={edits.brightness}
            onChange={(e) => setEdits((x) => ({ ...x, brightness: Number(e.target.value) }))}
          />
        </label>
        <label className="text-xs text-white/80 flex flex-col gap-1 min-w-[120px]">
          {t('auction.editor.contrast')}
          <input
            type="range"
            min={50}
            max={150}
            value={edits.contrast}
            onChange={(e) => setEdits((x) => ({ ...x, contrast: Number(e.target.value) }))}
          />
        </label>
        <label className="text-xs text-white/80 flex flex-col gap-1 min-w-[120px]">
          {t('auction.editor.zoom')}
          <input
            type="range"
            min={0.8}
            max={1.4}
            step={0.05}
            value={edits.zoom}
            onChange={(e) => setEdits((x) => ({ ...x, zoom: Number(e.target.value) }))}
          />
        </label>
        <ToolbarButton label={t('auction.editor.reset')} onClick={() => setEdits(defaults())} icon={<RotateCcw className="h-4 w-4" />} />
      </EditorToolbar>
      {error && <p className="text-center text-sm text-red-300 px-4 pb-2">{error}</p>}
      <footer className="flex gap-3 p-4 border-t border-white/10">
        <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-white/30 py-3 text-white text-sm font-medium">
          {t('auction.editor.cancel')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="flex-1 rounded-xl bg-violet-600 py-3 text-white text-sm font-semibold disabled:opacity-60 flex items-center justify-center gap-2"
        >
          <Save className="h-4 w-4" />
          {busy ? t('auction.editor.saving') : t('auction.editor.save')}
        </button>
      </footer>
    </div>
  )
}

function EditorToolbar({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-3 justify-center px-4 py-3 bg-black/50 border-y border-white/10">{children}</div>
  )
}

function ToolbarButton({ label, onClick, icon }: { label: string; onClick: () => void; icon?: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-lg bg-white/10 px-3 py-2 text-xs text-white font-medium hover:bg-white/20"
    >
      {icon}
      {label}
    </button>
  )
}