import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SAFE_VERSION,
  SAFE_DEPLOYMENTS_TAG,
  SAFE_VERSIONS,
  contractName,
  getSafeVersion,
} from './versions'

describe('SAFE_VERSIONS', () => {
  // Catches a safe-deployments update that drops or renames a deployment
  it('has every expected deployment', () => {
    expect(Object.keys(SAFE_VERSIONS).sort()).toEqual(
      [
        '1.3.0',
        '1.3.0-eip155',
        '1.3.0-l2',
        '1.3.0-l2-eip155',
        '1.4.1',
        '1.4.1-l2',
        '1.5.0',
        '1.5.0-l2',
      ].sort(),
    )
    expect(SAFE_VERSIONS).toHaveProperty(DEFAULT_SAFE_VERSION)
  })

  it('offers 1.5.0, with the Safe{Wallet} setup', () => {
    expect(DEFAULT_SAFE_VERSION).toBe('1.5.0')
    expect(SAFE_VERSIONS['1.4.1'].setupTo).toBe('0xBD89A1CE4DDe368FFAB0eC35506eEcE0b1fFdc54')
    expect(SAFE_VERSIONS['1.5.0'].setupTo).toBe('0x900C7589200010D6C6eCaaE5B06EBe653bc2D82a')
    expect(SAFE_VERSIONS['1.4.1'].chainIds).toContain(11155111)
  })

  it('gives every version its creation code and some chains', () => {
    for (const contracts of Object.values(SAFE_VERSIONS)) {
      expect(contracts.proxyCreationCode).toMatch(/^0x[0-9a-f]+$/)
      expect(contracts.chainIds.length).toBeGreaterThan(0)
    }
  })

  it('rejects unknown versions clearly', () => {
    expect(() => getSafeVersion('9.9.9')).toThrow('Unknown Safe version "9.9.9"')
    expect(() => getSafeVersion('toString')).toThrow()
  })
})

describe('source links', () => {
  const assets = 'node_modules/@safe-global/safe-deployments'

  it('point at the installed safe-deployments release', () => {
    const { version } = JSON.parse(readFileSync(`${assets}/package.json`, 'utf8'))
    expect(SAFE_DEPLOYMENTS_TAG).toBe(`v${version}`)
  })

  it('point at the line with the official address', () => {
    const contracts = SAFE_VERSIONS['1.5.0']
    const expected = {
      factory: contracts.factory,
      singleton: contracts.singleton,
      fallbackHandler: contracts.fallbackHandler,
      setupTo: contracts.setupTo,
    }
    for (const [field, address] of Object.entries(expected)) {
      const url = contracts.sources[field as keyof typeof expected]
      const [, file, line] = url!.match(/src\/assets\/(.+\.json)#L(\d+)$/)!
      const lines = readFileSync(`${assets}/dist/assets/${file}`, 'utf8').split('\n')
      expect(lines[Number(line) - 1]).toContain(address)
    }
    // The setup data is setupToL2(L2 singleton), so it links to that singleton
    expect(contracts.sources.setupData).toContain('v1.5.0/safe_l2.json#L7')
  })
})

describe('contractName', () => {
  it('names published Safe contracts in any letter case', () => {
    const v150 = SAFE_VERSIONS['1.5.0']
    expect(contractName(v150.factory)).toBe('SafeProxyFactory 1.5.0')
    expect(contractName(v150.singleton.toLowerCase())).toBe('Safe 1.5.0')
    expect(contractName(v150.fallbackHandler)).toBe('CompatibilityFallbackHandler 1.5.0')
    expect(contractName(v150.setupTo)).toBe('SafeToL2Setup 1.5.0')
    expect(contractName('0x3E5c63644E683549055b9Be8653de26E0B4CD36E')).toBe('GnosisSafeL2 1.3.0')
  })

  it('leaves other addresses unnamed', () => {
    expect(contractName('0x1111111111111111111111111111111111111111')).toBeUndefined()
    expect(contractName('')).toBeUndefined()
  })
})
