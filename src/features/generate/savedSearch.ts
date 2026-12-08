import { readStored, writeStored } from '@/lib/storage'
import type { Engine, SearchSnapshot } from '@/search/types'
import type { SettingsForm } from '@/account/form'

// The Generate search, kept in this browser: its settings and how far it got. A reload
// brings both back, paused; Resume carries on.

export type SavedSearch = {
  account: SettingsForm
  engine: Engine
  activeWorkers: number
  progress?: SearchSnapshot
}

const KEY = 'vanity-safe:search'

export const readSavedSearch = (): SavedSearch | undefined => {
  const saved = readStored(KEY) as SavedSearch | undefined
  if (!saved || typeof saved !== 'object' || !saved.account) return undefined
  const { progress } = saved
  const isProgressUsable =
    !progress ||
    (typeof progress.key === 'string' &&
      Number.isFinite(progress.nextNonce) &&
      Number.isFinite(progress.checked) &&
      Number.isFinite(progress.elapsedMs))
  return isProgressUsable ? saved : { ...saved, progress: undefined }
}

// If it can't be saved, the search just won't carry over a reload
export const saveSearch = (search: SavedSearch) => writeStored(KEY, search)
