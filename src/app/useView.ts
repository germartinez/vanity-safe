import { useSyncExternalStore } from 'react'

/** The page's sections, picked from the left menu */
export type View = 'generate' | 'ideas' | 'speed-test'

export const VIEWS: { id: View; label: string }[] = [
  { id: 'generate', label: 'Generate' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'speed-test', label: 'Speed test' },
]

// Each view has its own path under the site's base: / for Generate, /ideas, /speed-test.
// The base is / in development and /vanity-safe/ on GitHub Pages
const BASE = import.meta.env.BASE_URL

/** The address of a view, keeping the query (share links) as it is */
export const viewPath = (view: View) => `${BASE}${view === 'generate' ? '' : view}`

const EVENT = 'viewchange'

const readView = (): View => {
  const path = window.location.pathname.slice(BASE.length).replace(/\/$/, '')
  return VIEWS.find(({ id }) => id === path)?.id ?? 'generate'
}

/** Opens a view, adding it to the browser's history */
export const navigate = (view: View) => {
  if (view === readView()) return
  window.history.pushState(null, '', viewPath(view) + window.location.search)
  window.dispatchEvent(new Event(EVENT))
}

// Older links used the hash (#ideas): move them to their path
const legacy = VIEWS.find(({ id }) => `#${id}` === window.location.hash)
if (legacy) window.history.replaceState(null, '', viewPath(legacy.id) + window.location.search)

const subscribe = (onChange: () => void) => {
  window.addEventListener('popstate', onChange)
  window.addEventListener(EVENT, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(EVENT, onChange)
  }
}

export const useView = () => useSyncExternalStore(subscribe, readView)
