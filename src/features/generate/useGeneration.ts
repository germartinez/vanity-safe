import { useEffect, useRef, useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { toSafeConfig } from '@/account/account'
import type { SettingsForm } from '@/account/form'
import { readShareLink } from '@/account/share'
import type { Engine, SearchProgress } from '@/search/types'
import { WorkerManager } from '@/search/workerManager'
import { useActivityStore } from '@/stores/activityStore'
import { useFindingsStore } from '@/stores/findingsStore'
import { readSavedSearch, saveSearch } from './savedSearch'

const EMPTY_PROGRESS: SearchProgress = { checked: 0, elapsedMs: 0, workerSpeeds: {} }

// One for the whole visit, so its progress outlives the card
const workerManager = new WorkerManager()

export const processors = Math.max(navigator.hardwareConcurrency || 4, 1)
const hasWebGpu = 'gpu' in navigator

// A search saved before the last reload, read once when the page opens. It comes back
// paused, with its count, time and next nonce; Resume carries on from there
// An invite link brings other settings, so the saved search doesn't apply
const saved = readShareLink()?.kind === 'invite' ? undefined : readSavedSearch()
if (saved?.progress) workerManager.restore(saved.progress)
const restoredProgress: SearchProgress | undefined = saved?.progress && {
  checked: saved.progress.checked,
  elapsedMs: saved.progress.elapsedMs,
  workerSpeeds: {},
}

const SAVE_EVERY_MS = 1000

/**
 * Generating an account with the form's settings: starting, pausing and resetting it,
 * the engine it runs on, and how it's going. Saves itself as it goes, so a reload brings
 * it back, and adds what it finds to the list.
 */
export const useGeneration = ({
  isActive,
  isInvited,
  onFound,
  onAction,
}: {
  /** Its page is open; leaving it pauses a running search */
  isActive: boolean
  /** For another device that invited this one: a find's row offers the link back */
  isInvited: boolean
  onFound: () => void
  /** Start, resume or generate again, once the settings check out */
  onAction: () => void
}) => {
  const isSearching = useActivityStore((state) => state.isSearching)
  const startSearch = useActivityStore((state) => state.startSearch)
  const pauseSearch = useActivityStore((state) => state.pauseSearch)
  const addFinding = useFindingsStore((state) => state.add)
  const clearLatestFinding = useFindingsStore((state) => state.clearLatest)
  const formData = useFormContext<SettingsForm>()

  // Leave one core for the page itself, unless a saved search said otherwise
  const [activeWorkers, setActiveWorkers] = useState(
    Math.min(saved?.activeWorkers ?? processors - 1, processors) || 1,
  )
  const [progress, setProgress] = useState<SearchProgress>(restoredProgress ?? EMPTY_PROGRESS)
  const [elapsedMs, setElapsedMs] = useState(restoredProgress?.elapsedMs ?? 0)
  // Found one: the next start begins afresh
  const [isDone, setIsDone] = useState(false)
  const [error, setError] = useState<string>()
  // GPU from the start whenever the browser has WebGPU, so the switch never flips on load;
  // it falls back to CPU only if no GPU adapter turns up
  const [engine, setEngine] = useState<Engine>(hasWebGpu && saved?.engine !== 'cpu' ? 'gpu' : 'cpu')

  // Kept in this browser, so a reload brings the search back (see the effect below)
  const settingsRef = useRef({ engine, activeWorkers })
  useEffect(() => {
    settingsRef.current = { engine, activeWorkers }
  })
  const lastSavedAt = useRef(0)
  const persist = ({ keepProgress = true } = {}) => {
    lastSavedAt.current = performance.now()
    saveSearch({
      account: formData.getValues(),
      ...settingsRef.current,
      progress: keepProgress ? workerManager.snapshot() : undefined,
    })
  }
  // The latest handlers, for callbacks and effects that outlive a render
  const persistRef = useRef(persist)
  const [gpuStatus, setGpuStatus] = useState<'checking' | 'available' | 'unavailable'>(
    hasWebGpu ? 'checking' : 'unavailable',
  )

  // Prefer the GPU when this browser can use WebGPU
  useEffect(() => {
    let cancelled = false
    const adapter = navigator.gpu?.requestAdapter() ?? Promise.resolve(null)
    adapter
      .catch(() => null)
      .then((available) => {
        if (cancelled) return
        setGpuStatus(available ? 'available' : 'unavailable')
        if (!available) setEngine('cpu')
      })
    return () => {
      cancelled = true
    }
  }, [])

  // A result or progress only applies to the settings it was found with
  useEffect(() => {
    const { unsubscribe } = formData.watch(() => {
      workerManager.reset()
      setIsDone(false)
      setError(undefined)
      setProgress(EMPTY_PROGRESS)
      setElapsedMs(0)
      persistRef.current({ keepProgress: false })
    })
    return unsubscribe
  }, [formData])

  const start = async () => {
    const isValid = await formData.trigger(undefined, { shouldFocus: true })
    if (!isValid) return
    onAction()
    // The previous find stops being "just found" once another search starts
    clearLatestFinding()
    // Generate again starts fresh: new random nonce, progress from zero
    if (isDone) {
      workerManager.reset()
      setProgress(EMPTY_PROGRESS)
      setElapsedMs(0)
    }
    setIsDone(false)
    setError(undefined)

    const accountConfig = formData.getValues()
    const searchEngine = engine
    workerManager.start({
      accountConfig,
      activeWorkers,
      engine: searchEngine,
      onStop: pauseSearch,
      onSuccess: (found) => {
        const config = toSafeConfig(accountConfig)
        setIsDone(true)
        addFinding({
          address: found.address,
          nonce: found.nonce,
          config,
          prefix: accountConfig.prefix,
          suffix: accountConfig.suffix,
          isCaseSensitive: accountConfig.isCaseSensitive,
          foundAt: Date.now(),
          // The manager has already stopped, so this is the search's final time
          searchMs: workerManager.elapsedMs(),
          // Its row offers the link that takes it back to the device that asked
          ...(isInvited && { isForInvite: true }),
        })
        // Done: a reload brings back the settings, not this finished search
        persistRef.current({ keepProgress: false })
        onFound()
      },
      onProgress: (update) => {
        setProgress(update)
        setElapsedMs(update.elapsedMs)
        if (performance.now() - lastSavedAt.current > SAVE_EVERY_MS) persistRef.current()
      },
      onError: (message) => {
        persistRef.current()
        if (searchEngine === 'gpu') {
          // Fall back to the CPU, which works everywhere
          setEngine('cpu')
          setGpuStatus('unavailable')
          setError(`the GPU failed (${message}). Switched to CPU, press Start to continue.`)
        } else {
          setError(message)
        }
      },
    })
    startSearch()
    persist()
  }

  const pause = () => {
    workerManager.stop()
    persist()
  }

  // Forgets the progress, so the next Start begins again from a new random nonce
  const reset = () => {
    workerManager.reset()
    setIsDone(false)
    setError(undefined)
    setProgress(EMPTY_PROGRESS)
    setElapsedMs(0)
    persist({ keepProgress: false })
  }

  useEffect(() => {
    persistRef.current = persist
  })

  // Generate only runs while its page is open: going to another one pauses it
  useEffect(() => {
    if (isActive || !useActivityStore.getState().isSearching) return
    workerManager.stop()
    persistRef.current()
  }, [isActive])

  // Saves the latest numbers as the page goes away (reload, close, another site)
  useEffect(() => {
    const save = () => persistRef.current()
    window.addEventListener('pagehide', save)
    return () => window.removeEventListener('pagehide', save)
  }, [])

  useEffect(() => () => workerManager.stop(), [])

  // Tick the timer between progress reports
  useEffect(() => {
    if (!isSearching) return
    const timer = window.setInterval(() => setElapsedMs(workerManager.elapsedMs()), 250)
    return () => window.clearInterval(timer)
  }, [isSearching])

  return {
    isSearching,
    isDone,
    progress,
    elapsedMs,
    error,
    engine,
    setEngine,
    gpuStatus,
    activeWorkers,
    setActiveWorkers,
    start,
    pause,
    reset,
  }
}
