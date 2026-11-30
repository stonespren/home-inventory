import type { IconNode } from 'lucide'

const escape = (v: unknown) =>
  String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

const toMarkup = (node: IconNode) =>
  node
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .map(([k, v]) => `${k}="${escape(v)}"`)
        .join(' ')
      return `<${tag} ${a}/>`
    })
    .join('')

/** Renders a Lucide icon (from the framework-agnostic `lucide` package). */
export function Icon(props: { icon: IconNode; class?: string; label?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      class={['size-5 shrink-0', props.class]}
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={props.label ? undefined : 'true'}
      innerHTML={toMarkup(props.icon)}
    />
  )
}
