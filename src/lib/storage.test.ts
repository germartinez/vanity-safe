import { afterEach, describe, expect, it, vi } from 'vitest'
import { readStored, safeStorage, writeStored } from './storage'

const working = () => {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}
const refuse = () => {
  throw new Error('blocked')
}
const blocked = { getItem: refuse, setItem: refuse, removeItem: refuse }

afterEach(() => {
  safeStorage.removeItem('key')
  vi.unstubAllGlobals()
})

describe('storage', () => {
  it('saves and reads back a value', () => {
    vi.stubGlobal('localStorage', working())
    writeStored('key', { a: [1] })
    expect(readStored('key')).toEqual({ a: [1] })
    expect(localStorage.getItem('key')).toBe('{"a":[1]}')
  })

  it('has nothing for missing or damaged values', () => {
    vi.stubGlobal('localStorage', working())
    expect(readStored('key')).toBeUndefined()
    localStorage.setItem('key', '{"a":')
    expect(readStored('key')).toBeUndefined()
  })

  it('remembers values for the visit when storage is blocked', () => {
    vi.stubGlobal('localStorage', blocked)
    writeStored('key', 1)
    expect(readStored('key')).toBe(1)
    safeStorage.removeItem('key')
    expect(readStored('key')).toBeUndefined()
  })

  it('prefers the newer value when only saving fails, e.g. storage is full', () => {
    const storage = working()
    vi.stubGlobal('localStorage', storage)
    writeStored('key', 'old')
    vi.stubGlobal('localStorage', { ...storage, setItem: refuse })
    writeStored('key', 'new')
    expect(readStored('key')).toBe('new')
  })
})
