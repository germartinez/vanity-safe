import { describe, expect, it } from 'vitest'
import {
  formatCount,
  formatDuration,
  formatEstimate,
  formatNumber,
  formatTook,
  formatWhen,
} from './format'

describe('formatNumber', () => {
  it("groups thousands the way the browser's language does", () => {
    expect(formatNumber(1234567, 'en-US')).toBe('1,234,567')
    expect(formatNumber(1234567, 'de-DE')).toBe('1.234.567')
    expect(formatNumber(1234567, 'es-ES')).toBe('1.234.567')
  })

  it('drops decimals', () => {
    expect(formatNumber(999.9, 'en-US')).toBe('999')
  })
})

describe('formatDuration', () => {
  it('always shows hours, minutes and seconds', () => {
    expect(formatDuration(0)).toBe('00:00:00')
    expect(formatDuration(9_999)).toBe('00:00:09')
    expect(formatDuration(75_000)).toBe('00:01:15')
    expect(formatDuration(3_725_000)).toBe('01:02:05')
    expect(formatDuration(100 * 3_600_000)).toBe('100:00:00')
  })
})

describe('formatCount', () => {
  it('always shows two decimals', () => {
    expect(formatCount(0, 'en-US')).toBe('0.00')
    expect(formatCount(257, 'en-US')).toBe('257.00')
    expect(formatCount(9_631, 'en-US')).toBe('9.63K')
    expect(formatCount(2_455_697, 'en-US')).toBe('2.45M')
    expect(formatCount(221_014_569, 'en-US')).toBe('221.01M')
    expect(formatCount(2_617_245_696, 'en-US')).toBe('2.61B')
  })

  it("uses the browser's decimal separator, with K, M, B in every language", () => {
    expect(formatCount(257, 'de-DE')).toBe('257,00')
    expect(formatCount(2_455_697, 'de-DE')).toBe('2,45M')
    expect(formatCount(9_631, 'es-ES')).toBe('9,63K')
    expect(formatCount(2_617_245_696, 'es-ES')).toBe('2,61B')
  })

  it('cuts instead of rounding up', () => {
    expect(formatCount(999_999, 'en-US')).toBe('999.99K')
  })
})

describe('formatWhen', () => {
  // A fixed afternoon, so "today" and "yesterday" have room either side
  const now = new Date(2026, 11, 12, 15, 30, 0).getTime()
  const time = (date: Date) =>
    new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(date)

  it('counts seconds, then minutes', () => {
    expect(formatWhen(now, now)).toBe('0s ago')
    expect(formatWhen(now - 12_000, now)).toBe('12s ago')
    expect(formatWhen(now - 59_999, now)).toBe('59s ago')
    expect(formatWhen(now - 60_000, now)).toBe('1 min ago')
    expect(formatWhen(now - 59 * 60_000, now)).toBe('59 min ago')
  })

  it('says today or yesterday with the time after an hour', () => {
    const morning = new Date(2026, 11, 12, 9, 5)
    expect(formatWhen(morning.getTime(), now)).toBe(`today at ${time(morning)}`)
    const lastNight = new Date(2026, 11, 11, 23, 40)
    expect(formatWhen(lastNight.getTime(), now)).toBe(`yesterday at ${time(lastNight)}`)
  })

  it('gives the full date for anything older', () => {
    const earlier = new Date(2026, 11, 3, 18, 20)
    expect(formatWhen(earlier.getTime(), now)).toMatch(/^on .*2026/)
  })

  it('treats a time slightly in the future as just now', () => {
    expect(formatWhen(now + 5_000, now)).toBe('0s ago')
  })
})

describe('formatTook', () => {
  it('says how long a search took, briefly', () => {
    expect(formatTook(400)).toBe('in under 1s')
    expect(formatTook(12_900)).toBe('in 12s')
    expect(formatTook(10 * 60_000 + 30_000)).toBe('in 10 min')
    expect(formatTook(2 * 3_600_000)).toBe('in 2 h')
    expect(formatTook(2 * 3_600_000 + 5 * 60_000)).toBe('in 2 h 5 min')
    expect(formatTook(3 * 86_400_000 + 4 * 3_600_000)).toBe('in 3 d 4 h')
  })
})

describe('formatEstimate', () => {
  it('rounds an expected wait the way people say it', () => {
    expect(formatEstimate(0.1)).toBe('under 1 s')
    expect(formatEstimate(26.8)).toBe('27 s')
    expect(formatEstimate(240)).toBe('4 min')
    expect(formatEstimate(2 * 3600)).toBe('2 h')
    expect(formatEstimate(86_400)).toBe('1 day')
    expect(formatEstimate(20 * 86_400)).toBe('20 days')
    expect(formatEstimate(3 * 365 * 86_400)).toBe('3 years')
    expect(formatEstimate(1_234 * 365 * 86_400, 'en-US')).toBe('1.23K years')
  })
})
