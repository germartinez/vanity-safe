// What the app keeps in this browser. Storage can be missing, full or blocked (private
// mode, site settings); what couldn't be saved is then remembered until the page closes

const unsaved = new Map<string, string>()

/** Like localStorage, but never throws */
export const safeStorage = {
  getItem: (key: string): string | null => {
    const remembered = unsaved.get(key)
    if (remembered !== undefined) return remembered
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value)
      unsaved.delete(key)
    } catch {
      unsaved.set(key, value)
    }
  },
  removeItem: (key: string) => {
    unsaved.delete(key)
    try {
      localStorage.removeItem(key)
    } catch {
      // Nothing there to remove
    }
  },
}

/** A saved value, still to be checked; undefined when there's none or it's damaged */
export const readStored = (key: string): unknown => {
  try {
    return JSON.parse(safeStorage.getItem(key) ?? 'null') ?? undefined
  } catch {
    return undefined
  }
}

export const writeStored = (key: string, value: unknown) =>
  safeStorage.setItem(key, JSON.stringify(value))
