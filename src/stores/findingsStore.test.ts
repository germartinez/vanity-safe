import { beforeEach, describe, expect, it } from 'vitest'
import { type Finding, useFindingsStore } from './findingsStore'

const finding: Finding = {
  address: '0xBEAe6A5640Ee9E8050E83749e70377e0b4550eD0',
  nonce: 1,
  config: { owners: ['0x1111111111111111111111111111111111111111'], threshold: 1 },
  prefix: '0xbe',
  suffix: '',
  isCaseSensitive: false,
  foundAt: 0,
}
const store = () => useFindingsStore.getState()
const deployments = () => store().findings[0].deployments

describe('addDeployment', () => {
  beforeEach(() => {
    useFindingsStore.setState({ findings: [] })
    store().add(finding)
  })

  it('remembers each network separately', () => {
    store().addDeployment(finding.address.toLowerCase(), 11155111, '0xabc')
    store().addDeployment(finding.address, 8453)
    expect(deployments()).toEqual({ 11155111: { hash: '0xabc' }, 8453: {} })
  })

  it('keeps the transaction when the address turns out to be deployed already', () => {
    store().addDeployment(finding.address, 8453, '0xabc')
    store().addDeployment(finding.address, 8453)
    expect(deployments()).toEqual({ 8453: { hash: '0xabc' } })
  })

  it('keeps them when the same address is found again', () => {
    store().addDeployment(finding.address, 8453, '0xabc')
    store().add({ ...finding, foundAt: 1 })
    expect(store().findings).toHaveLength(1)
    expect(deployments()).toEqual({ 8453: { hash: '0xabc' } })
  })
})
