import { describe, expect, it } from 'vitest'
import { chainIconName } from './chainIconNames'

describe('chainIconName', () => {
  it('finds mainnets by chain ID', () => {
    expect(chainIconName({ id: 1, name: 'Ethereum' })).toBe('ethereum')
    expect(chainIconName({ id: 8453, name: 'Base' })).toBe('base')
    expect(chainIconName({ id: 137, name: 'Polygon' })).toBe('polygon')
  })

  it("gives Ethereum's test networks the Ethereum icon", () => {
    expect(chainIconName({ id: 999_000_001, name: 'Holesky' })).toBe('ethereum')
  })

  it("gives other test networks their mainnet's icon", () => {
    expect(chainIconName({ id: 999_000_002, name: 'Base Goerli' })).toBe('base')
    // Polygon PoS, not Polygon zkEVM, whose short name is also "polygon"
    expect(chainIconName({ id: 999_000_003, name: 'Polygon Mumbai' })).toBe('polygon')
    expect(chainIconName({ id: 999_000_004, name: 'Gnosis Chiado' })).toBe(
      chainIconName({ id: 100, name: 'Gnosis' }),
    )
  })

  it('has no icon for an unknown network', () => {
    expect(chainIconName({ id: 999_000_005, name: 'Nowhere Chain' })).toBeUndefined()
  })

  it("never gives a mainnet another network's icon", () => {
    // Shares a first word with Polygon PoS, but isn't it
    expect(chainIconName({ id: 999_000_006, name: 'Polygon Something' })).toBeUndefined()
    expect(chainIconName({ id: 999_000_007, name: 'Base Camp' })).toBeUndefined()
  })
})
