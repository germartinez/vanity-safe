import type { Account } from '@/account/account'

export const WorkerMessageType = {
  Init: 'init',
  Start: 'start',
} as const

export const WorkerResponseType = {
  Success: 'success',
  RequestMore: 'requestMore',
  Error: 'error',
} as const

export type WorkerMessageInit = {
  type: typeof WorkerMessageType.Init
  data: {
    id: number
    accountConfig: Account
  }
}

export type WorkerMessageStart = {
  type: typeof WorkerMessageType.Start
  data: {
    firstNonce: number
    lastNonce: number
  }
}

export type WorkerMessage = WorkerMessageInit | WorkerMessageStart

export type WorkerResponseSuccess = {
  type: typeof WorkerResponseType.Success
  data: {
    id: number
    address: string
    nonce: number
    firstNonce: number
    lastNonce: number
  }
}

export type WorkerResponseRequestMore = {
  type: typeof WorkerResponseType.RequestMore
  data: {
    id: number
    lastNonce: number
    processingTime: number
  }
}

export type WorkerResponseError = {
  type: typeof WorkerResponseType.Error
  data: {
    id: number
    message: string
  }
}

export type WorkerResponse = WorkerResponseSuccess | WorkerResponseRequestMore | WorkerResponseError

export type SearchResult = WorkerResponseSuccess['data']

export type SearchProgress = {
  /** Addresses checked with the current settings. Never decreases. */
  checked: number
  /** Search time with the current settings, across pauses */
  elapsedMs: number
  workerSpeeds: { [key: number]: number }
}

export type Engine = 'cpu' | 'gpu'

/** Where a search stands, to pick it up again later */
export type SearchSnapshot = { key: string; nextNonce: number; checked: number; elapsedMs: number }
