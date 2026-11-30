import { createFileRoute, Link, useNavigate } from '@tanstack/solid-router'
import { Camera, CameraOff, Plus, ScanLine } from 'lucide'
import { createSignal, onSettled, Show } from 'solid-js'
import { Icon } from '~/components/Icon'
import { ItemList } from '~/components/ItemList'
import { Page, PageHeader, Section } from '~/components/PageHeader'
import { useItems, useLocationIndex, usePhotoIndex } from '~/lib/queries'
import { createDetector, type Detected, parseAppLink } from '~/lib/scanner'
import { title } from '~/lib/title'

export const Route = createFileRoute('/_app/scan')({
  head: ({ match }) => title(match.context, 'Scan'),
  component: ScanPage,
})

function ScanPage() {
  const context = Route.useRouteContext()
  const navigate = useNavigate()
  const items = useItems()
  const photos = usePhotoIndex()
  const index = useLocationIndex()

  const [status, setStatus] = createSignal<'starting' | 'scanning' | 'unavailable'>('starting')
  const [problem, setProblem] = createSignal('')
  const [code, setCode] = createSignal<string | null>(null)
  const [manual, setManual] = createSignal('')
  let video!: HTMLVideoElement
  // Set after a hit so one label isn't handled over and over.
  let paused = false

  const scanAgain = () => {
    setCode(null)
    setProblem('')
    paused = false
  }

  const matches = () => {
    const c = code()
    return c ? items().filter((i) => i.barcode === c) : []
  }

  const handle = (value: string) => {
    paused = true
    setProblem('')
    const link = parseAppLink(value, [window.location.origin, ...context().appOrigins])
    if (link) {
      void navigate(
        link.kind === 'location'
          ? { to: '/l/$id', params: { id: link.id } }
          : { to: '/i/$id', params: { id: link.id } },
      )
      return
    }
    if (/^https?:\/\//i.test(value)) {
      setProblem("That QR code isn't one of this app's labels.")
      return
    }
    const barcode = value.trim()
    setCode(barcode)
    const found = items().filter((i) => i.barcode === barcode)
    if (found.length === 1) void navigate({ to: '/i/$id', params: { id: found[0]!.id } })
  }

  onSettled(() => {
    let stream: MediaStream | undefined
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const start = async () => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStatus('unavailable')
        setProblem(
          'The camera only works when the app is opened over HTTPS (or on localhost). You can still type a code below.',
        )
        return
      }
      try {
        const detector = await createDetector()
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
          audio: false,
        })
        if (stopped) return
        video.srcObject = stream
        await video.play()
        setStatus('scanning')
        const tick = async () => {
          if (stopped) return
          if (!paused && video.readyState >= 2) {
            const found: Detected[] = await detector.detect(video).catch(() => [])
            if (found[0] && !paused) handle(found[0].rawValue)
          }
          timer = setTimeout(tick, 200)
        }
        void tick()
      } catch (error) {
        setStatus('unavailable')
        setProblem(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow it in your browser settings, or type a code below.'
            : 'No camera is available. You can type a code below.',
        )
      }
    }
    void start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  })

  return (
    <Page>
      <PageHeader title="Scan" />
      <p class="mb-3 text-sm text-muted">
        Point at a label's QR code to open it, or at a product barcode to find it.
      </p>

      <div class="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
        <video ref={video} class="size-full object-cover" playsinline muted />
        <Show when={status() === 'scanning'}>
          <div class="pointer-events-none absolute inset-[15%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_100vmax_rgba(0,0,0,0.35)]" />
        </Show>
        <Show when={status() !== 'scanning'}>
          <div class="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-white/80">
            <Icon icon={status() === 'starting' ? Camera : CameraOff} class="size-8" />
            <p class="text-sm">
              {status() === 'starting' ? 'Starting camera…' : 'Camera unavailable'}
            </p>
          </div>
        </Show>
      </div>

      <Show when={problem()}>
        <div
          role="alert"
          class="mt-3 flex items-center justify-between gap-3 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn"
        >
          <span>{problem()}</span>
          <Show when={status() === 'scanning'}>
            <button type="button" class="btn shrink-0" onClick={scanAgain}>
              Scan again
            </button>
          </Show>
        </div>
      </Show>

      <form
        class="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (manual().trim()) handle(manual().trim())
        }}
      >
        <input
          class="input"
          inputmode="numeric"
          placeholder="Type a barcode"
          aria-label="Barcode"
          value={manual()}
          onInput={(e) => setManual(e.currentTarget.value)}
        />
        <button type="submit" class="btn shrink-0">
          <Icon icon={ScanLine} class="size-4" />
          Look up
        </button>
      </form>

      <Show when={code()}>
        {(c) => (
          <Section title={`Barcode ${c()}`}>
            <Show
              when={matches().length > 0}
              fallback={
                <div class="card space-y-3 p-4 text-sm">
                  <p>Nothing in the inventory has this barcode yet.</p>
                  <div class="flex flex-wrap gap-2">
                    <Link to="/items/new" search={{ barcode: c() }} class="btn btn-primary">
                      <Icon icon={Plus} class="size-4" />
                      Add as new item
                    </Link>
                    <button type="button" class="btn" onClick={scanAgain}>
                      Scan again
                    </button>
                  </div>
                </div>
              }
            >
              <ItemList items={matches()} photos={photos()} locations={index()} />
            </Show>
          </Section>
        )}
      </Show>
    </Page>
  )
}
