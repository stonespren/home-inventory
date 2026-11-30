// Barcode / QR detection. Uses the browser's native BarcodeDetector when it
// exists (Chrome on Android) and otherwise a WebAssembly polyfill whose .wasm is
// served by this app rather than a CDN, so scanning works on an offline LAN.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

export type Detected = { format: string; rawValue: string }
export interface Detector {
  detect(source: CanvasImageSource): Promise<Detected[]>
}

const FORMATS = [
  'qr_code',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'data_matrix',
]

export async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: any }).BarcodeDetector
  if (Native) {
    const supported: string[] = await Native.getSupportedFormats().catch(() => [])
    const formats = FORMATS.filter((f) => supported.includes(f))
    if (formats.includes('qr_code')) return new Native({ formats })
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith('.wasm') ? wasmUrl : prefix + path,
    },
  })
  return new BarcodeDetector({ formats: FORMATS as any })
}

/** If `value` is a link to an item or place in this app, return its route. */
export function parseAppLink(value: string, origins: string[]) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (!origins.includes(url.origin)) return null
  const match = /^\/(l|i)\/([0-9a-z]{10})\/?$/.exec(url.pathname)
  if (!match) return null
  return { kind: match[1] === 'l' ? ('location' as const) : ('item' as const), id: match[2]! }
}
