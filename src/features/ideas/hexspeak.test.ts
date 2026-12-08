import { describe, expect, it } from 'vitest'
import { HEXSPEAK, toHexspeak } from './hexspeak'

describe('toHexspeak', () => {
  it('swaps letters for lookalike digits and drops spaces', () => {
    expect(toHexspeak('Dead beef')).toBe('deadbeef')
    expect(toHexspeak('Oddball')).toBe('0ddba11')
    expect(toHexspeak('Scalable')).toBe('5ca1ab1e')
    expect(toHexspeak('Bagel')).toBe('ba6e1')
  })

  it("returns undefined for words hex can't spell", () => {
    expect(toHexspeak('Wallet')).toBeUndefined()
  })
})

describe('HEXSPEAK', () => {
  const words = HEXSPEAK.flatMap((group) => group.words)

  it('only lists words that spell in hex', () => {
    expect(words.filter((word) => !toHexspeak(word))).toEqual([])
  })

  it('lists each spelling once', () => {
    const hexes = words.map(toHexspeak)
    expect(hexes.filter((hex, index) => hexes.indexOf(hex) !== index)).toEqual([])
  })
})
