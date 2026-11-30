import '@tanstack/solid-start/server-only'
import sharp, { type OutputInfo } from 'sharp'

type Output = { data: Uint8Array<ArrayBuffer>; width: number; height: number }

/** Normalise an uploaded photo: honour EXIF rotation, strip metadata, emit WebP. */
export async function processPhoto(input: Uint8Array): Promise<{ full: Output; thumb: Output }> {
  const base = sharp(input, { failOn: 'error', limitInputPixels: 100_000_000 }).rotate()
  const [full, thumb] = await Promise.all([
    base
      .clone()
      .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true }),
    base
      .clone()
      .resize({ width: 480, height: 480, fit: 'cover', position: 'attention' })
      .webp({ quality: 75 })
      .toBuffer({ resolveWithObject: true }),
  ])
  const out = (r: { data: Buffer; info: OutputInfo }): Output => ({
    data: new Uint8Array(r.data),
    width: r.info.width,
    height: r.info.height,
  })
  return { full: out(full), thumb: out(thumb) }
}
