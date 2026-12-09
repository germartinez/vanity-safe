import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { useActivityStore } from '@/stores/activityStore'
import { isBusy, useIsWorking } from './working'

// A small engine for the background's canvases. Each scene draws once and holds still.
// "Lights" scenes (the moving dots) show only while Generate or the speed test is
// running: they fade in for that, step several times a second with plain timers
// (never every frame), and fade out when it stops. Steps are skipped while the tab is
// hidden, and reduced motion keeps everything still.

import type { Size } from './grid'

export type { Size }

/** The background's colors (index.css), resolved for the canvas; they follow light and dark */
export type Palette = {
  /** The dots */
  dot: string
  /** The text color, for dots that light up */
  lit: string
}

export type Step = (context: CanvasRenderingContext2D, tick: number) => void

export type Scene = {
  /** Milliseconds between steps; 0 for a still picture */
  interval: number
  /** Draws the first picture and returns how to draw each next one */
  setup: (context: CanvasRenderingContext2D, size: Size, palette: Palette) => Step | void
}

/** Sharp enough for small squares, without huge canvases on very dense screens */
const MAX_PIXEL_RATIO = 2

const PALETTE_SOURCES: Record<keyof Palette, string> = {
  dot: 'var(--bg-dot)',
  lit: 'var(--foreground)',
}

/** Resolves CSS colors (with the page's variables) to ones a canvas understands */
const resolvePalette = (host: HTMLElement): Palette => {
  const probe = document.createElement('span')
  probe.style.display = 'none'
  host.append(probe)
  const palette = Object.fromEntries(
    Object.entries(PALETTE_SOURCES).map(([name, color]) => {
      probe.style.color = color
      return [name, getComputedStyle(probe).color]
    }),
  ) as Palette
  probe.remove()
  return palette
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Runs a scene on a canvas covering the screen */
export const SceneCanvas = ({
  scene,
  isLights = false,
}: {
  scene: Scene
  /** Shown only while work is running; hidden the rest of the time */
  isLights?: boolean
}) => {
  const ref = useRef<HTMLCanvasElement>(null)
  const isWorking = useIsWorking()

  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    let timer: number | undefined
    let frame: number | undefined
    let step: Step | void
    let tick = 0

    const loop = () => {
      timer = undefined
      if (!step || !isBusy()) return
      if (!document.hidden) step(context, ++tick)
      timer = window.setTimeout(loop, scene.interval)
    }
    // Starts stepping if there's work going on and it isn't already
    const wake = () => {
      if (timer === undefined && step && isBusy()) timer = window.setTimeout(loop, scene.interval)
    }

    const start = () => {
      window.clearTimeout(timer)
      timer = undefined
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
      const size = { width: canvas.clientWidth, height: canvas.clientHeight }
      canvas.width = Math.round(size.width * ratio)
      canvas.height = Math.round(size.height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      step = scene.setup(context, size, resolvePalette(canvas.parentElement!))
      if (!scene.interval || prefersReducedMotion()) step = undefined
      wake()
    }
    // Resizes come in bursts; set up once they settle into a frame
    const restart = () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      frame = requestAnimationFrame(start)
    }

    start()
    const observer = new ResizeObserver(restart)
    observer.observe(canvas)
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', restart)
    // The loop stops on its own once the work is done, leaving the last picture
    const unsubscribe = useActivityStore.subscribe(wake)
    return () => {
      unsubscribe()
      window.clearTimeout(timer)
      if (frame !== undefined) cancelAnimationFrame(frame)
      observer.disconnect()
      scheme.removeEventListener('change', restart)
    }
  }, [scene])

  return (
    <canvas
      ref={ref}
      className={cn(
        'absolute inset-0 size-full',
        isLights && 'transition-opacity duration-700 ease-out motion-reduce:transition-none',
        isLights && (isWorking ? 'opacity-100' : 'opacity-0'),
      )}
    />
  )
}
