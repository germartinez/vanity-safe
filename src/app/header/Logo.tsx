import { cn } from '@/lib/utils'
import { useLayoutEffect, useRef } from 'react'

// The title, made of dots like the page's background: each dot grows with how much of the
// letter it covers. It acts out the search: every letter cycles through hex digits, as if
// trying nonces, then the letters lock into place one by one, each with a short blue glow
// as it "matches". It plays on load, alongside the cards rising in, and again on hover.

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
/** How long a letter glows after locking */
const GLOW_MS = 750
const FRAME_MS = 33
const DURATION_MS = SCRAMBLE_MS + (WORD.length - 1) * LOCK_EVERY_MS + GLOW_MS

/** Dots per em */
const DOTS_PER_EM = 24
/** Cells covered less than this stay empty */
const MIN_COVER = 0.15
/** A dot's corner rounding, as a share of half its side */
const CORNER = 0.4
/** Each cell is read as this many samples across and down */
const SAMPLES = 6
/** Room around the word for the glow, in pixels */
const BLEED = 24

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const randomHex = () => HEX[Math.floor(Math.random() * 16)]

/** Sets up the canvas over the title; returns how to play it and how to clean up */
const createDotTitle = (title: HTMLElement, canvas: HTMLCanvasElement) => {
  const context = canvas.getContext('2d')
  const reader = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!context || !reader) return undefined
  const cells = Array.from(title.querySelectorAll<HTMLElement>('[data-letter]'))

  let timer: number | undefined
  let startedAt = -Infinity
  let changedAt = -Infinity
  let letters = Array.from(WORD)
  // The dots of each letter at each position, worked out once per size
  const glyphs = new Map<string, Path2D>()
  let font = ''
  let dot = 1
  let width = 0
  let height = 0

  /** A letter's dots, centered in its cell and on the grid the whole word shares */
  const glyphAt = (letter: string, index: number) => {
    const key = `${letter}${index}`
    const cached = glyphs.get(key)
    if (cached) return cached
    const scale = SAMPLES / dot
    const cols = Math.ceil(width / dot)
    const rows = Math.ceil(height / dot)
    reader.canvas.width = cols * SAMPLES
    reader.canvas.height = rows * SAMPLES
    reader.scale(scale, scale)
    reader.font = font
    reader.textAlign = 'center'
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
      reader.measureText(letter)
    const cell = cells[index]
    const x = BLEED + cell.offsetLeft + cell.offsetWidth / 2
    const y = BLEED + cell.offsetTop + (cell.offsetHeight + ascent - descent) / 2
    reader.fillText(letter, x, y)
    const { data } = reader.getImageData(0, 0, cols * SAMPLES, rows * SAMPLES)

    const path = new Path2D()
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let sum = 0
        for (let sy = 0; sy < SAMPLES; sy++) {
          const line = (row * SAMPLES + sy) * cols * SAMPLES
          for (let sx = 0; sx < SAMPLES; sx++) sum += data[(line + col * SAMPLES + sx) * 4 + 3]
        }
        const cover = sum / (255 * SAMPLES * SAMPLES)
        if (cover < MIN_COVER) continue
        // Even a full dot leaves a thin gap to the next one
        const half = dot * (0.14 + 0.29 * Math.sqrt(cover))
        const side = half * 2
        path.roundRect(
          (col + 0.5) * dot - half,
          (row + 0.5) * dot - half,
          side,
          side,
          half * CORNER,
        )
      }
    }
    glyphs.set(key, path)
    return path
  }

  const draw = () => {
    const elapsed = performance.now() - startedAt
    const scrambling = getComputedStyle(canvas).color
    const accent = getComputedStyle(cells[ACCENT_FROM]).color
    context.clearRect(0, 0, width, height)
    letters.forEach((letter, i) => {
      const sinceLock = elapsed - SCRAMBLE_MS - i * LOCK_EVERY_MS
      const path = glyphAt(letter, i)
      context.fillStyle = sinceLock < 0 ? scrambling : getComputedStyle(cells[i]).color
      context.fill(path)
      if (sinceLock < 0 || sinceLock >= GLOW_MS) return
      // The glow: blue over the letter's own color, easing out
      const glow = (1 - sinceLock / GLOW_MS) ** 2
      context.save()
      context.globalAlpha = glow
      context.fillStyle = accent
      context.shadowColor = accent
      context.shadowBlur = BLEED * (window.devicePixelRatio || 1) * 0.6
      context.fill(path)
      context.restore()
    })
  }

  // A timer, not animation frames: those pause in background tabs, which would leave the
  // title scrambled until the tab is shown
  const step = () => {
    const now = performance.now()
    const elapsed = now - startedAt
    const shouldChange = now - changedAt >= CHANGE_EVERY_MS
    if (shouldChange) changedAt = now
    letters = letters.map((letter, i) => {
      if (elapsed >= SCRAMBLE_MS + i * LOCK_EVERY_MS) return WORD[i]
      return shouldChange ? randomHex() : letter
    })
    draw()
    if (elapsed >= DURATION_MS) {
      window.clearInterval(timer)
      timer = undefined
    }
  }

  const play = () => {
    if (timer !== undefined || prefersReducedMotion()) return
    startedAt = performance.now()
    changedAt = -Infinity
    timer = window.setInterval(step, FRAME_MS)
    step()
  }

  const measure = () => {
    const style = getComputedStyle(title)
    const ratio = window.devicePixelRatio || 1
    // Whole device pixels per dot, so every dot comes out the same
    dot = Math.max(2, Math.round((parseFloat(style.fontSize) / DOTS_PER_EM) * ratio)) / ratio
    font = `700 ${style.fontSize} ${style.fontFamily}`
    width = title.offsetWidth + BLEED * 2
    height = title.offsetHeight + BLEED * 2
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    glyphs.clear()
    draw()
  }

  // Both before the first paint, so the finished word never flashes ahead of the animation
  measure()
  play()
  const observer = new ResizeObserver(measure)
  observer.observe(title)
  const scheme = window.matchMedia('(prefers-color-scheme: dark)')
  scheme.addEventListener('change', draw)
  const destroy = () => {
    window.clearInterval(timer)
    observer.disconnect()
    scheme.removeEventListener('change', draw)
  }
  return { play, destroy }
}

const Logo = () => {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playRef = useRef<() => void>(undefined)

  useLayoutEffect(() => {
    if (!titleRef.current || !canvasRef.current) return
    const dots = createDotTitle(titleRef.current, canvasRef.current)
    playRef.current = dots?.play
    return dots?.destroy
  }, [])

  return (
    <h1
      ref={titleRef}
      id="page-title"
      aria-label={WORD}
      onPointerEnter={() => playRef.current?.()}
      // Pulled left by the H's own side space, so it lines up with the text below
      className="relative -ml-[0.04em] w-fit text-6xl font-bold whitespace-nowrap select-none sm:text-7xl xl:text-8xl"
    >
      {/* Holds the word's size and each letter's place and color; the canvas draws it */}
      {Array.from(WORD, (letter, i) => (
        <span
          key={i}
          aria-hidden
          data-letter
          className={cn('invisible inline-block', i >= ACCENT_FROM && 'text-primary')}
        >
          {letter}
        </span>
      ))}
      <canvas
        ref={canvasRef}
        aria-hidden
        // The color of letters still scrambling
        className="pointer-events-none absolute max-w-none text-muted-foreground/70"
        style={{ top: -BLEED, left: -BLEED }}
      />
    </h1>
  )
}

export default Logo
