import { keccak_256 } from '@noble/hashes/sha3.js'
import { type SafeConfig, getSafeCreate2Hashes } from '@/safe/address'

// Hot loop of the search. Works on bytes in reused buffers: two keccak hashes
// per nonce, no hex strings, and a checksum only for addresses that already
// match. `createSafeAddressPredictor` in safe.ts is the readable reference.

const HEX = '0123456789abcdef'
const encoder = new TextEncoder()

const hexToBytes = (hex: string) => {
  const clean = hex.replace(/^0x/, '')
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return bytes
}

/** Nibble `index` (0-39) of a 20-byte address, as in its hex form */
const nibbleAt = (bytes: Uint8Array, index: number) =>
  index & 1 ? bytes[index >> 1] & 0x0f : bytes[index >> 1] >> 4

export const toChecksumAddress = (address: Uint8Array) => {
  let lower = ''
  for (const byte of address) lower += HEX[byte >> 4] + HEX[byte & 0x0f]
  const hash = keccak_256(encoder.encode(lower))
  let checksummed = '0x'
  for (let i = 0; i < 40; i++) {
    checksummed += nibbleAt(hash, i) >= 8 ? lower[i].toUpperCase() : lower[i]
  }
  return checksummed
}

/**
 * Returns a function that maps a salt nonce to the 20 address bytes the Safe
 * proxy factory would deploy to. The returned bytes are only valid until the
 * next call.
 */
export const createSafeAddressHasher = (config: SafeConfig) => {
  const { factory, initializerHash, bytecodeHash } = getSafeCreate2Hashes(config)

  // salt = keccak256(initializerHash ++ uint256(saltNonce))
  const saltInput = new Uint8Array(64)
  saltInput.set(hexToBytes(initializerHash), 0)
  const nonceView = new DataView(saltInput.buffer)

  // address = keccak256(0xff ++ factory ++ salt ++ bytecodeHash)[12:]
  const create2Input = new Uint8Array(85)
  create2Input[0] = 0xff
  create2Input.set(hexToBytes(factory), 1)
  create2Input.set(hexToBytes(bytecodeHash), 53)

  return (saltNonce: number) => {
    // Nonces stay below 2^53, so only the low 8 bytes of the uint256 are used
    nonceView.setUint32(56, Math.floor(saltNonce / 2 ** 32))
    nonceView.setUint32(60, saltNonce >>> 0)
    create2Input.set(keccak_256(saltInput), 21)
    return keccak_256(create2Input).subarray(12)
  }
}

/**
 * Returns a function that tells whether 20 address bytes match the prefix
 * (with 0x) and suffix. Digits are compared on raw nibbles; the checksum is
 * only computed when letter case matters and everything else already matches.
 */
export const createPatternMatcher = ({
  prefix = '',
  suffix = '',
  isCaseSensitive,
}: {
  prefix?: string
  suffix?: string
  isCaseSensitive: boolean
}) => {
  const prefixHex = prefix.replace(/^0x/, '')
  const toNibbles = (hex: string) => Uint8Array.from(hex, (char) => parseInt(char, 16))
  const prefixNibbles = toNibbles(prefixHex)
  const suffixNibbles = toNibbles(suffix)
  const suffixStart = 40 - suffixNibbles.length
  const checkCase = isCaseSensitive && /[a-fA-F]/.test(prefixHex + suffix)

  return (address: Uint8Array) => {
    for (let i = 0; i < prefixNibbles.length; i++) {
      if (nibbleAt(address, i) !== prefixNibbles[i]) return false
    }
    for (let i = 0; i < suffixNibbles.length; i++) {
      if (nibbleAt(address, suffixStart + i) !== suffixNibbles[i]) return false
    }
    if (!checkCase) return true
    const checksummed = toChecksumAddress(address)
    return checksummed.startsWith(`0x${prefixHex}`) && checksummed.endsWith(suffix)
  }
}
