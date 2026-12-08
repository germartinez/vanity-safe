import { Button } from '@/components/ui/button'
import { useEffect, useRef, useState } from 'react'
import type { Account } from '@/account/account'
import { useActivityStore } from '@/stores/activityStore'
import { formatCount, formatEstimate } from '@/lib/format'
import { DEFAULT_SAFE_VERSION } from '@/safe/versions'
import {
  type SpeedResult,
  type SpeedResults,
  readSpeedResults,
  saveSpeedResults,
} from './speedResults'
import type { Engine } from '@/search/types'
import { WorkerManager } from '@/search/workerManager'
import GlassCard from '@/components/GlassCard'
import Stat from '@/components/Stat'

// Measures this device's search speed on the GPU and the CPU, then shows how long
// patterns of each length take on average.

/** Seconds per engine: enough for the speed reading (last few batches) to settle */
const TEST_SECONDS = 6
const PATTERN_LENGTHS = [4, 5, 6, 7, 8, 9, 10, 11, 12]
const PATTERN_WORDS = [
  '0x5afe',
  '0xba5ed',
  '0xc0ffee',
  '0xdec0ded',
  '0xdeadbeef',
  '0xce1e571a1',
  '0xc0ffeebabe',
  '0x1de01061ca1',
  '0xdec1a551f1ed',
]

const processors = Math.max(navigator.hardwareConcurrency || 4, 1)

// The same work as a real search, with a pattern that never matches, so it runs the
// whole time. Twenty zeros: one chance in 16^20 per try
const TEST_ACCOUNT: Account = {
  prefix: `0x${'0'.repeat(20)}`,
  suffix: '',
  isCaseSensitive: false,
  owners: [{ address: '0x0000000000000000000000000000000000000001' }],
  threshold: 1,
  safeVersion: DEFAULT_SAFE_VERSION,
}

type Result = SpeedResult
type Results = SpeedResults

/** A tile's value: the live reading while testing, else the last result */
const tileValue = (result?: Result, live?: { speed: number }) => {
  const speed = live ? live.speed : typeof result === 'number' ? result : undefined
  if (speed !== undefined) return { value: formatCount(speed), unit: 'addr/s' }
  return { value: result === 'unavailable' ? 'Not available' : '—' }
}

/** Runs one engine for TEST_SECONDS and resolves with its settled speed */
const measure = (
  manager: WorkerManager,
  engine: Engine,
  onReading: (speed: number, secondsLeft: number) => void,
  signal: AbortSignal,
) =>
  new Promise<Result>((resolve) => {
    let speed = 0
    const startedAt = performance.now()
    const secondsLeft = () =>
      Math.max(0, Math.ceil(TEST_SECONDS - (performance.now() - startedAt) / 1000))
    const timer = window.setInterval(() => onReading(speed, secondsLeft()), 250)
    const finish = (result: Result) => {
      window.clearInterval(timer)
      window.clearTimeout(deadline)
      manager.stop()
      resolve(result)
    }
    const deadline = window.setTimeout(
      () => finish(speed > 0 ? speed : 'unavailable'),
      TEST_SECONDS * 1000,
    )
    // Stopped early: the reading is thrown away
    signal.addEventListener('abort', () => finish('unavailable'), { once: true })
    manager.start({
      accountConfig: TEST_ACCOUNT,
      activeWorkers: engine === 'gpu' ? 1 : Math.max(processors - 1, 1),
      engine,
      onProgress: (progress) => {
        const total = Object.values(progress.workerSpeeds).reduce((sum, s) => sum + s, 0)
        // Stopping reports zero; keep the last real reading
        if (total > 0) speed = total
      },
      // Twenty zeros never turn up, but a match would just end the test early
      onSuccess: () => finish(speed > 0 ? speed : 'unavailable'),
      onError: () => finish('unavailable'),
    })
  })

const SpeedTest = ({ isActive }: { isActive: boolean }) => {
  const isSearching = useActivityStore((state) => state.isSearching)
  const [results, setResults] = useState<Results>(readSpeedResults)
  const [testing, setTesting] = useState<{ engine: Engine; speed: number; secondsLeft: number }>()
  // Its own manager: the Generate search keeps its progress and running state
  const managerRef = useRef<WorkerManager>(undefined)

  // The running test, so leaving the page can stop it
  const runRef = useRef<AbortController>(undefined)
  useEffect(() => () => managerRef.current?.stop(), [])
  // A test only runs while its page is open: going elsewhere stops it, results unchanged
  useEffect(() => {
    if (!isActive) runRef.current?.abort()
  }, [isActive])

  // Lets the background slow down while the test has the hardware
  const isTesting = !!testing
  useEffect(() => {
    useActivityStore.getState().setTesting(isTesting)
  }, [isTesting])

  const handleRun = async () => {
    const manager = (managerRef.current ??= new WorkerManager())
    const run = new AbortController()
    runRef.current = run
    const next: Results = {}
    for (const engine of ['gpu', 'cpu'] as const) {
      if (engine === 'gpu' && !('gpu' in navigator)) {
        next.gpu = 'unavailable'
      } else {
        setTesting({ engine, speed: 0, secondsLeft: TEST_SECONDS })
        next[engine] = await measure(
          manager,
          engine,
          (speed, secondsLeft) => setTesting({ engine, speed, secondsLeft }),
          run.signal,
        )
        // Forget this run's nonces and timer, so the next engine starts clean
        manager.reset()
        if (run.signal.aborted) {
          setTesting(undefined)
          return
        }
      }
      // Each engine's result shows as soon as it's measured
      setResults((current) => ({ ...current, [engine]: next[engine] }))
    }
    setTesting(undefined)
    saveSpeedResults(next)
  }

  const timeFor = (engine: Engine, tries: number) => {
    if (testing?.engine === engine) return 'Testing…'
    const result = results[engine]
    if (result === 'unavailable') return 'Not available'
    return typeof result === 'number' ? formatEstimate(tries / result) : '—'
  }

  return (
    <div className="flex flex-col gap-8">
      <GlassCard title="Speed test">
        <p className="text-sm text-muted-foreground">
          Measure how many addresses can be checked per second on this device.
        </p>

        <dl className="grid grid-cols-2 rounded-lg border border-border/70">
          {/* The same tiles as the Search card's Generated, Speed and Time */}
          <Stat
            label="GPU"
            {...tileValue(results.gpu, testing?.engine === 'gpu' ? testing : undefined)}
          />
          <Stat
            label="CPU"
            {...tileValue(results.cpu, testing?.engine === 'cpu' ? testing : undefined)}
            className="border-l"
          />
        </dl>

        {isSearching && !testing && (
          <p className="-mb-3 text-sm text-muted-foreground">
            Generate is running. Pause it first, so the two don't share the hardware.
          </p>
        )}
        {/* While it runs, the button pauses it, like Generate's, with the time the whole
            test still needs: what's left of this engine, plus the CPU after the GPU. Pausing
            keeps the last results */}
        <Button
          type="button"
          className="mt-auto h-11 w-full text-base"
          onClick={testing ? () => runRef.current?.abort() : handleRun}
          disabled={!testing && isSearching}
        >
          {testing
            ? `Pause (${testing.secondsLeft + (testing.engine === 'gpu' ? TEST_SECONDS : 0)}s)`
            : 'Run speed test'}
        </Button>
      </GlassCard>

      <GlassCard title="Time to generate">
        <p className="text-sm text-muted-foreground">
          On average, for a prefix and suffix of this many characters in total, at the speeds above.
          With case sensitive on, each letter (a–f) in the pattern doubles the time.
        </p>
        <div className="overflow-hidden rounded-lg border border-border/70">
          <table className="w-full text-[13px]">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b border-border/70">
                <th className="px-3 py-2 font-normal sm:px-4">Characters</th>
                <th className="px-3 py-2 font-normal sm:px-4">Tries</th>
                <th className="px-3 py-2 font-normal sm:px-4">GPU</th>
                <th className="px-3 py-2 font-normal sm:px-4">CPU</th>
              </tr>
            </thead>
            <tbody>
              {PATTERN_LENGTHS.map((length, index) => {
                const tries = 16 ** length
                return (
                  <tr key={length} className="border-b border-border/70 last:border-b-0">
                    <td className="px-3 py-2 sm:px-4">
                      {/* The count, then an example pattern of that length, picked out
                          the way a generated address shows its match */}
                      <span className="flex items-baseline gap-3">
                        <span className="w-5 tabular-nums">{length}</span>
                        <span className="text-muted-foreground normal-nums">
                          0x
                          <span className="font-semibold text-primary">
                            {PATTERN_WORDS[index].slice(2)}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground sm:px-4">
                      {formatCount(tries)}
                    </td>
                    <td className="px-3 py-2 sm:px-4">{timeFor('gpu', tries)}</td>
                    <td className="px-3 py-2 sm:px-4">{timeFor('cpu', tries)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}

export default SpeedTest
