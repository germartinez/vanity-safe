import { describe, expect, it } from 'vitest'
import { zeroAddress } from 'viem'
import { createSafeAddressPredictor } from './address'
import { DEFAULT_SAFE_VERSION, SAFE_VERSIONS } from './versions'

// Expected addresses come from eth_call of SafeProxyFactory.createProxyWithNonce
// on Ethereum mainnet (and Sepolia for the default setup), so they are what a real
// deployment yields.
const owner1 = '0x1111111111111111111111111111111111111111'
const owner2 = '0x2222222222222222222222222222222222222222'
const owner3 = '0x3333333333333333333333333333333333333333'

// The older setup: the L2 singleton and no setup call. Hidden now, but saved addresses use it
const legacyL2 = { version: '1.4.1-l2' } as const

describe('createSafeAddressPredictor', () => {
  // Safe{Wallet}'s setup: L1 singleton plus SafeToL2Setup. Same result on mainnet and Sepolia
  it('matches the factory for the default (Safe{Wallet}) setup', () => {
    expect(DEFAULT_SAFE_VERSION).toBe('1.5.0')
    expect(createSafeAddressPredictor({ owners: [owner1], threshold: 1 })(9n)).toBe(
      '0xb0d9A6B3da3b84e2A0d58302f94AEe531FCbf965',
    )
  })

  it('matches the factory for the 1.4.1 Safe{Wallet} setup', () => {
    const v141 = { version: '1.4.1' } as const
    expect(createSafeAddressPredictor({ owners: [owner1], threshold: 1, ...v141 })(0n)).toBe(
      '0xC810f0915A19C890389eC27150eB457E566548d2',
    )
    expect(
      createSafeAddressPredictor({ owners: [owner1, owner2], threshold: 2, ...v141 })(5n),
    ).toBe('0x99aabF7ca8de58735E187E7f4b73f88224726024')
  })

  it('matches the factory for a 1/1 SafeL2', () => {
    const predict = createSafeAddressPredictor({ owners: [owner1], threshold: 1, ...legacyL2 })
    expect(predict(0n)).toBe('0xAcd1540B61b1fBb5629e3A4b8a0E9B3e452778ac')
  })

  it('matches the factory for a 2/3 SafeL2', () => {
    const predict = createSafeAddressPredictor({
      owners: [owner1, owner2, owner3],
      threshold: 2,
      ...legacyL2,
    })
    expect(predict(123456789n)).toBe('0xDd64742A92F7Bf99a11864a51b3B604fdB98F096')
  })

  // How a saved 1.4.1 L1 address resolves after migration: explicit singleton, no setup call
  it('matches the factory for the L1 Safe singleton', () => {
    const predict = createSafeAddressPredictor({
      owners: [owner1],
      threshold: 1,
      version: '1.4.1',
      singleton: SAFE_VERSIONS['1.4.1'].singleton,
      setupTo: zeroAddress,
      setupData: '0x',
    })
    expect(predict(42n)).toBe('0x0923641F30e644aDC15c0dcCF96b1539a3e0B357')
  })

  it('matches the 1.3.0 factory', () => {
    expect(
      createSafeAddressPredictor({ owners: [owner1], threshold: 1, version: '1.3.0-l2' })(7n),
    ).toBe('0xE80fe31d3D587971D26A1f02C57e6e08D778087c')
    expect(
      createSafeAddressPredictor({ owners: [owner1, owner2], threshold: 2, version: '1.3.0' })(
        1000n,
      ),
    ).toBe('0x518429bbEAa1E7D8A6Dd3d6A1AE7ba36de16e144')
  })

  it('matches the 1.5.0 factory', () => {
    expect(
      createSafeAddressPredictor({ owners: [owner1], threshold: 1, version: '1.5.0-l2' })(9n),
    ).toBe('0x118141538AD576D8920D5049f27DC2990D58f2E8')
  })

  it('matches a non-canonical (eip155) factory', () => {
    const predict = createSafeAddressPredictor({
      owners: [owner1],
      threshold: 1,
      version: '1.3.0-l2-eip155',
    })
    expect(predict(3n)).toBe('0xA4073EA2Ac4D7a9E3e33F712F334749D79057D7C')
  })

  it('matches the factory with no fallback handler and a setup call', () => {
    const predict = createSafeAddressPredictor({
      owners: [owner1],
      threshold: 1,
      ...legacyL2,
      fallbackHandler: zeroAddress,
      // MultiSendCallOnly 1.4.1, multiSend() with no transactions
      setupTo: '0x9641d764fc13c8B624c04430C7356C1C7C8102e2',
      setupData:
        '0x8d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000000',
    })
    expect(predict(5n)).toBe('0x6C44Fd23fcA880F541cA2c7B949A6E1E294f2F18')
  })

  it('accepts owners in any letter case', () => {
    const lower = createSafeAddressPredictor({ owners: [owner1], threshold: 1 })
    const upper = createSafeAddressPredictor({ owners: [`0x${'F'.repeat(40)}`], threshold: 1 })
    expect(lower(9n)).toBe('0xb0d9A6B3da3b84e2A0d58302f94AEe531FCbf965')
    expect(() => upper(0n)).not.toThrow()
  })

  it('gives different addresses for different nonces', () => {
    const predict = createSafeAddressPredictor({ owners: [owner1], threshold: 1 })
    expect(predict(1n)).not.toBe(predict(0n))
  })
})
