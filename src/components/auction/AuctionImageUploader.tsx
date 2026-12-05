'use client'

import Image from 'next/image'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Camera, GripVertical, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { AuctionPhotoEditorModal, type PhotoEditorResult } from '@/components/auction/AuctionPhotoEditorModal'
import { AUCTION_MAX_PHOTOS, AUCTION_MIN_PHOTOS } from '@/lib/auction-image-limits'
import { normalizeImageUrl } from '@/lib/product-images'
import { compressImageFileForUpload } from '@/lib/client-image-compress'
import { runWithConcurrency, uploadAuctionImageBlob } from '@/lib/auction-upload-xhr'
import { isAllowedImageFile } from '@/lib/image-file-validation'
import { useLocale } from '@/context/LocaleContext'

export type AuctionImageSlot = {
  id: string
  localPreview: string
  url?: string
  status: 'compressing' | 'uploading' | 'done' | 'error'
  progress: number
  errorCode?: string
  contentRevision?: number
}

/** @deprecated használd AuctionImageSlot */
export type AuctionUploadedImage = AuctionImageSlot

type Props = {
  images: AuctionImageSlot[]
  onChange: (images: AuctionImageSlot[]) => void
  onBusyChange?: (busy: boolean) => void
}

const UPLOAD_CONCURRENCY = 3

function newId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `img-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function mapErrorToKey(code: string | undefined): string {
  switch (code) {
    case 'unauthorized':
      return 'auction.upload.errorUnauthorized'
    case 'network_error':
    case 'timeout':
      return 'auction.upload.errorNetwork'
    case 'too_large':
      return 'auction.upload.errorTooLarge'
    case 'invalid_type':
    case 'decode_failed':
      return 'auction.upload.errorInvalidType'
    default:
      return 'auction.upload.errorGeneric'
  }
}

export function AuctionImageUploader({ images, onChange, onBusyChange }: Props) {
  const { t } = useLocale()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const imagesRef = useRef(images)
  imagesRef.current = images
  const [editorSlotId, setEditorSlotId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } })
  )

  const busy = images.some((i) => i.status === 'compressing' || i.status === 'uploading')
  useEffect(() => {
    onBusyChange?.(busy)
  }, [busy, onBusyChange])

  const patchSlot = useCallback((id: string, patch: Partial<AuctionImageSlot>) => {
    const next = imagesRef.current.map((s) => (s.id === id ? { ...s, ...patch } : s))
    imagesRef.current = next
    onChange(next)
  }, [onChange])

  const uploadOne = useCallback(
    async (id: string, file: File) => {
      try {
        patchSlot(id, { status: 'compressing', progress: 5, errorCode: undefined })
        const compressed = await compressImageFileForUpload(file)
        patchSlot(id, { status: 'uploading', progress: 12 })
        const { url } = await uploadAuctionImageBlob(compressed, (pct) => {
          patchSlot(id, { status: 'uploading', progress: Math.max(12, pct) })
        })
        patchSlot(id, {
          status: 'done',
          progress: 100,
          url: normalizeImageUrl(url),
        })
      } catch (e) {
        const code = e instanceof Error ? e.message : 'upload_failed'
        if (code === 'unauthorized') {
          window.location.href = '/profil?login=1'
          return
        }
        patchSlot(id, { status: 'error', progress: 0, errorCode: code })
      }
    },
    [patchSlot]
  )

  const retrySlot = useCallback(
    async (slot: AuctionImageSlot, file?: File) => {
      if (slot.url) {
        patchSlot(slot.id, { status: 'done', progress: 100, errorCode: undefined })
        return
      }
      if (!file) {
        patchSlot(slot.id, { status: 'error', errorCode: 'retry_no_file' })
        return
      }
      await uploadOne(slot.id, file)
    },
    [patchSlot, uploadOne]
  )

  const fileBySlotRef = useRef<Map<string, File>>(new Map())

  const enqueueFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter(
        (f) => isAllowedImageFile(f) || f.type.startsWith('image/')
      )
      if (list.length === 0) return
      const room = AUCTION_MAX_PHOTOS - imagesRef.current.length
      const batch = list.slice(0, room)
      const newSlots: AuctionImageSlot[] = batch.map((file) => {
        const id = newId()
        const preview = URL.createObjectURL(file)
        fileBySlotRef.current.set(id, file)
        return {
          id,
          localPreview: preview,
          status: 'compressing' as const,
          progress: 0,
        }
      })
      const merged = [...imagesRef.current, ...newSlots]
      imagesRef.current = merged
      onChange(merged)

      await runWithConcurrency(newSlots, UPLOAD_CONCURRENCY, async (slot) => {
        const file = fileBySlotRef.current.get(slot.id)
        if (file) await uploadOne(slot.id, file)
      })
    },
    [onChange, uploadOne]
  )

  function removeAt(id: string) {
    const slot = images.find((s) => s.id === id)
    if (slot?.localPreview.startsWith('blob:')) URL.revokeObjectURL(slot.localPreview)
    fileBySlotRef.current.delete(id)
    onChange(images.filter((s) => s.id !== id))
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = images.findIndex((s) => s.id === active.id)
    const newIndex = images.findIndex((s) => s.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    onChange(arrayMove(images, oldIndex, newIndex))
  }

  const canAdd = images.length < AUCTION_MAX_PHOTOS
  const editorSlot = editorSlotId ? images.find((s) => s.id === editorSlotId) : null

  function applyEditorResult(slotId: string, result: PhotoEditorResult) {
    const next = imagesRef.current.map((s) => {
      if (s.id !== slotId) return s
      if (s.localPreview.startsWith('blob:')) URL.revokeObjectURL(s.localPreview)
      return {
        ...s,
        url: result.url,
        localPreview: result.localPreview,
        contentRevision: result.contentRevision,
        status: 'done' as const,
        progress: 100,
      }
    })
    imagesRef.current = next
    onChange(next)
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t('auction.upload.hint', { min: AUCTION_MIN_PHOTOS, max: AUCTION_MAX_PHOTOS })}</p>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={images.map((i) => i.id)} strategy={horizontalListSortingStrategy}>
          <div
            className="flex gap-3 overflow-x-auto overscroll-x-contain pb-2 -mx-1 px-1 snap-x snap-mandatory touch-pan-x"
            role="list"
          >
            {images.map((slot, index) => (
              <SortableThumb
                key={slot.id}
                slot={slot}
                index={index}
                t={t}
                onRemove={() => removeAt(slot.id)}
                onRetry={() => {
                  const file = fileBySlotRef.current.get(slot.id)
                  void retrySlot(slot, file)
                }}
                onEdit={() => setEditorSlotId(slot.id)}
              />
            ))}
            {canAdd && (
              <li className="snap-start shrink-0 list-none">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="flex h-28 w-28 sm:h-32 sm:w-32 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-violet-400/50 text-violet-600 dark:text-violet-300 hover:bg-violet-500/10 transition-colors"
                  aria-label={t('auction.upload.addPhotos')}
                >
                  <Plus className="h-6 w-6" />
                  <span className="text-xs font-medium px-1 text-center">{t('auction.upload.add')}</span>
                </button>
              </li>
            )}
          </div>
        </SortableContext>
      </DndContext>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(e) => {
          if (e.target.files?.length) void enqueueFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="flex flex-wrap gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white cursor-pointer hover:bg-violet-500"
        >
          <Camera className="w-4 h-4" />
          {t('auction.upload.pickFiles')}
        </label>
        <label className="inline-flex items-center gap-2 rounded-xl border border-violet-400/40 px-4 py-2.5 text-sm font-semibold text-violet-700 dark:text-violet-200 cursor-pointer hover:bg-violet-500/10">
          <Camera className="w-4 h-4" />
          {t('auction.upload.capture')}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.length) void enqueueFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      </div>

      {editorSlot && (
        <AuctionPhotoEditorModal
          open
          imageSrc={editorSlot.url || editorSlot.localPreview}
          contentRevision={editorSlot.contentRevision}
          onClose={() => setEditorSlotId(null)}
          onSaved={(result) => applyEditorResult(editorSlot.id, result)}
        />
      )}
    </div>
  )
}

function SortableThumb({
  slot,
  index,
  t,
  onRemove,
  onRetry,
  onEdit,
}: {
  slot: AuctionImageSlot
  index: number
  t: (key: string, vars?: Record<string, string | number>) => string
  onRemove: () => void
  onRetry: () => void
  onEdit: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: slot.id,
  })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  }
  const src = slot.localPreview || slot.url || ''
  const showProgress = slot.status === 'compressing' || slot.status === 'uploading'
  const isCover = index === 0

  return (
    <li
      ref={setNodeRef}
      style={style}
      className="relative snap-start shrink-0 list-none h-28 w-28 sm:h-32 sm:w-32 rounded-xl overflow-hidden border-2 border-[var(--border)] bg-[var(--border)]"
    >
      {src && (
        <Image src={src} alt="" fill className="object-cover pointer-events-none" sizes="128px" unoptimized />
      )}
      <span className="absolute top-1 left-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
        {index + 1}
      </span>
      {slot.status === 'done' && (
        <button
          type="button"
          className="absolute top-1 right-1 p-1 rounded-md bg-black/60 text-white hover:bg-black/80"
          aria-label={t('auction.editor.open')}
          onClick={onEdit}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
      {isCover && slot.status === 'done' && (
        <span className="absolute top-8 right-1 rounded-md bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
          {t('auction.upload.cover')}
        </span>
      )}
      {showProgress && (
        <div className="absolute inset-x-0 bottom-0 bg-black/75 px-2 py-1.5 text-[10px] text-white">
          <p>{slot.status === 'compressing' ? t('auction.upload.compressing') : t('auction.upload.uploading')}</p>
          <div className="mt-1 h-1 rounded-full bg-white/25 overflow-hidden">
            <div className="h-full bg-violet-400 transition-all" style={{ width: `${slot.progress}%` }} />
          </div>
          <p className="tabular-nums mt-0.5">{slot.progress}%</p>
        </div>
      )}
      {slot.status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/75 p-2 text-center">
          <p className="text-[10px] text-red-200 leading-tight">{t(mapErrorToKey(slot.errorCode))}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-[10px] font-medium text-white"
          >
            <RotateCcw className="h-3 w-3" />
            {t('auction.upload.retry')}
          </button>
        </div>
      )}
      <div className="absolute bottom-1 right-1 flex gap-1">
        <button
          type="button"
          className="p-1 rounded-lg bg-black/55 text-white touch-none cursor-grab active:cursor-grabbing"
          aria-label={t('auction.upload.reorder')}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className="p-1 rounded-lg bg-black/55 text-white"
          aria-label={t('auction.upload.remove')}
          onClick={onRemove}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </li>
  )
}

/** Piszkozat mentéshez: csak kész URL-ek és előnézet nélkül (blob nem marad). */
export function serializeAuctionImagesForDraft(slots: AuctionImageSlot[]): AuctionImageSlot[] {
  return slots
    .filter((s) => s.url)
    .map((s) => ({
      id: s.id,
      localPreview: s.url!,
      url: s.url,
      status: 'done' as const,
      progress: 100,
      contentRevision: s.contentRevision ?? 0,
    }))
}

export function countReadyAuctionImages(slots: AuctionImageSlot[]): number {
  return slots.filter((s) => s.url && s.status === 'done').length
}

export function hasPendingAuctionUploads(slots: AuctionImageSlot[]): boolean {
  return slots.some((s) => s.status === 'compressing' || s.status === 'uploading')
}