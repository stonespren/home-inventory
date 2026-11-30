import { Portal } from '@solidjs/web'
import { createFileRoute, Link, Outlet, redirect } from '@tanstack/solid-router'
import { House, type IconNode, MapPin, Package, ScanLine, Settings } from 'lucide'
import { For, Loading } from 'solid-js'
import { Icon } from '~/components/Icon'
import { ToastRegion } from '~/components/ui/toast'

export const Route = createFileRoute('/_app')({
  // Data comes from Electric collections, which only exist in the browser.
  ssr: false,
  beforeLoad: ({ context, location }) => {
    if (context.status.needsSetup) throw redirect({ to: '/setup' })
    const user = context.status.user
    if (!user) throw redirect({ to: '/login', search: { redirect: location.href } })
    const { appUrl, appOrigins, appName, currency } = context.status
    return { user, appUrl, appOrigins, appName, currency }
  },
  component: AppLayout,
})

const NAV: { to: string; label: string; icon: IconNode }[] = [
  { to: '/dashboard', label: 'Home', icon: House },
  { to: '/locations', label: 'Places', icon: MapPin },
  { to: '/items', label: 'Items', icon: Package },
  { to: '/scan', label: 'Scan', icon: ScanLine },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function AppLayout() {
  return (
    <div class="min-h-dvh md:flex">
      <nav
        aria-label="Main"
        class="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0 md:border-t-0 md:border-r md:pb-0"
      >
        <div class="hidden items-center gap-2 px-4 py-5 md:flex">
          <img src="/icon.svg" alt="" class="size-7" />
          <span class="truncate font-semibold">{Route.useRouteContext()().appName}</span>
        </div>
        <ul class="grid grid-cols-5 md:block md:space-y-1 md:px-2">
          <For each={NAV}>
            {(item) => (
              <li>
                <Link
                  to={item.to}
                  class="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted md:flex-row md:gap-3 md:rounded-lg md:px-3 md:text-sm"
                  activeProps={{ class: 'text-accent md:bg-accent-soft font-medium' }}
                  inactiveProps={{ class: 'md:hover:bg-surface-2' }}
                >
                  <Icon icon={item.icon} />
                  {item.label}
                </Link>
              </li>
            )}
          </For>
        </ul>
      </nav>
      <main class="min-w-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-10">
        <Loading fallback={<PageSkeleton />}>
          <Outlet />
        </Loading>
      </main>
      <Portal>
        <ToastRegion />
      </Portal>
    </div>
  )
}

function PageSkeleton() {
  return (
    <div
      class="mx-auto max-w-3xl animate-pulse space-y-4 px-4 py-6"
      aria-busy="true"
      aria-label="Loading"
    >
      <div class="h-7 w-40 rounded bg-surface-2" />
      <div class="h-24 rounded-xl bg-surface-2" />
      <div class="h-24 rounded-xl bg-surface-2" />
    </div>
  )
}
