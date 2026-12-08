import { describe, expect, it } from 'vitest'
import { zeroAddress } from 'viem'
import { type SafeConfig, encodeSafeSetup, resolveSafeConfig } from './address'
import { decodeCall, initializerParts } from './decode'

const owner1 = '0x1111111111111111111111111111111111111111'

describe('decodeCall', () => {
  it('reads the initializer and its setup call', () => {
    const owner = '0x1111111111111111111111111111111111111111'
    const config: SafeConfig = { owners: [owner], threshold: 1 }
    const setup = decodeCall(encodeSafeSetup(config))
    expect(setup?.name).toBe('setup')
    expect(setup?.args.map((arg) => arg.name)).toEqual([
      'owners',
      'threshold',
      'to',
      'data',
      'fallbackHandler',
      'paymentToken',
      'payment',
      'paymentReceiver',
    ])
    expect(setup?.args[0].value).toEqual([owner])
    expect(setup?.args[1].value).toBe('1')

    const resolved = resolveSafeConfig(config)
    const setupCall = decodeCall(resolved.setupData)
    expect(setupCall?.name).toBe('setupToL2')
    expect(setupCall?.args[0]).toMatchObject({ name: 'l2Singleton', type: 'address' })
  })

  it('leaves unknown calldata alone', () => {
    expect(decodeCall('0x12345678')).toBeUndefined()
    expect(decodeCall('0x')).toBeUndefined()
  })
})

describe('initializerParts', () => {
  it('cuts the initializer into its values without changing it', () => {
    const owners = [owner1, '0x2222222222222222222222222222222222222222'] as const
    const initializer = encodeSafeSetup({ owners: [...owners], threshold: 2 })
    const parts = initializerParts(initializer)
    expect(parts?.map((part) => part.hex).join('')).toBe(initializer)
    expect(parts?.map((part) => part.name)).toEqual([
      'setup selector',
      'owners (where the list starts)',
      'threshold',
      'to',
      'data (where it starts)',
      'fallbackHandler',
      'paymentToken',
      'payment',
      'paymentReceiver',
      'number of owners',
      'owner 1',
      'owner 2',
      'data length in bytes',
      'data',
    ])
    expect(parts?.[2].hex.endsWith('2')).toBe(true)
  })

  it('handles a setup without a setup call', () => {
    const initializer = encodeSafeSetup({
      owners: [owner1],
      threshold: 1,
      setupTo: zeroAddress,
      setupData: '0x',
    })
    const parts = initializerParts(initializer)
    expect(parts?.map((part) => part.hex).join('')).toBe(initializer)
    expect(parts?.at(-1)?.name).toBe('data length in bytes')
  })
})
