import { getAddress, hexToBytes, toHex } from 'viem'
import { describe, expect, it } from 'vitest'
import { createSafeAddressPredictor } from '@/safe/address'
import { SAFE_VERSIONS } from '@/safe/versions'
import { createPatternMatcher, createSafeAddressHasher, toChecksumAddress } from './safeSearch'

const owner1 = '0x1111111111111111111111111111111111111111' as const
const owner2 = '0x2222222222222222222222222222222222222222' as const
const owner3 = '0x3333333333333333333333333333333333333333' as const

const addressOf = (hash: (nonce: number) => Uint8Array, nonce: number) =>
  toChecksumAddress(hash(nonce))

describe('createSafeAddressHasher', () => {
  // Same eth_call fixtures as safe.test.ts: what the mainnet factory deploys to
  it('matches the factory', () => {
    expect(addressOf(createSafeAddressHasher({ owners: [owner1], threshold: 1 }), 9)).toBe(
      '0xb0d9A6B3da3b84e2A0d58302f94AEe531FCbf965',
    )
    expect(
      addressOf(createSafeAddressHasher({ owners: [owner1], threshold: 1, version: '1.4.1' }), 0),
    ).toBe('0xC810f0915A19C890389eC27150eB457E566548d2')
    expect(
      addressOf(
        createSafeAddressHasher({ owners: [owner1], threshold: 1, version: '1.4.1-l2' }),
        0,
      ),
    ).toBe('0xAcd1540B61b1fBb5629e3A4b8a0E9B3e452778ac')
    expect(
      addressOf(
        createSafeAddressHasher({
          owners: [owner1, owner2, owner3],
          threshold: 2,
          version: '1.4.1-l2',
        }),
        123456789,
      ),
    ).toBe('0xDd64742A92F7Bf99a11864a51b3B604fdB98F096')
    expect(
      addressOf(
        createSafeAddressHasher({
          owners: [owner1],
          threshold: 1,
          version: '1.4.1',
          singleton: SAFE_VERSIONS['1.4.1'].singleton,
          setupTo: '0x0000000000000000000000000000000000000000',
          setupData: '0x',
        }),
        42,
      ),
    ).toBe('0x0923641F30e644aDC15c0dcCF96b1539a3e0B357')
  })

  it('agrees with the viem reference across nonces, including above 2^32', () => {
    const config = { owners: [owner1, owner2], threshold: 2 }
    const hash = createSafeAddressHasher(config)
    const predict = createSafeAddressPredictor(config)
    const nonces = [
      ...Array.from({ length: 500 }, (_, i) => i),
      2 ** 32 - 1,
      2 ** 32,
      2 ** 40 + 12345,
      Number.MAX_SAFE_INTEGER,
    ]
    for (const nonce of nonces) {
      expect(addressOf(hash, nonce)).toBe(predict(BigInt(nonce)))
    }
  })
})

describe('toChecksumAddress', () => {
  it('matches viem for random addresses', () => {
    for (let i = 0; i < 200; i++) {
      const bytes = crypto.getRandomValues(new Uint8Array(20))
      expect(toChecksumAddress(bytes)).toBe(getAddress(toHex(bytes)))
    }
  })
})

describe('createPatternMatcher', () => {
  // 0xAcd1540B61b1fBb5629e3A4b8a0E9B3e452778ac
  const address = hexToBytes('0xacd1540b61b1fbb5629e3a4b8a0e9b3e452778ac')

  it('ignores case unless asked', () => {
    expect(createPatternMatcher({ prefix: '0xACD1', isCaseSensitive: false })(address)).toBe(true)
    expect(createPatternMatcher({ suffix: '778AC', isCaseSensitive: false })(address)).toBe(true)
    expect(createPatternMatcher({ prefix: '0xacd2', isCaseSensitive: false })(address)).toBe(false)
  })

  it('matches odd lengths on both ends', () => {
    expect(
      createPatternMatcher({ prefix: '0xacd15', suffix: '8ac', isCaseSensitive: false })(address),
    ).toBe(true)
    expect(
      createPatternMatcher({ prefix: '0xacd15', suffix: '8ad', isCaseSensitive: false })(address),
    ).toBe(false)
  })

  it('checks the checksum casing when case-sensitive', () => {
    expect(createPatternMatcher({ prefix: '0xAcd1', isCaseSensitive: true })(address)).toBe(true)
    expect(createPatternMatcher({ prefix: '0xacd1', isCaseSensitive: true })(address)).toBe(false)
    expect(createPatternMatcher({ suffix: '778ac', isCaseSensitive: true })(address)).toBe(true)
    expect(createPatternMatcher({ suffix: '778AC', isCaseSensitive: true })(address)).toBe(false)
  })
})
