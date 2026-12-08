import { keccak_256 } from '@noble/hashes/sha3.js'
import { hexToBytes } from 'viem'
import { describe, expect, it } from 'vitest'
import { getSafeCreate2Hashes } from '@/safe/address'
import { createPatternMatcher, createSafeAddressHasher } from '@/search/safeSearch'
import { addressPattern, create2Template } from './config'

// These tests mirror the word-level steps the shader takes, so the CPU-side
// layout is checked without a GPU. The shader itself is checked against the
// CPU search in the browser.

const config = {
  owners: [
    '0x1111111111111111111111111111111111111111',
    '0x2222222222222222222222222222222222222222',
  ] as `0x${string}`[],
  threshold: 2,
}
const { factory, initializerHash, bytecodeHash } = getSafeCreate2Hashes(config)

const words = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return Array.from({ length: bytes.length / 4 }, (_, i) => view.getUint32(i * 4, true))
}

describe('create2Template', () => {
  it('becomes the real CREATE2 input once the salt is shifted in like the shader does', () => {
    const template = create2Template(factory, bytecodeHash)
    const hash = createSafeAddressHasher(config)

    for (const nonce of [0, 1, 99_999, 2 ** 40 + 3]) {
      const saltInput = new Uint8Array(64)
      saltInput.set(hexToBytes(initializerHash), 0)
      new DataView(saltInput.buffer).setBigUint64(56, BigInt(nonce))
      const salt = words(keccak_256(saltInput))

      const m = [...template]
      for (let i = 0; i < 8; i++) {
        m[5 + i] = (m[5 + i] | (salt[i] << 8)) >>> 0
        m[6 + i] = (m[6 + i] | (salt[i] >>> 24)) >>> 0
      }
      const block = new Uint8Array(new Uint32Array(m).buffer)

      // keccak256 of the 85-byte message equals one permutation over this padded block
      const message = block.slice(0, 85)
      expect(block[85]).toBe(0x01)
      expect(block[135]).toBe(0x80)
      expect(keccak_256(message).subarray(12)).toEqual(hash(nonce))
    }
  })
})

describe('addressPattern', () => {
  it('agrees with the CPU matcher (ignoring case)', () => {
    const hash = createSafeAddressHasher(config)
    const patterns = [
      { prefix: '0xa', suffix: '' },
      { prefix: '', suffix: 'b' },
      { prefix: '0x3c', suffix: '7' },
      { prefix: '0xABC', suffix: 'dE' },
    ]
    for (const { prefix, suffix } of patterns) {
      const { target, mask } = addressPattern(prefix, suffix)
      const matches = createPatternMatcher({ prefix, suffix, isCaseSensitive: false })
      for (let nonce = 0; nonce < 3000; nonce++) {
        const address = hash(nonce)
        // Address bytes 0..19 are hash words 3..7
        const padded = new Uint8Array(32)
        padded.set(address, 12)
        const w = words(padded).slice(3)
        const gpuMatch = w.every((word, k) => ((word ^ target[k]) & mask[k]) === 0)
        expect(gpuMatch).toBe(matches(address))
      }
    }
  })
})
