import { buildSearchConfig, setDispatch } from './config'
import { MAX_MATCHES, WORKGROUP_SIZE, createSearchShader } from './shader'
import { getSafeCreate2Hashes } from '@/safe/address'
import {
  createPatternMatcher,
  createSafeAddressHasher,
  toChecksumAddress,
} from '@/search/safeSearch'
import { toSafeConfig } from '@/account/account'
import {
  type WorkerMessage,
  type WorkerMessageInit,
  WorkerMessageType,
  type WorkerResponse,
  WorkerResponseType,
} from '@/search/types'

// Searches on the GPU with WebGPU. Every match the GPU reports is recomputed
// on the CPU, so a GPU fault can cost time but never produce a wrong address.

const RESULT_BYTES = 4 + MAX_MATCHES * 2 * 4

type Search = {
  device: GPUDevice
  pipeline: GPUComputePipeline
  bindGroup: GPUBindGroup
  config: Uint32Array
  configBuffer: GPUBuffer
  resultBuffer: GPUBuffer
  readBuffer: GPUBuffer
  maxPerDispatch: number
  hashAddress: (nonce: number) => Uint8Array
  matches: (address: Uint8Array) => boolean
  matchesIgnoringCase: (address: Uint8Array) => boolean
}

let id = -1
let ready: Promise<Search> | undefined

const respond = (response: WorkerResponse) => self.postMessage(response)
const fail = (error: unknown) =>
  respond({
    type: WorkerResponseType.Error,
    data: { id, message: error instanceof Error ? error.message : String(error) },
  })

const init = async ({ accountConfig }: WorkerMessageInit['data']): Promise<Search> => {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw new Error('WebGPU is not available')
  const device = await adapter.requestDevice()
  device.lost.then((info) => {
    if (info.reason !== 'destroyed') fail(`GPU device lost: ${info.message}`)
  })

  const safeConfig = toSafeConfig(accountConfig)
  const { factory, initializerHash, bytecodeHash } = getSafeCreate2Hashes(safeConfig)
  const config = buildSearchConfig({
    initializerHash,
    bytecodeHash,
    factory,
    prefix: accountConfig.prefix,
    suffix: accountConfig.suffix,
  })

  const module = device.createShaderModule({ code: createSearchShader() })
  const info = await module.getCompilationInfo()
  const errors = info.messages.filter((message) => message.type === 'error')
  if (errors.length > 0) throw new Error(`Shader: ${errors.map((e) => e.message).join('; ')}`)

  const pipeline = await device.createComputePipelineAsync({
    layout: 'auto',
    compute: { module, entryPoint: 'main' },
  })
  const configBuffer = device.createBuffer({
    size: config.byteLength,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
  })
  const resultBuffer = device.createBuffer({
    size: RESULT_BYTES,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
  })
  const readBuffer = device.createBuffer({
    size: RESULT_BYTES,
    usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
  })
  const bindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: configBuffer } },
      { binding: 1, resource: { buffer: resultBuffer } },
    ],
  })

  return {
    device,
    pipeline,
    bindGroup,
    config,
    configBuffer,
    resultBuffer,
    readBuffer,
    maxPerDispatch: device.limits.maxComputeWorkgroupsPerDimension * WORKGROUP_SIZE,
    hashAddress: createSafeAddressHasher(safeConfig),
    matches: createPatternMatcher(accountConfig),
    matchesIgnoringCase: createPatternMatcher({ ...accountConfig, isCaseSensitive: false }),
  }
}

/** Runs one dispatch and returns the candidate nonces the GPU reported */
const dispatch = async (search: Search, firstNonce: number, count: number) => {
  const { device, config } = search
  setDispatch(config, firstNonce, count)
  device.queue.writeBuffer(search.configBuffer, 0, config)
  device.queue.writeBuffer(search.resultBuffer, 0, new Uint32Array(1))

  const encoder = device.createCommandEncoder()
  const pass = encoder.beginComputePass()
  pass.setPipeline(search.pipeline)
  pass.setBindGroup(0, search.bindGroup)
  pass.dispatchWorkgroups(Math.ceil(count / WORKGROUP_SIZE))
  pass.end()
  encoder.copyBufferToBuffer(search.resultBuffer, 0, search.readBuffer, 0, RESULT_BYTES)
  device.queue.submit([encoder.finish()])

  await search.readBuffer.mapAsync(GPUMapMode.READ)
  const data = new Uint32Array(search.readBuffer.getMappedRange().slice(0))
  search.readBuffer.unmap()

  const found = Math.min(data[0], MAX_MATCHES)
  const nonces: number[] = []
  for (let i = 0; i < found; i++) nonces.push(data[2 + i * 2] * 2 ** 32 + data[1 + i * 2])
  return nonces.sort((a, b) => a - b)
}

const searchRange = async (search: Search, firstNonce: number, lastNonce: number) => {
  const startTime = performance.now()
  for (let start = firstNonce; start < lastNonce; start += search.maxPerDispatch) {
    const count = Math.min(search.maxPerDispatch, lastNonce - start)
    for (const nonce of await dispatch(search, start, count)) {
      // Confirm on the CPU before trusting the GPU
      const address = search.hashAddress(nonce)
      if (search.matches(address)) {
        respond({
          type: WorkerResponseType.Success,
          data: { id, address: toChecksumAddress(address), nonce, firstNonce, lastNonce },
        })
        return
      }
      if (!search.matchesIgnoringCase(address)) {
        throw new Error(`GPU reported nonce ${nonce}, but it does not match on the CPU`)
      }
      // Digits matched but the checksum letter case did not: keep searching
    }
  }
  respond({
    type: WorkerResponseType.RequestMore,
    data: { id, lastNonce, processingTime: performance.now() - startTime },
  })
}

self.onmessage = (e: MessageEvent<WorkerMessage>) => {
  const message = e.data
  if (message.type === WorkerMessageType.Init) {
    id = message.data.id
    ready = init(message.data)
    ready.catch(fail)
    return
  }
  const { firstNonce, lastNonce } = message.data
  ready?.then((search) => searchRange(search, firstNonce, lastNonce)).catch(fail)
}
