import { readStored, writeStored } from '@/lib/storage'
import type { Engine } from '@/search/types'

// The speed test's last results, kept for the next visit

const STORAGE_KEY = 'vanity-safe:speed-test'

/** Addresses per second, or why there's no number */
export type SpeedResult = number | 'unavailable'
export type SpeedResults = Partial<Record<Engine, SpeedResult>>

export const readSpeedResults = () => (readStored(STORAGE_KEY) ?? {}) as SpeedResults

export const saveSpeedResults = (results: SpeedResults) => writeStored(STORAGE_KEY, results)
