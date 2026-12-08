import { useEffect, useRef, useState } from 'react'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Eases a displayed number towards `value` instead of jumping. */
export const useTweenedNumber = (value: number, duration = 600) => {
  const [display, setDisplay] = useState(value)
  const [reduced] = useState(prefersReducedMotion)
  const currentRef = useRef(value)

  useEffect(() => {
    // Zero means cleared (reset, paused, new settings): jump there instead of counting down
    if (value === 0) {
      currentRef.current = 0
      return
    }
    const from = currentRef.current
    if (from === value || reduced) return
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      currentRef.current = from + (value - from) * eased
      setDisplay(currentRef.current)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, duration, reduced])

  return reduced || value === 0 ? value : display
}

/**
 * A changing reading shown at a steady pace, every `intervalMs`, so it can be read instead
 * of flickering with every update. Zero shows at once (cleared, paused)
 */
export const useSampledNumber = (value: number, intervalMs = 250) => {
  const [shown, setShown] = useState(value)
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])

  useEffect(() => {
    const timer = window.setInterval(() => setShown(latest.current), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])

  return value === 0 ? 0 : shown
}
