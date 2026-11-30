import { Check, Plus } from 'lucide'
import { createSignal, For, Show } from 'solid-js'
import { db } from '~/lib/collections'
import { newId } from '~/lib/ids'
import type { TagIndex } from '~/lib/queries'
import { TAG_COLORS, type TagColor, type TagRow } from '~/lib/schemas'
import { Icon } from './Icon'
import { reportFailure } from './ui/toast'

// Static class names so Tailwind can see them.
export const TAG_STYLES: Record<TagColor, string> = {
  slate: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
  red: 'bg-red-500/15 text-red-700 dark:text-red-300',
  orange: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  amber: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  green: 'bg-green-500/15 text-green-700 dark:text-green-300',
  teal: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  blue: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  violet: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  pink: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
}

export const TAG_SWATCHES: Record<TagColor, string> = {
  slate: 'bg-slate-500',
  red: 'bg-red-500',
  orange: 'bg-orange-500',
  amber: 'bg-amber-500',
  green: 'bg-green-500',
  teal: 'bg-teal-500',
  blue: 'bg-blue-500',
  violet: 'bg-violet-500',
  pink: 'bg-pink-500',
}

export function TagChip(props: { tag: TagRow }) {
  return (
    <span class={['chip', TAG_STYLES[props.tag.color] ?? TAG_STYLES.slate]}>{props.tag.name}</span>
  )
}

export function TagList(props: { tags: TagRow[] }) {
  return (
    <Show when={props.tags.length > 0}>
      <div class="flex flex-wrap gap-1">
        <For each={props.tags}>{(tag) => <TagChip tag={tag} />}</For>
      </div>
    </Show>
  )
}

const now = () => new Date().toISOString()

/** Toggle tags on an item, or create a new tag inline. */
export function TagPicker(props: { itemId: string; index: TagIndex }) {
  const [draft, setDraft] = createSignal('')
  const has = (tagId: string) => props.index.itemIdsFor(tagId).has(props.itemId)

  const toggle = (tag: TagRow) => {
    const c = db().itemTags
    const tx = has(tag.id)
      ? c.delete(`${props.itemId}:${tag.id}`)
      : c.insert({ item_id: props.itemId, tag_id: tag.id, created_at: now() })
    tx.when('settled').catch(reportFailure('update tags'))
  }

  const create = (e: Event) => {
    e.preventDefault()
    const name = draft().trim()
    if (!name) return
    const existing = props.index.all.find((t) => t.name.toLowerCase() === name.toLowerCase())
    setDraft('')
    if (existing) {
      if (!has(existing.id)) toggle(existing)
      return
    }
    const id = newId()
    const color = TAG_COLORS[props.index.all.length % TAG_COLORS.length]!
    db()
      .tags.insert({ id, name, color, created_at: now(), updated_at: now() })
      .when('settled')
      .then(() =>
        db()
          .itemTags.insert({ item_id: props.itemId, tag_id: id, created_at: now() })
          .when('settled'),
      )
      .catch(reportFailure('create the tag'))
  }

  return (
    <div class="space-y-3">
      <div class="flex flex-wrap gap-1.5">
        <For each={props.index.all}>
          {(tag) => (
            <button
              type="button"
              aria-pressed={has(tag.id) ? 'true' : 'false'}
              class={[
                'chip min-h-8 border px-2.5 text-sm',
                has(tag.id)
                  ? [TAG_STYLES[tag.color], 'border-transparent']
                  : 'border-line text-muted',
              ]}
              onClick={() => toggle(tag)}
            >
              <Show when={has(tag.id)}>
                <Icon icon={Check} class="size-3.5" />
              </Show>
              {tag.name}
            </button>
          )}
        </For>
      </div>
      <form class="flex gap-2" onSubmit={create}>
        <input
          class="input"
          placeholder="New tag"
          aria-label="New tag name"
          maxlength={60}
          value={draft()}
          onInput={(e) => setDraft(e.currentTarget.value)}
        />
        <button type="submit" class="btn shrink-0" disabled={!draft().trim()}>
          <Icon icon={Plus} class="size-4" />
          Add
        </button>
      </form>
    </div>
  )
}
