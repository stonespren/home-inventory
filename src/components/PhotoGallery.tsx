import { Camera, ChevronLeft, ChevronRight, ImagePlus, Trash2 } from 'lucide'
import { createSignal, For, Show } from 'solid-js'
import { awaitPhotoTxId, db } from '~/lib/collections'
import { photoUrl } from '~/lib/queries'
import type { PhotoRow } from '~/lib/schemas'
import { Icon } from './Icon'
import { Dialog } from './ui/Dialog'
import { reportFailure, toast } from './ui/toast'

async function upload(file: File, owner: { item_id?: string; location_id?: string }) {
  const body = new FormData()
  body.set('file', file)
  if (owner.item_id) body.set('item_id', owner.item_id)
  if (owner.location_id) body.set('location_id', owner.location_id)
  const res = await fetch('/api/photos', { method: 'POST', body })
  const json = (await res.json().catch(() => ({}))) as { txid?: number; error?: string }
  if (!res.ok || json.txid === undefined)
    throw new Error(json.error ?? `Upload failed (${res.status})`)
  await awaitPhotoTxId(json.txid)
}

/**
 * Photos for an item or location: a horizontal strip with an "add photo" tile
 * (opens the camera on phones) and a full-screen viewer.
 */
export function PhotoGallery(props: {
  photos: PhotoRow[]
  owner: { item_id?: string; location_id?: string }
  /** Shown when there are no photos, e.g. "Add a photo of what's inside". */
  hint?: string
}) {
  const [uploading, setUploading] = createSignal(0)
  const [viewing, setViewing] = createSignal<number | null>(null)
  let input!: HTMLInputElement

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const list = [...files]
    input.value = ''
    setUploading((n) => n + list.length)
    for (const file of list) {
      try {
        await upload(file, props.owner)
      } catch (error) {
        toast.error("Couldn't upload photo", error instanceof Error ? error.message : String(error))
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const current = () => {
    const i = viewing()
    return i === null ? undefined : props.photos[i]
  }

  const remove = (photo: PhotoRow) => {
    setViewing(null)
    db().photos.delete(photo.id).when('settled').catch(reportFailure('delete the photo'))
  }

  return (
    <div>
      <div class="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
        <For each={props.photos}>
          {(photo, i) => (
            <button
              type="button"
              class="relative size-28 shrink-0 snap-start overflow-hidden rounded-xl bg-surface-2 sm:size-36"
              onClick={() => setViewing(i())}
              aria-label={`View photo ${i() + 1}`}
            >
              <img src={photoUrl(photo)} alt="" loading="lazy" class="size-full object-cover" />
            </button>
          )}
        </For>
        <For each={Array.from({ length: uploading() })}>
          {() => (
            <div
              class="size-28 shrink-0 animate-pulse rounded-xl bg-surface-2 sm:size-36"
              aria-label="Uploading"
            />
          )}
        </For>
        <label class="flex size-28 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line text-sm text-muted hover:bg-surface-2 sm:size-36">
          <Icon icon={props.photos.length ? ImagePlus : Camera} class="size-6" />
          <span class="px-2 text-center text-xs">
            {props.photos.length ? 'Add photo' : (props.hint ?? 'Add a photo')}
          </span>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            class="sr-only"
            onChange={(e) => onFiles(e.currentTarget.files)}
          />
        </label>
      </div>

      <Dialog
        open={viewing() !== null}
        onOpenChange={(open) => !open && setViewing(null)}
        title={`Photo ${(viewing() ?? 0) + 1} of ${props.photos.length}`}
        size="lg"
      >
        <Show when={current()}>
          {(photo) => (
            <div class="space-y-3">
              <img
                src={photoUrl(photo(), 'full')}
                alt=""
                class="mx-auto max-h-[65dvh] w-auto rounded-lg object-contain"
                width={photo().width}
                height={photo().height}
              />
              <div class="flex items-center justify-between gap-2">
                <div class="flex gap-1">
                  <button
                    type="button"
                    class="btn btn-icon"
                    aria-label="Previous photo"
                    disabled={(viewing() ?? 0) === 0}
                    onClick={() => setViewing((i) => Math.max(0, (i ?? 0) - 1))}
                  >
                    <Icon icon={ChevronLeft} />
                  </button>
                  <button
                    type="button"
                    class="btn btn-icon"
                    aria-label="Next photo"
                    disabled={(viewing() ?? 0) >= props.photos.length - 1}
                    onClick={() =>
                      setViewing((i) => Math.min(props.photos.length - 1, (i ?? 0) + 1))
                    }
                  >
                    <Icon icon={ChevronRight} />
                  </button>
                </div>
                <button type="button" class="btn text-danger" onClick={() => remove(photo())}>
                  <Icon icon={Trash2} class="size-4" />
                  Delete photo
                </button>
              </div>
            </div>
          )}
        </Show>
      </Dialog>
    </div>
  )
}
