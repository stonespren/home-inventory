/** `head()` helper: "Places · <APP_NAME>", or just the app name. */
export function title(context: { status: { appName: string } }, page?: string) {
  const name = context.status.appName
  return { meta: [{ title: page ? `${page} · ${name}` : name }] }
}
