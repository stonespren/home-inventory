// `status` is missing when the root `beforeLoad` failed (e.g. the database is
// down). The router still runs `head()` then, so it must not throw and hide
// that error.
type HeadContext = { status?: { appName: string } }

/** The configured app name, or undefined when the app status didn't load. */
export function appName(context: HeadContext): string | undefined {
  return context.status?.appName
}

/** `head()` helper: "Places · <APP_NAME>", or just the app name. */
export function title(context: HeadContext, page?: string) {
  const name = appName(context)
  const text = page && name ? `${page} · ${name}` : (page ?? name)
  return { meta: text ? [{ title: text }] : [] }
}
