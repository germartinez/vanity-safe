import { describe, expect, it } from 'vitest'
import { safeAppUrl } from './safeApp'

const address = '0xBEAe6A5640Ee9E8050E83749e70377e0b4550eD0'

describe('safeAppUrl', () => {
  it("points at the account with the network's short name", () => {
    expect(safeAppUrl(11155111, address)).toBe(`https://app.safe.global/home?safe=sep:${address}`)
    expect(safeAppUrl(8453, address)).toBe(`https://app.safe.global/home?safe=base:${address}`)
  })

  it("has no link for networks Safe's app doesn't support", () => {
    expect(safeAppUrl(123456789, address)).toBeUndefined()
  })
})
