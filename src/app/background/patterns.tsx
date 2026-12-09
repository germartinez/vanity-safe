import { cn } from '@/lib/utils'
import { type Scene, SceneCanvas } from './engine'
import { makeGrid } from './grid'
import { useIsWorking } from './working'

// The page's background: a grid of dots. While Generate or the speed test runs, the dots
// come alive: blocky groups drift across the grid, the dots in them jumping to bigger,
// brighter sizes while the dots in the clear shrink a little, and single dots spark on and
// off at random. When the work stops, the plain dots come back. The scene is a constant, so its canvas only sets up again on resize or a
// light/dark switch.

/** The dot grid's spacing, in pixels */
const CELL = 12
// Dots are small squares with softened corners
/** Half a dot's side at rest, in pixels, matching the plain grid below */
const DOT = 1
/** The largest a dot gets (half its side, in pixels); anything under the smallest isn't drawn */
const MAX_RADIUS = 3
const MIN_RADIUS = 0.3
/** A dot's corner rounding, as a share of half its side */
const CORNER = 0.4

/** Swollen dots also brighten: past each size (times the resting one), the text color at
 * this strength. Smaller ones keep the plain dots' color */
const LIT_LEVELS = [
  { scale: 1.6, alpha: 0.12 },
  { scale: 2.4, alpha: 0.16 },
] as const

// Groups, in dots and seconds
/** Two layers of noise: a broad one and a finer one, each drifting its own way. Each is
 * read in square blocks of dots fixed on the screen, so groups come out stepped, and
 * move by blocks switching on and off */
const CLOUD_LAYERS = [
  { size: 15, block: 4, drift: [3.2, 1.2], weight: 0.65 },
  { size: 7, block: 2, drift: [-1.6, 2.4], weight: 0.35 },
] as const
/** Where, on the noise's 0 to 1, a group starts and where it's at full strength */
const CLOUD_EDGE = 0.53
const CLOUD_PEAK = 0.85
/** A fixed random nudge for each dot, either way, so a group's edges come out ragged */
const RAGGED = 0.06
/** The sizes a dot can take, times the resting one: from the clear to a group's heart,
 * with nothing in between */
const SIZE_STEPS = [0.7, 1.4, 2, 2.6] as const

// Sparks: single dots that flash on at random, anywhere, and go out again
/** New sparks per dot per second */
const SPARK_RATE = 0.008
/** How long a spark lasts, in steps: at least, and at most */
const SPARK_STEPS = [3, 10] as const
/** A spark's size, times the resting one */
const SPARK_SCALE = 2

// ——— At rest: a dot on every cell ———

const DOT_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='${CELL}' height='${CELL}'><rect x='${CELL / 2 - DOT}' y='${CELL / 2 - DOT}' width='${DOT * 2}' height='${DOT * 2}' rx='${DOT * CORNER}'/></svg>`,
)}")`

const Dots = () => {
  const isWorking = useIsWorking()
  return (
    <div
      className={cn(
        'absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none',
        // The moving dots take over while working
        isWorking && 'opacity-0',
      )}
      style={{
        // The same rounded square as the moving dots, centered in each cell; a mask, so
        // the color can come from --bg-dot
        backgroundColor: 'var(--bg-dot)',
        maskImage: DOT_MASK,
        maskSize: `${CELL}px ${CELL}px`,
        // Rows count up from the bottom edge, like the moving dots' grid
        maskPosition: 'left bottom',
      }}
    />
  )
}

// ——— While working: the same dots, growing and shrinking ———

/** Smooth random values over the grid, 0 to 1, a new pattern for each seed */
const makeNoise = (seed: number) => {
  const hash = (x: number, y: number) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  return (x: number, y: number) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = x - ix
    const fy = y - iy
    const u = fx * fx * (3 - 2 * fx)
    const v = fy * fy * (3 - 2 * fy)
    const a = hash(ix, iy)
    const b = hash(ix + 1, iy)
    const c = hash(ix, iy + 1)
    const d = hash(ix + 1, iy + 1)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
  }
}

const clouds: Scene = {
  interval: 60,
  setup: (context, size, palette) => {
    const grid = makeGrid(size, CELL)
    const { cols, rows, count } = grid
    const noise = makeNoise((Math.random() * 2 ** 31) | 0)
    const ragged = Float32Array.from({ length: count }, () => (Math.random() - 0.5) * 2 * RAGGED)
    // Steps left for each dot's spark; 0 when it's out
    const sparks = new Uint8Array(count)

    // One layer of noise, read at the corner of the block the dot is in
    const layerAt = (
      { size, block, drift }: (typeof CLOUD_LAYERS)[number],
      col: number,
      row: number,
      time: number,
      offset: number,
    ) =>
      noise(
        (Math.floor(col / block) * block - drift[0] * time) / size + offset,
        (Math.floor(row / block) * block - drift[1] * time) / size + offset,
      )

    // How strong the group over a dot is, 0 to 1: two layers drifting different ways, so
    // the groups change shape as they go instead of just sliding
    const strengthAt = (col: number, row: number, time: number) => {
      const [broad, fine] = CLOUD_LAYERS
      const n =
        broad.weight * layerAt(broad, col, row, time, 0) +
        fine.weight * layerAt(fine, col, row, time, 57.3) +
        ragged[row * cols + col]
      return Math.min(1, Math.max(0, (n - CLOUD_EDGE) / (CLOUD_PEAK - CLOUD_EDGE)))
    }

    const draw = (time: number) => {
      context.clearRect(0, 0, size.width, size.height)
      // One path per brightness: the plain color, then each lit level
      const paths = [new Path2D(), ...LIT_LEVELS.map(() => new Path2D())]
      for (let row = 0; row < rows; row++) {
        const py = grid.y(row) + CELL / 2
        for (let col = 0; col < cols; col++) {
          const step = Math.min(
            SIZE_STEPS.length - 1,
            Math.floor(strengthAt(col, row, time) * SIZE_STEPS.length),
          )
          const scale = Math.max(SIZE_STEPS[step], sparks[row * cols + col] ? SPARK_SCALE : 0)
          const radius = Math.min(MAX_RADIUS, DOT * scale)
          if (radius < MIN_RADIUS) continue
          const px = grid.x(col) + CELL / 2
          const level = LIT_LEVELS.findLastIndex((lit) => scale >= lit.scale) + 1
          const side = radius * 2
          paths[level].roundRect(px - radius, py - radius, side, side, radius * CORNER)
        }
      }
      context.fillStyle = palette.dot
      context.fill(paths[0])
      context.fillStyle = palette.lit
      LIT_LEVELS.forEach(({ alpha }, i) => {
        context.globalAlpha = alpha
        context.fill(paths[i + 1])
      })
      context.globalAlpha = 1
    }

    draw(0)
    return (_, tick) => {
      // Sparks burn down, and new ones flash on at random dots
      for (let i = 0; i < count; i++) if (sparks[i]) sparks[i]--
      const expected = (count * SPARK_RATE * clouds.interval) / 1000
      const [shortest, longest] = SPARK_STEPS
      for (let n = Math.floor(expected + Math.random()); n > 0; n--) {
        sparks[(Math.random() * count) | 0] =
          shortest + Math.floor(Math.random() * (longest - shortest + 1))
      }
      draw((tick * clouds.interval) / 1000)
    }
  },
}

// ——— The background ———

export const DotField = () => (
  <>
    <Dots />
    {/* Only while Generate or the speed test runs: fades in as the plain dots fade out */}
    <SceneCanvas scene={clouds} isLights />
  </>
)
