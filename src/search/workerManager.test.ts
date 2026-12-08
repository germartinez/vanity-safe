import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account } from '@/account/account'
import {
  type WorkerMessage,
  WorkerMessageType,
  type WorkerResponse,
  WorkerResponseType,
} from './types'
import { WorkerManager } from './workerManager'

/** Stands in for a real worker: records what it's told, and answers when a test says so */
class FakeWorker {
  static all: FakeWorker[] = []
  onmessage?: (event: { data: WorkerResponse }) => void
  onerror?: (event: { message: string; preventDefault: () => void }) => void
  messages: WorkerMessage[] = []
  isTerminated = false
  constructor() {
    FakeWorker.all.push(this)
  }
  postMessage(message: WorkerMessage) {
    this.messages.push(message)
  }
  terminate() {
    this.isTerminated = true
  }
  get ranges() {
    return this.messages.flatMap((m) => (m.type === WorkerMessageType.Start ? [m.data] : []))
  }
  finishBatch(id = 0) {
    const { lastNonce } = this.ranges.at(-1)!
    const data = { id, lastNonce, processingTime: 100 }
    this.onmessage?.({ data: { type: WorkerResponseType.RequestMore, data } })
  }
  find(offset: number) {
    const range = this.ranges.at(-1)!
    const data = { id: 0, address: '0xabc', nonce: range.firstNonce + offset, ...range }
    this.onmessage?.({ data: { type: WorkerResponseType.Success, data } })
  }
}

const account: Account = {
  prefix: '0xabc',
  suffix: '',
  isCaseSensitive: false,
  owners: [{ address: '0x1111111111111111111111111111111111111111' }],
  threshold: 1,
}
const callbacks = () => ({
  onSuccess: vi.fn(),
  onProgress: vi.fn(),
  onError: vi.fn(),
  onStop: vi.fn(),
})
const cpu = (accountConfig = account, activeWorkers = 1) =>
  ({ accountConfig, activeWorkers, engine: 'cpu' }) as const

describe('WorkerManager', () => {
  beforeEach(() => {
    FakeWorker.all = []
    vi.stubGlobal('Worker', FakeWorker)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('gives every worker its own nonces, with no gaps', () => {
    const manager = new WorkerManager()
    manager.start({ ...cpu(account, 3), ...callbacks() })
    FakeWorker.all[1].finishBatch(1)
    const ranges = FakeWorker.all
      .flatMap((worker) => worker.ranges)
      .sort((a, b) => a.firstNonce - b.firstNonce)
    expect(ranges).toHaveLength(4)
    ranges.slice(1).forEach((range, i) => expect(range.firstNonce).toBe(ranges[i].lastNonce))
  })

  it('uses a single worker for the GPU', () => {
    new WorkerManager().start({ ...cpu(account, 8), engine: 'gpu', ...callbacks() })
    expect(FakeWorker.all).toHaveLength(1)
  })

  it('stops everything and reports a find, counting up to it', () => {
    const on = callbacks()
    new WorkerManager().start({ ...cpu(account, 2), ...on })
    FakeWorker.all[0].find(9)
    expect(on.onSuccess).toHaveBeenCalledOnce()
    expect(on.onStop).toHaveBeenCalledOnce()
    expect(on.onProgress.mock.lastCall?.[0].checked).toBe(10)
    expect(FakeWorker.all.every((worker) => worker.isTerminated)).toBe(true)
  })

  it('ignores answers that arrive after it stopped', () => {
    const on = callbacks()
    const manager = new WorkerManager()
    manager.start({ ...cpu(), ...on })
    manager.stop()
    FakeWorker.all[0].find(0)
    expect(on.onSuccess).not.toHaveBeenCalled()
    expect(on.onStop).toHaveBeenCalledOnce()
  })

  it('stops and reports a crashed worker', () => {
    const on = callbacks()
    new WorkerManager().start({ ...cpu(), ...on })
    FakeWorker.all[0].onerror?.({ message: 'out of memory', preventDefault: () => {} })
    expect(on.onError).toHaveBeenCalledWith('out of memory')
    expect(on.onStop).toHaveBeenCalledOnce()
  })

  it('resumes where it paused, and starts over when the settings change', () => {
    const on = callbacks()
    const manager = new WorkerManager()
    manager.start({ ...cpu(), ...on })
    FakeWorker.all[0].finishBatch()
    manager.stop()
    const next = FakeWorker.all[0].ranges.at(-1)!.lastNonce
    const { checked } = manager.snapshot()!

    manager.start({ ...cpu(), ...on })
    expect(FakeWorker.all[1].ranges[0].firstNonce).toBe(next)
    expect(manager.snapshot()!.checked).toBe(checked)

    manager.start({ ...cpu({ ...account, threshold: 2 }), ...on })
    expect(FakeWorker.all[2].ranges[0].firstNonce).not.toBe(next)
    expect(manager.snapshot()!.checked).toBe(0)
  })

  it('carries on from a snapshot, as after a reload', () => {
    const before = new WorkerManager()
    before.start({ ...cpu(), ...callbacks() })
    FakeWorker.all[0].finishBatch()
    before.stop()
    const snapshot = before.snapshot()!

    const after = new WorkerManager()
    after.restore(snapshot)
    after.start({ ...cpu(), ...callbacks() })
    expect(FakeWorker.all[1].ranges[0].firstNonce).toBe(snapshot.nextNonce)
    expect(after.snapshot()!.checked).toBe(snapshot.checked)
  })

  it('forgets its progress on reset', () => {
    const manager = new WorkerManager()
    manager.start({ ...cpu(), ...callbacks() })
    manager.stop()
    manager.reset()
    expect(manager.snapshot()).toBeUndefined()
    expect(manager.elapsedMs()).toBe(0)
  })
})
