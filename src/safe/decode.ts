// Reads calldata back into something people can check

import { type Hex, decodeFunctionData, parseAbi } from 'viem'

// Calls the deployment parameters can contain: the Safe's setup, Safe{Wallet}'s switch to
// the L2 singleton, and enabling modules with SafeModuleSetup
const knownCallsAbi = parseAbi([
  'function setup(address[] owners, uint256 threshold, address to, bytes data, address fallbackHandler, address paymentToken, uint256 payment, address paymentReceiver)',
  'function setupToL2(address l2Singleton)',
  'function enableModules(address[] modules)',
])

export type DecodedCall = {
  name: string
  args: { name: string; type: string; value: string | string[] }[]
}

/** Reads calldata for one of the known calls; undefined for anything else */
export const decodeCall = (data: Hex): DecodedCall | undefined => {
  try {
    const { functionName, args = [] } = decodeFunctionData({ abi: knownCallsAbi, data })
    const item = knownCallsAbi.find((entry) => entry.name === functionName)
    if (!item) return undefined
    return {
      name: functionName,
      args: item.inputs.map((input, index) => {
        const value = (args as readonly unknown[])[index]
        return {
          name: input.name ?? `arg${index}`,
          type: input.type,
          value: Array.isArray(value) ? value.map(String) : String(value),
        }
      }),
    }
  } catch {
    return undefined
  }
}

export type HexPart = { name: string; hex: string }

/**
 * The initializer cut into the values it encodes, in order and together exactly the
 * initializer: the setup selector, its eight head words (dynamic ones point further
 * on), then the signers list and the setup call data. Undefined if it isn't laid out
 * that way.
 */
export const initializerParts = (initializer: Hex): HexPart[] | undefined => {
  const body = initializer.slice(2)
  const word = (at: number) => body.slice(at, at + 64)
  const parts: HexPart[] = [{ name: 'setup selector', hex: `0x${body.slice(0, 8)}` }]
  const head = [
    'owners (where the list starts)',
    'threshold',
    'to',
    'data (where it starts)',
    'fallbackHandler',
    'paymentToken',
    'payment',
    'paymentReceiver',
  ]
  head.forEach((name, index) => parts.push({ name, hex: word(8 + index * 64) }))

  // The two dynamic values follow, signers first, as encodeFunctionData lays them out
  const ownersAt = 8 + Number.parseInt(word(8), 16) * 2
  const dataAt = 8 + Number.parseInt(word(8 + 3 * 64), 16) * 2
  if (ownersAt !== 8 + head.length * 64 || dataAt <= ownersAt) return undefined
  let at = ownersAt
  const ownerCount = Number.parseInt(word(at), 16)
  parts.push({ name: 'number of owners', hex: word(at) })
  at += 64
  for (let index = 0; index < ownerCount; index++) {
    parts.push({ name: `owner ${index + 1}`, hex: word(at) })
    at += 64
  }
  if (at !== dataAt) return undefined
  const dataLength = Number.parseInt(word(at), 16)
  parts.push({ name: 'data length in bytes', hex: word(at) })
  at += 64
  if (dataLength > 0) {
    const padded = Math.ceil(dataLength / 32) * 64
    parts.push({ name: 'data', hex: body.slice(at, at + padded) })
    at += padded
  }
  return at === body.length ? parts : undefined
}
