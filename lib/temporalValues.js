// parsing, formatting and ordering of the date and time datatypes
import { daysFromDate, daysInMonth } from './calendar.js'
import Decimal from './Decimal.js'

/**
 * A parsed date or time value. The parts are strings, tz is undefined without timezone.
 *
 * @typedef {Object} ParsedTemporal
 * @property {string} type
 * @property {string} [lexical]
 * @property {string} [year]
 * @property {string} [month]
 * @property {string} [day]
 * @property {string} [hours]
 * @property {string} [minutes]
 * @property {string} [seconds]
 * @property {string} [tz]
 */

const fields = {
  dateTime: ['year', 'month', 'day', 'hours', 'minutes', 'seconds'],
  date: ['year', 'month', 'day'],
  time: ['hours', 'minutes', 'seconds'],
  gYearMonth: ['year', 'month'],
  gYear: ['year'],
  gMonthDay: ['month', 'day'],
  gDay: ['day'],
  gMonth: ['month']
}

const year = '(-?\\d+)'
const two = '(\\d\\d)'
const time = `${two}:${two}:(\\d\\d(?:\\.\\d+)?)`

const layouts = Object.fromEntries(Object.entries({
  dateTime: `${year}-${two}-${two}T${time}`,
  date: `${year}-${two}-${two}`,
  time,
  gYearMonth: `${year}-${two}`,
  gYear: year,
  gMonthDay: `--${two}-${two}`,
  gDay: `---${two}`,
  gMonth: `--${two}`
}).map(([type, layout]) => [type, new RegExp(`^${layout}(Z|[+-]\\d\\d:\\d\\d)?$`)]))

/**
 * Adds leading zeros, the sign stays in front.
 *
 * @param {number|bigint} value
 * @param {number} [length] minimum number of digits
 * @returns {string}
 */
function pad (value, length = 2) {
  const digits = String(value < 0 ? -value : value).padStart(length, '0')

  return value < 0 ? `-${digits}` : digits
}

/**
 * 24:00:00 is the first instant of the next day.
 *
 * @param {ParsedTemporal} parsed is changed
 */
function normalizeEndOfDay (parsed) {
  parsed.hours = '00'

  if (parsed.type === 'dateTime') {
    let y = BigInt(parsed.year)
    let month = BigInt(parsed.month)
    let day = BigInt(parsed.day) + 1n

    if (day > daysInMonth(y, month)) {
      day = 1n
      month++
    }

    if (month > 12n) {
      month = 1n
      y++
    }

    Object.assign(parsed, { year: pad(y, 4), month: pad(month), day: pad(day) })
  }
}

/**
 * Splits the lexical form of a date or time value into its parts.
 *
 * @param {string} type
 * @param {string} lexical must already be valid
 * @returns {ParsedTemporal}
 */
function parseTemporal (type, lexical) {
  const match = layouts[type].exec(lexical)
  const parsed = { type, lexical, tz: match[match.length - 1] }

  fields[type].forEach((field, index) => {
    parsed[field] = match[index + 1]
  })

  if (parsed.hours === '24') {
    normalizeEndOfDay(parsed)
  }

  return parsed
}

/**
 * Formats the seconds canonically.
 *
 * @param {string} seconds
 * @returns {string} without trailing zeros of the fraction
 */
function formatSeconds (seconds) {
  // the lookbehind keeps the runtime linear for long runs of zeros
  return seconds.includes('.') ? seconds.replace(/(?<!0)0+$/, '').replace(/\.$/, '') : seconds
}

/**
 * Formats a parsed date or time value.
 *
 * @param {ParsedTemporal} parsed
 * @returns {string} the canonical lexical form
 */
function formatTemporal (parsed) {
  const { type, year, month, day, hours, minutes, seconds, tz } = parsed
  /**
   * Formats the date part.
   *
   * @returns {string}
   */
  const date = () => `${pad(BigInt(year), 4)}-${month}-${day}`
  /**
   * Formats the time part.
   *
   * @returns {string}
   */
  const clock = () => `${hours}:${minutes}:${formatSeconds(seconds)}`

  const value = {
    dateTime: () => `${date()}T${clock()}`,
    date,
    time: clock,
    gYearMonth: () => `${pad(BigInt(year), 4)}-${month}`,
    gYear: () => pad(BigInt(year), 4),
    gMonthDay: () => `--${month}-${day}`,
    gDay: () => `---${day}`,
    gMonth: () => `--${month}`
  }[type]()

  const zone = tz === '+00:00' || tz === '-00:00' ? 'Z' : tz || ''

  return `${value}${zone}`
}

/**
 * Converts a timezone to minutes.
 *
 * @param {string} [tz]
 * @returns {number} the offset in minutes, 0 without timezone
 */
function offsetMinutes (tz) {
  if (!tz || tz === 'Z') {
    return 0
  }

  const [hours, minutes] = tz.slice(1).split(':').map(Number)

  return (tz.startsWith('-') ? -1 : 1) * (hours * 60 + minutes)
}

/**
 * Missing fields are filled as defined by XSD.
 *
 * @param {ParsedTemporal} parsed
 * @returns {import('./Decimal.js').default} seconds on the timeline
 */
function timeline (parsed) {
  const y = BigInt(parsed.year ?? 1972)
  const month = BigInt(parsed.month ?? 12)
  const day = parsed.day === undefined ? daysInMonth(y, month) : BigInt(parsed.day)
  const seconds = BigInt(parsed.hours ?? 0) * 3600n +
    BigInt(Number(parsed.minutes ?? 0) - offsetMinutes(parsed.tz)) * 60n

  return Decimal.parse(parsed.seconds ?? '0').addInteger(daysFromDate(y, month, day) * 86400n + seconds)
}

const maxOffset = 14n * 3600n

/**
 * Partial order as defined by XSD.
 *
 * @param {ParsedTemporal} a
 * @param {ParsedTemporal} b
 * @returns {number|null} null if only one has a timezone and the difference is not larger than any offset
 */
function compareTemporal (a, b) {
  const x = timeline(a)
  const y = timeline(b)

  // only one timezone: the order is only known if the difference is larger than any offset
  if (Boolean(a.tz) !== Boolean(b.tz)) {
    if (x.addInteger(maxOffset).compare(y) < 0) {
      return -1
    }

    return x.addInteger(-maxOffset).compare(y) > 0 ? 1 : null
  }

  return x.compare(y)
}

/**
 * Total order for sorting: a missing timezone is handled as UTC, which agrees with compareTemporal.
 *
 * @param {ParsedTemporal} a
 * @param {ParsedTemporal} b
 * @returns {number}
 */
function orderTemporal (a, b) {
  return timeline(a).compare(timeline(b))
}

/**
 * Converts a parsed value to a JavaScript Date.
 *
 * @param {ParsedTemporal} parsed
 * @returns {Date|null} the start of the period, UTC without timezone, null outside of the range of Date
 */
function toDate (parsed) {
  /** Formats the date part. */
  const date = new Date(0)
  // the milliseconds are taken from the string, a number would round many digits up to the next second
  const [seconds, fraction = ''] = (parsed.seconds ?? '0').split('.')

  date.setUTCFullYear(Number(parsed.year), Number(parsed.month ?? 1) - 1, Number(parsed.day ?? 1))
  date.setUTCHours(
    Number(parsed.hours ?? 0),
    Number(parsed.minutes ?? 0) - offsetMinutes(parsed.tz),
    Number(seconds),
    Number(fraction.padEnd(3, '0').slice(0, 3))
  )

  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * Converts a JavaScript Date to a parsed value.
 *
 * @param {string} type
 * @param {Date} date
 * @returns {ParsedTemporal|null} from the UTC fields, null for an invalid Date
 */
function fromDate (type, date) {
  if (Number.isNaN(date.getTime())) {
    return null
  }

  const all = {
    year: pad(date.getUTCFullYear(), 4),
    month: pad(date.getUTCMonth() + 1),
    day: pad(date.getUTCDate()),
    hours: pad(date.getUTCHours()),
    minutes: pad(date.getUTCMinutes()),
    seconds: `${pad(date.getUTCSeconds())}.${pad(date.getUTCMilliseconds(), 3)}`
  }

  const parsed = { type, tz: type === 'dateTime' || type === 'time' ? 'Z' : undefined }

  for (const field of fields[type]) {
    parsed[field] = all[field]
  }

  return parsed
}

export {
  compareTemporal,
  formatTemporal,
  fromDate,
  offsetMinutes,
  orderTemporal,
  pad,
  parseTemporal,
  toDate
}
