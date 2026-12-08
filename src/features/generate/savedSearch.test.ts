import { describe, expect, it } from 'vitest'
import { blankAccount } from '@/account/form'
import { writeStored } from '@/lib/storage'
import { readSavedSearch, saveSearch } from './savedSearch'

const search = {
  account: blankAccount(),
  engine: 'gpu' as const,
  activeWorkers: 4,
  progress: { key: 'k', nextNonce: 5, checked: 3, elapsedMs: 100 },
}

describe('savedSearch', () => {
  it('brings back a search with its progress', () => {
    saveSearch(search)
    expect(readSavedSearch()).toEqual(search)
  })

  it('keeps the settings when only the progress is damaged', () => {
    writeStored('vanity-safe:search', { ...search, progress: { key: 'k', nextNonce: null } })
    expect(readSavedSearch()).toEqual({ ...search, progress: undefined })
  })

  it('has nothing to bring back from anything else', () => {
    writeStored('vanity-safe:search', 'nonsense')
    expect(readSavedSearch()).toBeUndefined()
  })
})
