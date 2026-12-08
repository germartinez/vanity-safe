import { describe, expect, it } from 'vitest'
import { MAX_START_NONCE, randomStartNonce } from './startNonce'

describe('randomStartNonce', () => {
  it('stays a whole number below 2^52, leaving room to count up exactly', () => {
    for (let i = 0; i < 1000; i++) {
      const nonce = randomStartNonce()
      expect(Number.isSafeInteger(nonce)).toBe(true)
      expect(nonce).toBeGreaterThanOrEqual(0)
      expect(nonce).toBeLessThan(MAX_START_NONCE)
    }
  })

  it('differs between searches', () => {
    const nonces = new Set(Array.from({ length: 100 }, randomStartNonce))
    expect(nonces.size).toBe(100)
  })
})
