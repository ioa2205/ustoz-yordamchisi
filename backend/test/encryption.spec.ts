import { describe, expect, it, beforeAll } from 'vitest'
import { randomBytes } from 'node:crypto'

import { encryptTokens, decryptTokens } from '../prisma/encryption.js'

describe('encryption', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'test'
    process.env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString('base64')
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
})
