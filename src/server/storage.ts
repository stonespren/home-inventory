import '@tanstack/solid-start/server-only'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { AwsClient } from 'aws4fetch'
import { env } from './env'

export interface PhotoStorage {
  put(key: string, data: Uint8Array<ArrayBuffer>, contentType: string): Promise<void>
  /** Returns null when the object does not exist. */
  get(key: string): Promise<{ body: BodyInit; contentType: string } | null>
  delete(key: string): Promise<void>
}

const SAFE_KEY = /^[a-z0-9][a-z0-9/_-]*\.[a-z0-9]+$/

function assertKey(key: string) {
  if (!SAFE_KEY.test(key) || key.includes('..')) throw new Error(`Invalid storage key: ${key}`)
}

export function localStorage(root: string): PhotoStorage {
  const base = resolve(root)
  const pathFor = (key: string) => {
    assertKey(key)
    const p = resolve(join(base, key))
    if (!p.startsWith(base + sep)) throw new Error('Storage key escapes storage root')
    return p
  }
  return {
    async put(key, data) {
      const p = pathFor(key)
      await mkdir(dirname(p), { recursive: true })
      await writeFile(p, data)
    },
    async get(key) {
      try {
        const body = await readFile(pathFor(key))
        return {
          body,
          contentType: key.endsWith('.webp') ? 'image/webp' : 'application/octet-stream',
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw error
      }
    },
    async delete(key) {
      await rm(pathFor(key), { force: true })
    },
  }
}

export function s3Storage(opts: {
  endpoint: string
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  forcePathStyle: boolean
}): PhotoStorage {
  const client = new AwsClient({
    accessKeyId: opts.accessKeyId,
    secretAccessKey: opts.secretAccessKey,
    region: opts.region,
    service: 's3',
  })
  const endpoint = new URL(opts.endpoint)
  const urlFor = (key: string) => {
    assertKey(key)
    const url = new URL(endpoint)
    if (opts.forcePathStyle) {
      url.pathname = `${url.pathname.replace(/\/$/, '')}/${opts.bucket}/${key}`
    } else {
      url.hostname = `${opts.bucket}.${url.hostname}`
      url.pathname = `${url.pathname.replace(/\/$/, '')}/${key}`
    }
    return url.toString()
  }
  return {
    async put(key, data, contentType) {
      const res = await client.fetch(urlFor(key), {
        method: 'PUT',
        body: data,
        headers: { 'content-type': contentType },
      })
      if (!res.ok) throw new Error(`S3 upload failed (${res.status}): ${await res.text()}`)
    },
    async get(key) {
      const res = await client.fetch(urlFor(key))
      if (res.status === 404) return null
      if (!res.ok || !res.body) throw new Error(`S3 download failed (${res.status})`)
      return { body: res.body, contentType: res.headers.get('content-type') ?? 'image/webp' }
    },
    async delete(key) {
      const res = await client.fetch(urlFor(key), { method: 'DELETE' })
      if (!res.ok && res.status !== 404) throw new Error(`S3 delete failed (${res.status})`)
    },
  }
}

let cached: PhotoStorage | undefined

export function storage(): PhotoStorage {
  if (cached) return cached
  const e = env()
  cached =
    e.STORAGE_DRIVER === 's3'
      ? s3Storage({
          endpoint: e.S3_ENDPOINT!,
          region: e.S3_REGION,
          bucket: e.S3_BUCKET!,
          accessKeyId: e.S3_ACCESS_KEY_ID!,
          secretAccessKey: e.S3_SECRET_ACCESS_KEY!,
          forcePathStyle: e.S3_FORCE_PATH_STYLE,
        })
      : localStorage(e.STORAGE_PATH)
  return cached
}

export const photoKeys = (photoId: string) => ({
  full: `photos/${photoId}.webp`,
  thumb: `photos/${photoId}-thumb.webp`,
})

/** Best-effort removal of photo files after their rows are gone. */
export async function deletePhotoFiles(photoIds: string[]) {
  const s = storage()
  await Promise.all(
    photoIds.flatMap((id) => {
      const k = photoKeys(id)
      return [k.full, k.thumb].map((key) =>
        s.delete(key).catch((error) => console.error(`Failed to delete ${key}`, error)),
      )
    }),
  )
}
