import { type SafeConfig, getSafeCreate2Hashes } from '@/safe/address'

// JS side of the WebAssembly search loop (assembly/search.ts): lays the inputs out
// in its memory and reads matches back.

type SearchExports = {
  memory: WebAssembly.Memory
  inputPtr: () => number
  addressPtr: () => number
  prepare: () => void
  hashNonce: (nonce: bigint) => void
  search: (first: number, count: number) => number
}

const hexToBytes = (hex: string) => {
  const clean = hex.replace(/^0x/, '')
  return Uint8Array.from({ length: clean.length / 2 }, (_, i) =>
    parseInt(clean.slice(i * 2, i * 2 + 2), 16),
  )
}

const toDigits = (hex: string) => Uint8Array.from(hex, (char) => parseInt(char, 16))

export type WasmSearch = {
  /** Offset of the first nonce from `first` whose hex digits match, or -1 */
  search: (first: number, count: number) => number
  /** The 20 bytes of the address found by the last search or hash */
  address: () => Uint8Array
  /** The address for one nonce, for checking against the JS reference */
  hash: (nonce: number) => Uint8Array
}

export const createWasmSearch = async (
  wasm: BufferSource | WebAssembly.Module,
  config: SafeConfig,
  { prefix = '', suffix = '' }: { prefix?: string; suffix?: string },
): Promise<WasmSearch> => {
  const instance =
    wasm instanceof WebAssembly.Module
      ? await WebAssembly.instantiate(wasm)
      : (await WebAssembly.instantiate(wasm)).instance
  const exports = instance.exports as unknown as SearchExports

  const { factory, initializerHash, bytecodeHash } = getSafeCreate2Hashes(config)
  const prefixDigits = toDigits(prefix.replace(/^0x/, ''))
  const suffixDigits = toDigits(suffix)

  const input = new Uint8Array(exports.memory.buffer, exports.inputPtr(), 166)
  input.fill(0)
  input.set(hexToBytes(initializerHash), 0)
  input.set(hexToBytes(factory), 32)
  input.set(hexToBytes(bytecodeHash), 52)
  input[84] = prefixDigits.length
  input[85] = suffixDigits.length
  input.set(prefixDigits, 86)
  input.set(suffixDigits, 126)
  exports.prepare()

  const address = () => new Uint8Array(exports.memory.buffer, exports.addressPtr(), 20).slice()
  return {
    search: (first, count) => exports.search(first, count),
    address,
    hash: (nonce) => {
      exports.hashNonce(BigInt(nonce))
      return address()
    },
  }
}
