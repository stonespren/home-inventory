// TanStack Start logs the error Node raises when a client disconnects mid-request
// ("aborted", ECONNRESET). Browsers drop sync long-polls all the time (reload,
// navigation, a phone's screen turning off), so those would flood the logs;
// everything else is still logged. Used by the production server and `pnpm dev`.
// Idempotent: Vite re-evaluates its config on every dev-server restart.
const installed = Symbol.for('home-inventory.quietClientAborts')

export function quietClientAborts() {
  if (console.error[installed]) return
  const logError = console.error
  console.error = (...args) => {
    const [error] = args
    if (
      args.length === 1 &&
      error instanceof Error &&
      error.message === 'aborted' &&
      error.code === 'ECONNRESET'
    )
      return
    logError(...args)
  }
  console.error[installed] = true
}
