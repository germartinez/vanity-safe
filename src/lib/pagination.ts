/** A page button, or a gap where pages are skipped */
export type PageItem = number | 'gap'

/**
 * The pages to show for `page` of `count` (both 0-based): all of them when there are
 * at most 7, otherwise the first, the last, the current one with its neighbours, and a
 * gap wherever pages are skipped. Always 7 items once there are more than 7 pages, so
 * the buttons don't shift around as you page through.
 */
export const pageItems = (page: number, count: number): PageItem[] => {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i)
  if (page <= 3) return [0, 1, 2, 3, 4, 'gap', count - 1]
  if (page >= count - 4) return [0, 'gap', count - 5, count - 4, count - 3, count - 2, count - 1]
  return [0, 'gap', page - 1, page, page + 1, 'gap', count - 1]
}
