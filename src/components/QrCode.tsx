import { createMemo } from 'solid-js'
import { renderSVG } from 'uqr'

/** Inline SVG QR code. */
export function QrCode(props: { value: string; class?: string; label?: string }) {
  const svg = createMemo(() => renderSVG(props.value, { border: 1, ecc: 'M' }))
  return (
    <div
      role="img"
      aria-label={props.label ?? `QR code for ${props.value}`}
      class={['[&>svg]:size-full', props.class]}
      innerHTML={svg()}
    />
  )
}
