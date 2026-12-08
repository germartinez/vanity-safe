import { describe, expect, it } from 'vitest'
import { iconFileNames } from './chainIcons'
import { chainIconName } from './chainIconNames'

// The icons are read from @web3icons/core's build folder. If an update moves them, the
// app would quietly show letters everywhere; this fails instead.
describe('network icon files', () => {
  it('are found in the package', () => {
    expect(iconFileNames().length).toBeGreaterThan(100)
  })

  it('exist for the networks people use most', () => {
    const files = new Set(iconFileNames())
    for (const chain of [
      { id: 1, name: 'Ethereum' },
      { id: 8453, name: 'Base' },
      { id: 42161, name: 'Arbitrum One' },
      { id: 10, name: 'OP Mainnet' },
      { id: 137, name: 'Polygon' },
      { id: 100, name: 'Gnosis' },
      { id: 11155111, name: 'Sepolia' },
    ]) {
      const name = chainIconName(chain)
      expect(name, chain.name).toBeDefined()
      expect(files.has(name!), `${chain.name} -> ${name}`).toBe(true)
    }
  })
})
