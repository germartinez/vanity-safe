// The cell grid the background's circuit pattern is laid out on

export type Size = { width: number; height: number }

/** Cells laid out from the bottom left */
export const makeGrid = ({ width, height }: Size, cell: number) => {
  const cols = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  const top = height - rows * cell
  return {
    cols,
    rows,
    cell,
    count: cols * rows,
    /** The cell's top-left corner */
    x: (col: number) => col * cell,
    y: (row: number) => top + row * cell,
  }
}
