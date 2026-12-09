import { cn } from '@/lib/utils'
import { useEffect, useState } from 'react'

// The title acts out the search: every letter cycles through hex digits, as if trying
// nonces, then the letters lock into place one by one, each with a short blue glow as it
// "matches". It plays on load, alongside the cards rising in, and again on hover.

const WORD = 'HexFlex'
/** "Flex" is the blue part */
const ACCENT_FROM = 3
const HEX = '0123456789abcdef'
/** All letters scramble this long before the first one locks */
const SCRAMBLE_MS = 380
/** Then one letter locks every this many ms */
const LOCK_EVERY_MS = 115
/** How often a scrambling letter changes; every frame would just flicker */
const CHANGE_EVERY_MS = 55

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const randomHex = () => HEX[Math.floor(Math.random() * 16)]
const scrambled = () => Array.from(WORD, randomHex)

const Logo = () => {
  const [isReduced] = useState(prefersReducedMotion)
  // Bumped to play again; the first play starts scrambled, so the word never flashes first
  const [run, setRun] = useState(0)
  const [letters, setLetters] = useState(() => (isReduced ? Array.from(WORD) : scrambled()))
  const [locked, setLocked] = useState(isReduced ? WORD.length : 0)
  const isPlaying = locked < WORD.length

  useEffect(() => {
    if (isReduced) return
    const start = performance.now()
    // A timer, not animation frames: those pause in background tabs, which would leave
    // the title scrambled until the tab is shown
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start
      const lockedNow = Math.min(
        WORD.length,
        Math.max(0, Math.floor((elapsed - SCRAMBLE_MS) / LOCK_EVERY_MS) + 1),
      )
      setLocked(lockedNow)
      setLetters(Array.from(WORD, (letter, i) => (i < lockedNow ? letter : randomHex())))
      if (lockedNow === WORD.length) window.clearInterval(timer)
    }, CHANGE_EVERY_MS)
    return () => window.clearInterval(timer)
  }, [run, isReduced])

  const replay = () => {
    if (isReduced || isPlaying) return
    setLocked(0)
    setLetters(scrambled())
    setRun((current) => current + 1)
  }

  return (
    <h1
      id="page-title"
      aria-label={WORD}
      onPointerEnter={replay}
      className="flex items-center gap-[0.25em] text-4xl font-semibold tracking-tight select-none sm:text-5xl xl:text-6xl"
    >
      <span className="whitespace-nowrap">
        {Array.from(WORD, (letter, i) => {
          const isLocked = i < locked
          return (
            // The final letter holds each cell's width, so scrambling never shifts the word
            <span key={i} aria-hidden className="relative inline-block">
              <span className="invisible">{letter}</span>
              <span
                // A new key when it locks, so its glow plays every time
                key={isLocked ? `locked-${run}` : 'scrambling'}
                className={cn(
                  'absolute inset-0 text-center',
                  isLocked
                    ? cn(i >= ACCENT_FROM && 'text-primary', !isReduced && 'animate-letter-lock')
                    : 'text-muted-foreground/70',
                )}
              >
                {letters[i]}
              </span>
            </span>
          )
        })}
      </span>
    </h1>
  )
}

export default Logo
