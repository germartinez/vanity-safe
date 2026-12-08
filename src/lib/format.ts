// Numbers follow the browser's language: 1,234,567 in English, 1.234.567 in German.
// `locale` is only passed by tests; undefined means the browser's own
const formatters = new Map<string, Intl.NumberFormat>()
const numberFormat = (locale: string | undefined, options: Intl.NumberFormatOptions) => {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`
  let format = formatters.get(key)
  if (!format) {
    format = new Intl.NumberFormat(locale, options)
    formatters.set(key, format)
  }
  return format
}

/** A whole number with the browser's grouping: 1,234,567 or 1.234.567 */
export const formatNumber = (number: number, locale?: string): string =>
  numberFormat(locale, { maximumFractionDigits: 0 }).format(Math.floor(number))

/** Always hours, minutes and seconds: 0 -> "00:00:00", 3_725_000 -> "01:02:05" */
export const formatDuration = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
}

// K, M, B, T in every language. The browser's own compact format would say "9,63 mil"
// in Spanish, "2,45 Mio." in German, and "2617 M" for billions in Spanish
const COUNT_UNITS = ['', 'K', 'M', 'B', 'T']

/**
 * Two decimals and an uppercase unit, with the browser's decimal separator. Cut rather
 * than rounded, so a count never shows more than it has: 257.00, 9.63K, 2.45M, 2.61B in
 * English; 257,00 and 2,45M in Spanish or German
 */
export const formatCount = (number: number, locale?: string): string => {
  let value = Math.max(0, number)
  let unit = 0
  while (value >= 1000 && unit < COUNT_UNITS.length - 1) {
    value /= 1000
    unit++
  }
  const digits = numberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    roundingMode: 'trunc',
    useGrouping: false,
  }).format(value)
  return `${digits}${COUNT_UNITS[unit]}`
}

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0)

/**
 * When something happened, relative to `now`, to follow a verb like "Found":
 * "12s ago", "5 min ago", "today at 14:05", "yesterday at 09:30", "on 3 Dec 2026, 18:20"
 */
/**
 * An expected wait, rounded the way people say it: "under 1 s", "27 s", "4 min",
 * "2 h", "20 days", "3 years", "1.2K years"
 */
export const formatEstimate = (seconds: number, locale?: string): string => {
  if (seconds < 1) return 'under 1 s'
  if (seconds < 60) return `${Math.round(seconds)} s`
  const minutes = seconds / 60
  if (minutes < 60) return `${Math.round(minutes)} min`
  const hours = minutes / 60
  if (hours < 24) return `${Math.round(hours)} h`
  const days = hours / 24
  if (days < 365) return `${Math.round(days)} ${Math.round(days) === 1 ? 'day' : 'days'}`
  const years = days / 365
  if (years < 1000) return `${Math.round(years)} ${Math.round(years) === 1 ? 'year' : 'years'}`
  return `${formatCount(years, locale).replace(/\.00|,00/, '')} years`
}

/** How long something took, short: "in under 1s", "in 12s", "in 10 min", "in 2 h 5 min", "in 3 d 4 h" */
export const formatTook = (ms: number): string => {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  if (seconds < 1) return 'in under 1s'
  if (seconds < 60) return `in ${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `in ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `in ${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`
  const days = Math.floor(hours / 24)
  return `in ${days} d${hours % 24 ? ` ${hours % 24} h` : ''}`
}

export const formatWhen = (time: number, now = Date.now()): string => {
  const seconds = Math.max(0, Math.floor((now - time) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const today = startOfDay(now)
  if (time >= today) return `today at ${timeFormat.format(time)}`
  // The day before today's midnight, so clock changes don't shift it
  if (time >= startOfDay(today - 1)) return `yesterday at ${timeFormat.format(time)}`
  return `on ${dateTimeFormat.format(time)}`
}
