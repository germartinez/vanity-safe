import { CONFIG } from './shader'

// Builds the `config` buffer the shader reads. Kept free of WebGPU so it can
// be unit tested.

const RATE = 136 // keccak256 block size in bytes

const hexToBytes = (hex: string) => {
  const clean = hex.replace(/^0x/, '')
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return bytes
}

const toWords = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return Array.from({ length: bytes.length / 4 }, (_, i) => view.getUint32(i * 4, true))
}

/** One padded keccak block: 0xff ++ factory ++ <salt> ++ bytecodeHash, salt left as zeros */
export const create2Template = (factory: string, bytecodeHash: string) => {
  const block = new Uint8Array(RATE)
  block[0] = 0xff
  block.set(hexToBytes(factory), 1)
  block.set(hexToBytes(bytecodeHash), 53)
  block[85] = 0x01 // keccak padding start (message is 85 bytes)
  block[RATE - 1] |= 0x80 // keccak padding end
  return toWords(block)
}

/**
 * Target and mask over the 20 address bytes, laid out as hash words 3..7
 * (address byte b is hash byte 12 + b). Letter case is ignored here; the CPU
 * checks it when confirming a match.
 */
export const addressPattern = (prefix = '', suffix = '') => {
  const target = new Uint8Array(32)
  const mask = new Uint8Array(32)
  const setNibble = (index: number, value: number) => {
    const byte = 12 + (index >> 1)
    const high = (index & 1) === 0
    target[byte] |= high ? value << 4 : value
    mask[byte] |= high ? 0xf0 : 0x0f
  }
  const prefixHex = prefix.replace(/^0x/, '')
  for (let i = 0; i < prefixHex.length; i++) setNibble(i, parseInt(prefixHex[i], 16))
  for (let i = 0; i < suffix.length; i++) setNibble(40 - suffix.length + i, parseInt(suffix[i], 16))
  return { target: toWords(target).slice(3), mask: toWords(mask).slice(3) }
}

export const buildSearchConfig = ({
  initializerHash,
  bytecodeHash,
  factory,
  prefix,
  suffix,
}: {
  initializerHash: string
  bytecodeHash: string
  factory: string
  prefix?: string
  suffix?: string
}) => {
  const config = new Uint32Array(CONFIG.length)
  config.set(toWords(hexToBytes(initializerHash)), CONFIG.initializerHash)
  config.set(create2Template(factory, bytecodeHash), CONFIG.create2Template)
  const { target, mask } = addressPattern(prefix, suffix)
  config.set(target, CONFIG.target)
  config.set(mask, CONFIG.mask)
  return config
}

/** Sets the first nonce and the number of nonces for one dispatch */
export const setDispatch = (config: Uint32Array, firstNonce: number, count: number) => {
  config[CONFIG.nonceLow] = firstNonce >>> 0
  config[CONFIG.nonceHigh] = Math.floor(firstNonce / 2 ** 32)
  config[CONFIG.count] = count
}
