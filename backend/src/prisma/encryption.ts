/**
 * AES-256-GCM helpers for OAuth-token storage at rest.
 *
 * Stored buffer layout: [12B iv][16B authTag][N B ciphertext]
 * Used by UserIntegration.encryptedTokens.
 *
 * Key sourcing:
 * - Production: TOKEN_ENCRYPTION_KEY env var, base64 of exactly 32 bytes. Absence throws.
 * - Rotation: TOKEN_ENCRYPTION_KEY_PREVIOUS is accepted for decryption only.
 * - Development (NODE_ENV !== 'production'): falls back to a deterministic key with a
 *   `[insecure]` warning. Never let this branch fire in production.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGO = 'aes-256-gcm'
const IV_LEN = 12
const TAG_LEN = 16
const KEY_LEN = 32

const INSECURE_DEV_KEY_B64 = 'ZGV2LWluc2VjdXJlLWtleS1ub3QtZm9yLXByb2R1Y3Rpb24h' // 32 bytes
let warnedDevKey = false

function resolveKeys(): Buffer[] {
  const env = process.env.TOKEN_ENCRYPTION_KEY
  if (env && env.length > 0) {
    return [
      decodeKey('TOKEN_ENCRYPTION_KEY', env),
      ...(process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS
        ? [decodeKey('TOKEN_ENCRYPTION_KEY_PREVIOUS', process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS)]
        : []),
    ]
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('TOKEN_ENCRYPTION_KEY is required in production.')
  }
  if (!warnedDevKey) {
    // eslint-disable-next-line no-console
    console.warn('[insecure] TOKEN_ENCRYPTION_KEY not set - using a deterministic dev key.')
    warnedDevKey = true
  }
  const key = Buffer.from(INSECURE_DEV_KEY_B64, 'base64')
  if (key.length !== KEY_LEN) {
    throw new Error('Insecure dev key is the wrong length; this is a bug.')
  }
  return [key]
}

function decodeKey(name: string, encoded: string): Buffer {
  const key = Buffer.from(encoded, 'base64')
  if (key.length !== KEY_LEN) {
    throw new Error(`${name} must decode to exactly ${KEY_LEN} bytes; got ${key.length}.`)
  }
  return key
}

export function encryptTokens(plain: object): Buffer {
  const key = resolveKeys()[0]!
  const iv = randomBytes(IV_LEN)
  const cipher = createCipheriv(ALGO, key, iv)
  const data = Buffer.from(JSON.stringify(plain), 'utf8')
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()])
  const authTag = cipher.getAuthTag()
  return Buffer.concat([iv, authTag, ciphertext])
}

export function decryptTokens<T = unknown>(bytes: Buffer): T {
  if (bytes.length < IV_LEN + TAG_LEN) {
    throw new Error('Encrypted token blob is too short to be valid.')
  }
  const iv = bytes.subarray(0, IV_LEN)
  const authTag = bytes.subarray(IV_LEN, IV_LEN + TAG_LEN)
  const ciphertext = bytes.subarray(IV_LEN + TAG_LEN)
  let lastError: unknown
  for (const key of resolveKeys()) {
    try {
      const decipher = createDecipheriv(ALGO, key, iv)
      decipher.setAuthTag(authTag)
      const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()])
      return JSON.parse(plain.toString('utf8')) as T
    } catch (err) {
      lastError = err
    }
  }
  throw lastError ?? new Error('Unable to decrypt token blob.')
}
