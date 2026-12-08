import deployments from '@safe-global/safe-deployments/dist/assets/v1.5.0/safe_proxy_factory.json'
import { describe, expect, it } from 'vitest'
import { networks } from './networks'

describe('networks', () => {
  it('are exactly the ones safe-deployments lists for Safe 1.5.0', () => {
    const listed = Object.keys(deployments.networkAddresses).map(Number)
    expect(networks.map(({ id }) => id).sort((a, b) => a - b)).toEqual(listed.sort((a, b) => a - b))
  })

  it('all have a name of their own', () => {
    const names = networks.map(({ name }) => name)
    expect(names.filter((name) => /^Chain \d+$/.test(name))).toEqual([])
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
  })
})
