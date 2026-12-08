import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  createPatternMatcher,
  createSafeAddressHasher,
  toChecksumAddress,
} from '@/search/safeSearch'
import { createWasmSearch } from './wasmSearch'

const wasm = readFileSync(new URL('./search.wasm', import.meta.url))
const owner1 = '0x1111111111111111111111111111111111111111' as const
const owner2 = '0x2222222222222222222222222222222222222222' as const

describe('createWasmSearch', () => {
  // Same eth_call fixture as safe.test.ts: what the factory really deploys to
  it('matches the factory', async () => {
    const search = await createWasmSearch(wasm, { owners: [owner1], threshold: 1 }, {})
    expect(toChecksumAddress(search.hash(9))).toBe('0xb0d9A6B3da3b84e2A0d58302f94AEe531FCbf965')
  })

  it('agrees with the JS hasher across nonces, including above 2^32', async () => {
    const config = { owners: [owner1, owner2], threshold: 2 }
    const search = await createWasmSearch(wasm, config, {})
    const hash = createSafeAddressHasher(config)
    const nonces = [
      ...Array.from({ length: 300 }, (_, i) => i),
      2 ** 32 - 1,
      2 ** 32,
      2 ** 40 + 12345,
      2 ** 52 + 7,
    ]
    for (const nonce of nonces) {
      expect(toChecksumAddress(search.hash(nonce))).toBe(toChecksumAddress(hash(nonce)))
    }
  })

  it('finds the same first match as the JS loop', async () => {
    const config = { owners: [owner1], threshold: 1 }
    const pattern = { prefix: '0xab', suffix: 'c', isCaseSensitive: false }
    const search = await createWasmSearch(wasm, config, pattern)
    const hash = createSafeAddressHasher(config)
    const matches = createPatternMatcher(pattern)

    const first = 2 ** 40
    let expected = first
    while (!matches(hash(expected))) expected++

    const offset = search.search(first, 1_000_000)
    expect(first + offset).toBe(expected)
    expect(toChecksumAddress(search.address())).toBe(toChecksumAddress(hash(expected)))
  })

  it('reports no match when there is none in the range', async () => {
    const search = await createWasmSearch(
      wasm,
      { owners: [owner1], threshold: 1 },
      { prefix: '0x' + 'f'.repeat(20) },
    )
    expect(search.search(0, 1000)).toBe(-1)
  })
})
