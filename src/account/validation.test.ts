import { describe, expect, it } from 'vitest'
import {
  validateAddress,
  validateContractAddress,
  validateHexData,
  validateOptionalAddress,
  validateSetupCall,
  validateAtLeastOneOwner,
  validateHexString,
  validatePattern,
  validateThreshold,
  validateUniqueAddress,
} from './validation'

const a = '0x1111111111111111111111111111111111111111'
const b = '0x2222222222222222222222222222222222222222'

describe('validateHexString', () => {
  it('accepts empty values', () => {
    expect(validateHexString(true, '')).toBe(true)
  })

  it('requires 0x for prefixes', () => {
    expect(validateHexString(true, '0xabc')).toBe(true)
    expect(validateHexString(true, 'abc')).toBeTypeOf('string')
  })

  it('rejects 0x and non-hex characters for suffixes', () => {
    expect(validateHexString(false, 'abc')).toBe(true)
    expect(validateHexString(false, '0xabc')).toBeTypeOf('string')
    expect(validateHexString(false, 'xyz')).toBeTypeOf('string')
  })
})

describe('validateAddress', () => {
  it('requires a value', () => {
    expect(validateAddress('')).toBe('Address is required')
  })

  it('accepts 20-byte hex addresses only', () => {
    expect(validateAddress(a)).toBe(true)
    expect(validateAddress('0x1234')).toBeTypeOf('string')
  })

  it('checks the checksum only for mixed-case addresses', () => {
    const checksummed = '0xA0Cf798816D4b9b9866b5330EEa46a18382f251e'
    expect(validateAddress(checksummed)).toBe(true)
    expect(validateAddress(checksummed.toLowerCase())).toBe(true)
    expect(validateAddress(`0x${checksummed.slice(2).toUpperCase()}`)).toBe(true)
    expect(validateAddress('0xa0Cf798816D4b9b9866b5330EEa46a18382f251e')).toMatch(/checksum/)
  })

  it('rejects owners the Safe contract refuses', () => {
    expect(validateAddress(`0x${'0'.repeat(40)}`)).toBe('Cannot be the zero or sentinel address')
    expect(validateAddress(`0x${'0'.repeat(39)}1`)).toBe('Cannot be the zero or sentinel address')
    expect(validateAddress(`0x${'0'.repeat(39)}2`)).toBe(true)
  })
})

describe('validateUniqueAddress', () => {
  it('flags duplicates regardless of case', () => {
    const owners = [{ address: a }, { address: a.toUpperCase().replace('0X', '0x') }]
    expect(validateUniqueAddress(owners[1].address, 1, owners)).toBe('Address must be unique')
  })

  it('accepts distinct owners', () => {
    expect(validateUniqueAddress(b, 1, [{ address: a }, { address: b }])).toBe(true)
  })
})

describe('validateThreshold', () => {
  const owners = [{ address: a }, { address: b }]

  it('must be between 1 and the number of owners', () => {
    expect(validateThreshold(0, owners)).toBeTypeOf('string')
    expect(validateThreshold(3, owners)).toBeTypeOf('string')
    expect(validateThreshold(2, owners)).toBe(true)
  })
})

describe('validateAtLeastOneOwner', () => {
  it('requires one owner', () => {
    expect(validateAtLeastOneOwner([])).toBeTypeOf('string')
    expect(validateAtLeastOneOwner([{ address: a }])).toBe(true)
  })
})

describe('validatePattern', () => {
  it('requires a prefix or a suffix', () => {
    expect(validatePattern('', '')).toBe('Enter a prefix or a suffix')
    expect(validatePattern('0x', '')).toBe('Enter a prefix or a suffix')
    expect(validatePattern('0xab', '')).toBe(true)
    expect(validatePattern('', 'ab')).toBe(true)
  })

  it('caps prefix and suffix at 40 hex characters together', () => {
    expect(validatePattern(`0x${'a'.repeat(20)}`, 'b'.repeat(20))).toBe(true)
    expect(validatePattern(`0x${'a'.repeat(21)}`, 'b'.repeat(20))).toMatch(/at most 40/)
  })
})

describe('advanced settings', () => {
  it('requires a real contract address for the factory and singleton', () => {
    expect(validateContractAddress('')).toBe('Address is required')
    expect(validateContractAddress(`0x${'0'.repeat(40)}`)).toBe('Cannot be the zero address')
    expect(validateContractAddress('0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67')).toBe(true)
    expect(validateContractAddress('0x4E1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67')).toMatch(
      /checksum/,
    )
  })

  it('allows an empty fallback handler or setup target', () => {
    expect(validateOptionalAddress('')).toBe(true)
    expect(validateOptionalAddress('0x12')).toBeTypeOf('string')
  })

  it('accepts calldata only as whole bytes', () => {
    expect(validateHexData('')).toBe(true)
    expect(validateHexData('0x')).toBe(true)
    expect(validateHexData('0x8d80ff0a')).toBe(true)
    expect(validateHexData('0x8d8')).toBeTypeOf('string')
    expect(validateHexData('8d80ff0a')).toBeTypeOf('string')
  })

  it('needs a setup target when there is setup data', () => {
    expect(validateSetupCall('', '')).toBe(true)
    expect(validateSetupCall('', '0x')).toBe(true)
    expect(validateSetupCall('', '0x1234')).toBe('Add the contract to call')
    expect(validateSetupCall(a, '0x1234')).toBe(true)
  })
})
