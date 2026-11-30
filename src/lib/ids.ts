// Short, URL- and QR-friendly ids (Crockford base32, lowercase, no i/l/o/u).
// 10 characters = 50 bits of randomness, plenty for a household and short enough
// that QR labels stay small and easy to scan.
const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'
export const ID_LENGTH = 10
export const ID_PATTERN = /^[0-9a-hjkmnp-tv-z]{10}$/

export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ID_LENGTH))
  let id = ''
  for (const b of bytes) id += ALPHABET[b & 31]
  return id
}
