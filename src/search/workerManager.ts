import { type Account, toSafeConfig } from '@/account/account'
import { randomStartNonce } from './startNonce'
import {
  type Engine,
  type SearchProgress,
  type SearchResult,
  type SearchSnapshot,
  type WorkerMessage,
  WorkerMessageType,
  type WorkerResponse,
  WorkerResponseType,
} from './types'

// Nonces per batch: about 0.2 s of work at ~2M/s per CPU core (WebAssembly), and a
// few GPU dispatches
const RANGE_SIZE: Record<Engine, number> = { cpu: 400_000, gpu: 2 ** 25 }

const createWorker = (engine: Engine) =>
  engine === 'gpu'
    ? new Worker(new URL('./gpu/gpuSearch.worker.ts', import.meta.url), { type: 'module' })
    : new Worker(new URL('./cpu/generateAddress.worker.ts', import.meta.url), { type: 'module' })
const BATCHES_FOR_SPEED = 5

type Callbacks = {
  onSuccess: (result: SearchResult) => void
  onProgress: (progress: SearchProgress) => void
  onError: (message: string) => void
  /** It stopped running, whatever the reason: paused, found or failed */
  onStop?: () => void
}

/** Everything that changes which address a nonce produces or which one matches */
const settingsKey = (account: Account) => {
  const { prefix, suffix, isCaseSensitive } = account
  const config = toSafeConfig(account)
  return JSON.stringify([
    { ...config, owners: config.owners.map((owner) => owner.toLowerCase()) },
    isCaseSensitive ? prefix : prefix?.toLowerCase(),
    isCaseSensitive ? suffix : suffix?.toLowerCase(),
    isCaseSensitive,
  ])
}

/** Runs one search across workers, handing out nonces and reporting how it goes */
export class WorkerManager {
  private workers: Worker[] = []
  private callbacks?: Callbacks
  private key?: string
  // New settings start at a random nonce. Nonces below nextNonce were handed out
  // already; searching again with the same settings continues from there, so it
  // finds a new address.
  private nextNonce = 0
  private checked = 0
  private batchTimes: number[][] = []
  // When each worker last finished a batch, so speed counts the wall-clock time between
  // batches, including handing out the next one, not just the time spent hashing
  private lastBatchAt: (number | undefined)[] = []
  private rangeSize = RANGE_SIZE.cpu
  // Search time with the current settings, across pauses
  private elapsedBefore = 0
  private runStartedAt?: number

  public start({
    accountConfig,
    activeWorkers,
    engine,
    ...callbacks
  }: Callbacks & { accountConfig: Account; activeWorkers: number; engine: Engine }) {
    this.stop()
    this.callbacks = callbacks

    const key = settingsKey(accountConfig)
    if (key !== this.key) {
      this.key = key
      this.nextNonce = randomStartNonce()
      this.checked = 0
      this.elapsedBefore = 0
    }

    // One GPU worker drives the whole GPU
    const workerCount = engine === 'gpu' ? 1 : activeWorkers
    this.rangeSize = RANGE_SIZE[engine]
    this.runStartedAt = performance.now()
    this.batchTimes = Array.from({ length: workerCount }, () => [])
    this.lastBatchAt = Array.from({ length: workerCount }, () => undefined)
    this.workers = Array.from({ length: workerCount }, (_, id) => {
      const worker = createWorker(engine)
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => this.handleMessage(worker, e.data)
      worker.onerror = (e) => {
        e.preventDefault()
        this.fail(e.message || 'A generator worker crashed')
      }
      this.post(worker, { type: WorkerMessageType.Init, data: { id, accountConfig } })
      this.assignNextBatch(worker)
      return worker
    })
  }

  public stop() {
    const wasRunning = this.workers.length > 0
    this.workers.forEach((worker) => worker.terminate())
    this.workers = []
    if (wasRunning) {
      this.callbacks?.onStop?.()
      this.elapsedBefore = this.elapsedMs()
      this.runStartedAt = undefined
      // Nothing is running any more, so every speed drops to zero
      this.batchTimes = this.batchTimes.map(() => [])
      this.reportProgress()
    }
  }

  /** Where the search stands, to pick it up again after a reload (see restore) */
  public snapshot(): SearchSnapshot | undefined {
    if (!this.key) return undefined
    return {
      key: this.key,
      nextNonce: this.nextNonce,
      checked: this.checked,
      elapsedMs: this.elapsedMs(),
    }
  }

  /**
   * Picks up a saved search. Starting with the same settings then continues from its
   * next nonce; batches that were running when it was saved are skipped, not redone
   */
  public restore({ key, nextNonce, checked, elapsedMs }: SearchSnapshot) {
    this.key = key
    this.nextNonce = nextNonce
    this.checked = checked
    this.elapsedBefore = elapsedMs
  }

  /** Forget progress, e.g. after the settings changed */
  public reset() {
    this.key = undefined
    this.nextNonce = 0
    this.checked = 0
    this.elapsedBefore = 0
  }

  /** Total search time with the current settings, including the running search */
  public elapsedMs() {
    const running = this.runStartedAt === undefined ? 0 : performance.now() - this.runStartedAt
    return this.elapsedBefore + running
  }

  private post(worker: Worker, message: WorkerMessage) {
    worker.postMessage(message)
  }

  private assignNextBatch(worker: Worker) {
    const firstNonce = this.nextNonce
    const lastNonce = firstNonce + this.rangeSize
    this.nextNonce = lastNonce
    this.post(worker, { type: WorkerMessageType.Start, data: { firstNonce, lastNonce } })
  }

  private fail(message: string) {
    this.stop()
    this.callbacks?.onError(message)
  }

  private workerSpeeds() {
    const speeds: SearchProgress['workerSpeeds'] = {}
    this.batchTimes.forEach((times, id) => {
      const seconds = times.reduce((sum, time) => sum + time, 0) / 1000
      speeds[id] = seconds > 0 ? Math.floor((times.length * this.rangeSize) / seconds) : 0
    })
    return speeds
  }

  private reportProgress() {
    this.callbacks?.onProgress({
      checked: this.checked,
      elapsedMs: this.elapsedMs(),
      workerSpeeds: this.workerSpeeds(),
    })
  }

  private handleMessage(worker: Worker, response: WorkerResponse) {
    // Ignore messages that were already queued when the search stopped
    if (!this.workers.includes(worker)) return

    switch (response.type) {
      case WorkerResponseType.Success: {
        const { nonce, firstNonce } = response.data
        this.checked += nonce - firstNonce + 1
        this.stop()
        this.callbacks?.onSuccess(response.data)
        break
      }

      case WorkerResponseType.RequestMore: {
        const { id, processingTime } = response.data
        this.checked += this.rangeSize
        const now = performance.now()
        const previous = this.lastBatchAt[id]
        this.lastBatchAt[id] = now
        const times = this.batchTimes[id]
        // The first batch has no previous one; its own time leaves out worker start-up
        times.push(previous === undefined ? processingTime : now - previous)
        if (times.length > BATCHES_FOR_SPEED) times.shift()
        this.reportProgress()
        this.assignNextBatch(worker)
        break
      }

      case WorkerResponseType.Error: {
        this.fail(response.data.message)
        break
      }
    }
  }
}
