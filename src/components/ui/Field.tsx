import { TextField as K } from '@kobalte/core/text-field'
import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import type { FieldBinding } from '~/lib/form'

type Common = {
  field: FieldBinding<string>
  label: string
  description?: string
  placeholder?: string
  class?: string
  required?: boolean
}

/** Single-line text input bound to a form field. */
export function TextInput(
  props: Common & {
    type?: 'text' | 'email' | 'password' | 'date' | 'search' | 'url'
    inputmode?: 'text' | 'decimal' | 'numeric' | 'email' | 'search'
    autocomplete?: string
    autofocus?: boolean
    suffix?: JSX.Element
  },
) {
  return (
    <K
      class={['block', props.class]}
      name={props.field.name}
      value={props.field.value()}
      onChange={(v) => props.field.setValue(v)}
      validationState={props.field.error() ? 'invalid' : 'valid'}
      required={props.required}
    >
      <K.Label class="label">{props.label}</K.Label>
      <div class="relative">
        <K.Input
          class="input"
          type={props.type ?? 'text'}
          inputmode={props.inputmode}
          autocomplete={props.autocomplete}
          autofocus={props.autofocus}
          placeholder={props.placeholder}
          onBlur={() => props.field.onBlur()}
        />
        <Show when={props.suffix}>
          <span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
            {props.suffix}
          </span>
        </Show>
      </div>
      <Show when={props.description}>
        <K.Description class="mt-1 text-xs text-muted">{props.description}</K.Description>
      </Show>
      <K.ErrorMessage class="mt-1 text-sm text-danger">{props.field.error()}</K.ErrorMessage>
    </K>
  )
}

/** Multi-line text bound to a form field. */
export function TextArea(props: Common & { rows?: number }) {
  return (
    <K
      class={['block', props.class]}
      name={props.field.name}
      value={props.field.value()}
      onChange={(v) => props.field.setValue(v)}
      validationState={props.field.error() ? 'invalid' : 'valid'}
    >
      <K.Label class="label">{props.label}</K.Label>
      <K.TextArea
        class="input min-h-20"
        rows={props.rows ?? 3}
        autoResize
        placeholder={props.placeholder}
        onBlur={() => props.field.onBlur()}
      />
      <K.ErrorMessage class="mt-1 text-sm text-danger">{props.field.error()}</K.ErrorMessage>
    </K>
  )
}

export function FormError(props: { message: string | undefined }) {
  return (
    <Show when={props.message}>
      <p role="alert" class="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
        {props.message}
      </p>
    </Show>
  )
}
