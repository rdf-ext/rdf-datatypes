// parsed durations are { type, lexical, months, seconds }
import { daysFromDate } from './calendar.js'
import compareValues from './compareValues.js'
import Decimal from './Decimal.js'

/**
 * A parsed duration, split into months and seconds.
 *
 * @typedef {{type: string, lexical: string, months: bigint, seconds: Decimal}} ParsedDuration
 */

const layout = /^(-?)P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/

/**
 * Parses the lexical form of a duration.
 *
 * @param {string} type
 * @param {string} lexical must already be valid
 * @returns {ParsedDuration}
 */
function parseDuration (type, lexical) {
  const [, sign, years = 0, months = 0, days = 0, hours = 0, minutes = 0, seconds = '0'] = layout.exec(lexical)
  const factor = sign ? -1n : 1n
  const whole = BigInt(days) * 86400n + BigInt(hours) * 3600n + BigInt(minutes) * 60n
  const total = Decimal.parse(seconds).addInteger(whole)

  return {
    type,
    lexical,
    months: factor * (BigInt(years) * 12n + BigInt(months)),
    seconds: new Decimal(factor * total.n, total.scale)
  }
}

/**
 * Formats one part of a duration.
 *
 * @param {bigint} value
 * @param {string} unit
 * @returns {string} empty for zero
 */
function part (value, unit) {
  return value ? `${value}${unit}` : ''
}

/**
 * Formats a parsed duration.
 *
 * @param {ParsedDuration} parsed
 * @returns {string} the canonical lexical form
 */
function formatDuration ({ type, months, seconds }) {
  const negative = months < 0n || seconds.n < 0n
  const absMonths = months < 0n ? -months : months
  const n = seconds.n < 0n ? -seconds.n : seconds.n
  const factor = 10n ** BigInt(seconds.scale)
  const whole = n / factor
  const fraction = seconds.scale ? `.${String(n % factor).padStart(seconds.scale, '0')}` : ''
  const rest = whole % 60n || fraction ? `${whole % 60n}${fraction}S` : ''
  const clock = `${part(whole % 86400n / 3600n, 'H')}${part(whole % 3600n / 60n, 'M')}${rest}`
  const date = `${part(absMonths / 12n, 'Y')}${part(absMonths % 12n, 'M')}${part(whole / 86400n, 'D')}`
  const value = `${date}${clock ? `T${clock}` : ''}`

  if (!value) {
    return type === 'yearMonthDuration' ? 'P0M' : 'PT0S'
  }

  return `${negative ? '-' : ''}P${value}`
}

// the reference dates which XSD uses to define the partial order of durations
const references = [[1696n, 9n], [1697n, 2n], [1903n, 3n], [1903n, 7n]]

/**
 * Partial order as defined by XSD.
 *
 * @param {ParsedDuration} a
 * @param {ParsedDuration} b
 * @returns {number|null} null if it depends on the reference date
 */
function compareDurations (a, b) {
  const results = references.map(([year, month]) => {
    const [x, y] = [a, b].map(({ months, seconds }) => {
      return seconds.addInteger(daysFromDate(year, month + months, 1n) * 86400n)
    })

    return x.compare(y)
  })

  const [first] = results

  return results.every(result => compareValues(result, first) === 0) ? first : null
}

/**
 * Total order for sorting: the order at the first reference date, which agrees with compareDurations.
 *
 * @param {ParsedDuration} a
 * @param {ParsedDuration} b
 * @returns {number}
 */
function orderDurations (a, b) {
  const [[year, month]] = references
  const [x, y] = [a, b].map(({ months, seconds }) => seconds.addInteger(daysFromDate(year, month + months, 1n) * 86400n))

  return x.compare(y)
}

export {
  compareDurations,
  formatDuration,
  orderDurations,
  parseDuration
}
