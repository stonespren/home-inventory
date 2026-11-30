import { Minus, Plus } from 'lucide'
import { db } from '~/lib/collections'
import { formatQuantity } from '~/lib/format'
import type { ItemRow } from '~/lib/schemas'
import { Icon } from './Icon'
import { reportFailure } from './ui/toast'

/** Optimistic +/- buttons; changes sync to every device through Electric. */
export function QuantityStepper(props: { item: ItemRow; size?: 'sm' | 'lg' }) {
  const change = (delta: number) => {
    const next = Math.max(0, Math.round((props.item.quantity + delta) * 1000) / 1000)
    if (next === props.item.quantity) return
    db()
      .items.update(props.item.id, (draft) => {
        draft.quantity = next
      })
      .when('settled')
      .catch(reportFailure('update the quantity'))
  }
  const big = () => props.size === 'lg'
  return (
    <div class="inline-flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
      <button
        type="button"
        class={['btn btn-ghost px-0', big() ? 'size-11' : 'size-8 min-h-8']}
        aria-label={`Remove one ${props.item.name}`}
        disabled={props.item.quantity <= 0}
        onClick={() => change(-1)}
      >
        <Icon icon={Minus} class={big() ? 'size-5' : 'size-4'} />
      </button>
      <output
        class={['min-w-12 text-center font-semibold tabular-nums', big() ? 'text-xl' : 'text-sm']}
        aria-live="polite"
      >
        {formatQuantity(props.item.quantity, big() ? props.item.unit : '')}
      </output>
      <button
        type="button"
        class={['btn btn-ghost px-0', big() ? 'size-11' : 'size-8 min-h-8']}
        aria-label={`Add one ${props.item.name}`}
        onClick={() => change(1)}
      >
        <Icon icon={Plus} class={big() ? 'size-5' : 'size-4'} />
      </button>
    </div>
  )
}
