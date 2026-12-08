import { describe, expect, it } from 'vitest'
import { pageItems } from './pagination'

describe('pageItems', () => {
  it('lists every page when there are at most 7', () => {
    expect(pageItems(0, 1)).toEqual([0])
    expect(pageItems(2, 7)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('keeps the first, last and current pages, with gaps between', () => {
    expect(pageItems(0, 20)).toEqual([0, 1, 2, 3, 4, 'gap', 19])
    expect(pageItems(3, 20)).toEqual([0, 1, 2, 3, 4, 'gap', 19])
    expect(pageItems(10, 20)).toEqual([0, 'gap', 9, 10, 11, 'gap', 19])
    expect(pageItems(16, 20)).toEqual([0, 'gap', 15, 16, 17, 18, 19])
    expect(pageItems(19, 20)).toEqual([0, 'gap', 15, 16, 17, 18, 19])
  })

  it('always shows the current page, and never more than 7 items', () => {
    for (let count = 1; count <= 30; count++) {
      for (let page = 0; page < count; page++) {
        const items = pageItems(page, count)
        expect(items).toContain(page)
        expect(items.length).toBeLessThanOrEqual(7)
        const pages = items.filter((item) => item !== 'gap')
        expect(pages).toEqual([...pages].sort((a, b) => a - b))
      }
    }
  })
})
