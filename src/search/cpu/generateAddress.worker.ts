import { toSafeConfig } from '@/account/account'
import {
  createPatternMatcher,
  createSafeAddressHasher,
  toChecksumAddress,
} from '@/search/safeSearch'
import { createWasmSearch } from './wasmSearch'
import wasmUrl from './search.wasm?url'
import {
  type WorkerMessage,
  WorkerMessageType,
  type WorkerResponse,
  WorkerResponseType,
} from '@/search/types'

/**
 * Finds the first nonce in [first, first + count) whose address matches, or undefined.
 * The WebAssembly loop compares hex digits; `matches` then checks letter case.
 */
type RangeSearch = (
  first: number,
  count: number,
) => { nonce: number; address: Uint8Array } | undefined

let id = -1
let ready: Promise<RangeSearch> | undefined

const respond = (response: WorkerResponse) => self.postMessage(response)

// Compiled once per worker, on its first search
let wasmModule: Promise<WebAssembly.Module> | undefined
const loadWasm = () =>
  (wasmModule ??= WebAssembly.compileStreaming(fetch(wasmUrl)).catch(async () =>
    // Streaming needs the server to send application/wasm; compiling the bytes doesn't
    WebAssembly.compile(await (await fetch(wasmUrl)).arrayBuffer()),
  ))

const createRangeSearch = async (
  accountConfig: Parameters<typeof toSafeConfig>[0],
): Promise<RangeSearch> => {
  const config = toSafeConfig(accountConfig)
  const matches = createPatternMatcher(accountConfig)

  try {
    const wasm = await createWasmSearch(await loadWasm(), config, accountConfig)
    return (first, count) => {
      let offset = 0
      while (offset < count) {
        const found = wasm.search(first + offset, count - offset)
        if (found < 0) return undefined
        const address = wasm.address()
        if (matches(address)) return { nonce: first + offset + found, address }
        // Digits matched but the checksum letter case did not: keep going
        offset += found + 1
      }
      return undefined
    }
  } catch {
    // No WebAssembly here: the slower JavaScript loop does the same work
    const hashAddress = createSafeAddressHasher(config)
    return (first, count) => {
      for (let nonce = first; nonce < first + count; nonce++) {
        const address = hashAddress(nonce)
        if (matches(address)) return { nonce, address }
      }
      return undefined
    }
  }
}

self.onmessage = async (e: MessageEvent<WorkerMessage>) => {
  const message = e.data

  if (message.type === WorkerMessageType.Init) {
    id = message.data.id
    ready = createRangeSearch(message.data.accountConfig)
    return
  }

  const { firstNonce, lastNonce } = message.data
  try {
    if (!ready) throw new Error('Generate settings are missing')
    const searchRange = await ready
    const startTime = performance.now()
    const found = searchRange(firstNonce, lastNonce - firstNonce)
    if (found) {
      respond({
        type: WorkerResponseType.Success,
        data: {
          id,
          address: toChecksumAddress(found.address),
          nonce: found.nonce,
          firstNonce,
          lastNonce,
        },
      })
      return
    }
    respond({
      type: WorkerResponseType.RequestMore,
      data: { id, lastNonce, processingTime: performance.now() - startTime },
    })
  } catch (error) {
    respond({
      type: WorkerResponseType.Error,
      data: { id, message: error instanceof Error ? error.message : String(error) },
    })
  }
}
