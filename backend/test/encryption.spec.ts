import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'

import { encryptTokens, decryptTokens } from '../src/prisma/encryption.js'

describe('encryption', () => {
  let activeKey: string

  beforeAll(() => {
    process.env.NODE_ENV = 'test'
    activeKey = randomBytes(32).toString('base64')
    process.env.TOKEN_ENCRYPTION_KEY = activeKey
  })

  afterEach(() => {
    process.env.TOKEN_ENCRYPTION_KEY = activeKey
    delete process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS
  })

  it('round-trips a token payload', () => {
    const payload = {
      accessToken: 'ya29.example-access',
      refreshToken: '1//example-refresh',
      expiresAt: '2026-05-17T00:00:00.000Z',
    }
    const cipher = encryptTokens(payload)
    expect(cipher).toBeInstanceOf(Buffer)
    expect(cipher.length).toBeGreaterThan(12 + 16)

    const round = decryptTokens<typeof payload>(cipher)
    expect(round).toEqual(payload)
  })

  it('produces a different ciphertext each call (random IV)', () => {
    const payload = { accessToken: 'same' }
    const a = encryptTokens(payload)
    const b = encryptTokens(payload)
    expect(a.equals(b)).toBe(false)
  })

  it('rejects tampered ciphertext', () => {
    const cipher = encryptTokens({ secret: 'shh' })
    // Flip a byte inside the ciphertext region (after iv+tag).
    const lastIdx = cipher.length - 1
    cipher[lastIdx] = ((cipher[lastIdx] ?? 0) ^ 0x01) & 0xff
    expect(() => decryptTokens(cipher)).toThrow()
  })

  it('rejects a buffer that is too short to contain iv+tag', () => {
    expect(() => decryptTokens(Buffer.alloc(10))).toThrow(/too short/i)
  })

  it('rejects a malformed TOKEN_ENCRYPTION_KEY', () => {
    const original = process.env.TOKEN_ENCRYPTION_KEY
    try {
      process.env.TOKEN_ENCRYPTION_KEY = Buffer.from('short').toString('base64')
      expect(() => encryptTokens({ a: 1 })).toThrow(/32 bytes/)
    } finally {
      process.env.TOKEN_ENCRYPTION_KEY = original
    }
  })

  it('decrypts with the previous key during rollover and encrypts with the active key', () => {
    const previous = randomBytes(32).toString('base64')
    process.env.TOKEN_ENCRYPTION_KEY = previous
    const oldCipher = encryptTokens({ accessToken: 'old' })

    process.env.TOKEN_ENCRYPTION_KEY = activeKey
    process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS = previous
    expect(decryptTokens(oldCipher)).toEqual({ accessToken: 'old' })

    const newCipher = encryptTokens({ accessToken: 'new' })
    delete process.env.TOKEN_ENCRYPTION_KEY_PREVIOUS
    expect(decryptTokens(newCipher)).toEqual({ accessToken: 'new' })
  })
})
