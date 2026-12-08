// Minimal Solid 2 binding for TanStack Form.
//
// `@tanstack/solid-form` has no Solid 2 release yet (its 2.0 alphas are Form v2
// for Solid 1), so this wraps the framework-agnostic `@tanstack/form-core`
// directly. Field values are kept as strings/booleans (what inputs produce);
// the Zod schema validates them and converts to typed output on submit.
import { FieldApi, FormApi } from '@tanstack/form-core'
import { type Accessor, createSignal, onSettled } from 'solid-js'
import { z } from 'zod'
import { currencyDigits, parseDecimal } from './format'

type AnyFormApi = FormApi<any, any, any, any, any, any, any, any, any, any, any, any>
type AnyFieldApi = FieldApi<
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any
>

export type FieldBinding<V> = {
  name: string
  value: Accessor<V>
  /** First validation message, once the field was touched or a submit was attempted. */
  error: Accessor<string | undefined>
  setValue: (value: V) => void
  onBlur: () => void
}

export type Form<TValues extends Record<string, unknown>> = {
  api: AnyFormApi
  values: Accessor<TValues>
  isSubmitting: Accessor<boolean>
  /** Error thrown by onSubmit (e.g. a server rejection). */
  submitError: Accessor<string | undefined>
  field: <K extends keyof TValues & string>(name: K) => FieldBinding<TValues[K]>
  submit: (event?: Event) => Promise<void>
  reset: (values?: TValues) => void
}

function messageOf(error: unknown): string | undefined {
  if (!error) return undefined
  if (typeof error === 'string') return error
  if (Array.isArray(error)) return messageOf(error[0])
  if (typeof error === 'object' && 'message' in error) return String(error.message)
  return String(error)
}

export function createForm<
  TSchema extends z.ZodType<any, Record<string, unknown>>,
  TValues extends z.input<TSchema> & Record<string, unknown> = z.input<TSchema> &
    Record<string, unknown>,
>(options: {
  schema: TSchema
  defaultValues: TValues
  onSubmit: (values: z.output<TSchema>) => Promise<void> | void
}): Form<TValues> {
  const [submitError, setSubmitError] = createSignal<string | undefined>()
  const api: AnyFormApi = new FormApi({
    defaultValues: options.defaultValues,
    // form-core's generics can't relate a Zod input type to TValues; both are the same shape.
    validators: { onChange: options.schema as any, onSubmit: options.schema as any },
    onSubmit: async ({ value }) => {
      setSubmitError(undefined)
      try {
        await options.onSubmit(options.schema.parse(value))
      } catch (error) {
        setSubmitError(messageOf(error) ?? 'Something went wrong')
      }
    },
  })

  // A plain signal written straight from the store subscription, so a keystroke's
  // new value is readable in the same flush as the input event. (A memo over
  // `from()` delivered it one flush late; Kobalte's TextField then wrote the stale
  // value back into the input and called setSelectionRange, which throws on
  // type="email" and type="date" inputs.) Field mounts update the store during the
  // component body, hence ownedWrite.
  const [state, setState] = createSignal(api.state, { ownedWrite: true })
  const subscription = api.store.subscribe(() => setState(api.state))

  const fields = new Map<string, FieldBinding<any>>()
  const fieldApis: AnyFieldApi[] = []

  onSettled(() => {
    const cleanups = [api.mount(), ...fieldApis.map((f) => f.mount())]
    return () => {
      cleanups.forEach((fn) => fn())
      subscription.unsubscribe()
    }
  })

  const field = <K extends keyof TValues & string>(name: K): FieldBinding<TValues[K]> => {
    const existing = fields.get(name)
    if (existing) return existing
    const fieldApi: AnyFieldApi = new FieldApi({ form: api, name } as any)
    fieldApis.push(fieldApi)
    fieldApi.mount()
    const binding: FieldBinding<TValues[K]> = {
      name,
      value: () => state().values[name],
      error: () => {
        const s = state()
        const meta = s.fieldMeta[name]
        if (!meta || (!meta.isTouched && s.submissionAttempts === 0)) return undefined
        return messageOf(meta.errors)
      },
      setValue: (value) => fieldApi.handleChange(value),
      onBlur: () => fieldApi.handleBlur(),
    }
    fields.set(name, binding)
    return binding
  }

  return {
    api,
    values: () => state().values as TValues,
    isSubmitting: () => state().isSubmitting,
    submitError,
    field,
    submit: async (event) => {
      event?.preventDefault()
      await api.handleSubmit()
    },
    reset: (values) => api.reset(values),
  }
}

// ---------------------------------------------------------------------------
// Helpers for string-backed inputs
// ---------------------------------------------------------------------------

/** '' -> null, '12.5' or '12,5' -> 12.5; rejects non-numbers. */
export const optionalNumber = (opts: { min?: number; integer?: boolean } = {}) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || Number.isFinite(parseDecimal(v)), 'Enter a number')
    .refine(
      (v) => v === '' || opts.min === undefined || parseDecimal(v) >= opts.min,
      `Must be at least ${opts.min}`,
    )
    .refine(
      (v) => v === '' || !opts.integer || Number.isInteger(parseDecimal(v)),
      'Enter a whole number',
    )
    .transform((v) => (v === '' ? null : parseDecimal(v)))

/** Required number from a string input ('2.5' or '2,5'). */
export const requiredNumber = (opts: { min?: number } = {}) =>
  z
    .string()
    .trim()
    .min(1, 'Required')
    .refine((v) => Number.isFinite(parseDecimal(v)), 'Enter a number')
    .refine(
      (v) => opts.min === undefined || parseDecimal(v) >= opts.min,
      `Must be at least ${opts.min}`,
    )
    .transform((v) => parseDecimal(v))

/** '' -> null, otherwise an ISO date (yyyy-mm-dd, what <input type=date> produces). */
export const optionalDate = () =>
  z
    .string()
    .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Enter a date')
    .transform((v) => (v === '' ? null : v))

/**
 * A price in `currency` -> integer minor units ('12.99' EUR -> 1299,
 * '1.500' JPY -> 1500); '' -> null. Symbols and either decimal mark are fine.
 */
export const optionalMoney = (currency: string) => {
  const digits = currencyDigits(currency)
  const example = digits ? `12${'.'.padEnd(digits + 1, '9')}` : '1200'
  return z
    .string()
    .trim()
    .refine((v) => v === '' || parseDecimal(v, digits) >= 0, `Enter an amount like ${example}`)
    .transform((v) => (v === '' ? null : Math.round(parseDecimal(v, digits) * 10 ** digits)))
}
