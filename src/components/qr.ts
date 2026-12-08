import { encode } from 'uqr'

// A link's QR code, or none when a phone couldn't read it. The code is always drawn
// 160px wide, so the more a link holds, the smaller each square gets. Past version 15
// (77 squares a side, plus the margin) they'd be under about 2px, too small for most
// cameras to read off a screen. Very long links don't fit a QR code at all: the largest
// one the standard allows holds about 2,950 bytes

/** Squares a side, margin included, for a code still easy to scan at 160px */
export const MAX_QR_SIZE = 81

/** The margin, in squares: enough white for a scanner to find the code's edge */
const BORDER = 2

/** The code as one SVG path, with its size in squares; undefined when too long to scan */
export const drawQr = (value: string) => {
  let qr: ReturnType<typeof encode>
  try {
    qr = encode(value, { border: BORDER })
  } catch {
    // Too long for any QR code
    return undefined
  }
  if (qr.size > MAX_QR_SIZE) return undefined
  let path = ''
  qr.data.forEach((row, y) =>
    row.forEach((isDark, x) => {
      if (isDark) path += `M${x} ${y}h1v1h-1z`
    }),
  )
  return { path, size: qr.size }
}
