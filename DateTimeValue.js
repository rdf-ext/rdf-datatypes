// the parts of a value of one of the date and time datatypes, parts which the type doesn't have are null
import { compareTemporal, formatTemporal, offsetMinutes, toDate } from './lib/temporalValues.js'

const types = new Set(['dateTime', 'date', 'time', 'gYearMonth', 'gYear', 'gMonthDay', 'gDay', 'gMonth'])

// the types which are converted to a Date
const dateTypes = new Set(['dateTime', 'date', 'gYearMonth', 'gYear'])

/**
 * Converts a part of a value from string to number.
 *
 * @param {string} [value]
 * @returns {number|null} null without a value
 */
function toNumber (value) {
  return value === undefined ? null : Number(value)
}

/**
 * Formats a timezone offset as duration.
 *
 * @param {number} offset in minutes
 * @returns {string} the offset as xsd:dayTimeDuration
 */
function formatOffsetDuration (offset) {
  if (offset === 0) {
    return 'PT0S'
  }

  const hours = Math.trunc(Math.abs(offset) / 60)
  const minutes = Math.abs(offset) % 60

  return `${offset < 0 ? '-' : ''}PT${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}`
}

/**
 * An immutable value of one of the date and time datatypes. Parts which the type doesn't have are null.
 */
class DateTimeValue {
  #parsed

  /**
   * Wraps a parsed date or time value, use fromTerm to create one from a literal.
   *
   * @param {import('./lib/temporalValues.js').ParsedTemporal} parsed the value returned by parse of a date or time datatype
   */
  constructor (parsed) {
    this.#parsed = parsed
  }

  /**
   * The day of the month.
   *
   * @type {number|null}
   */
  get day () {
    return toNumber(this.#parsed.day)
  }

  /**
   * The hours from 0 to 23.
   *
   * @type {number|null}
   */
  get hours () {
    return toNumber(this.#parsed.hours)
  }

  /**
   * The minutes from 0 to 59.
   *
   * @type {number|null}
   */
  get minutes () {
    return toNumber(this.#parsed.minutes)
  }

  /**
   * The month from 1 to 12.
   *
   * @type {number|null}
   */
  get month () {
    return toNumber(this.#parsed.month)
  }

  /**
   * The seconds including the fraction.
   *
   * @type {string|null} the exact decimal
   */
  get seconds () {
    return this.#parsed.seconds ?? null
  }

  /**
   * The timezone.
   *
   * @type {string} as written, empty without timezone
   */
  get timezone () {
    return this.#parsed.tz || ''
  }

  /**
   * The timezone as duration.
   *
   * @type {string|null} the offset as xsd:dayTimeDuration, null without timezone
   */
  get timezoneDuration () {
    return this.timezone ? formatOffsetDuration(offsetMinutes(this.timezone)) : null
  }

  /**
   * The datatype of the value.
   *
   * @type {string} the local name of the datatype, like dateTime or gYear
   */
  get type () {
    return this.#parsed.type
  }

  /**
   * Like integers, the year is only a bigint if a number can't hold it.
   *
   * @type {number|bigint|null}
   */
  get year () {
    const year = toNumber(this.#parsed.year)

    return year === null || Number.isSafeInteger(year) ? year : BigInt(this.#parsed.year)
  }

  /**
   * Compares two values of the same type.
   *
   * @param {DateTimeValue} other
   * @returns {number|null} -1, 0, 1 or null if there is no order or the types differ
   * @throws {Error} if the other value is not a DateTimeValue
   */
  compare (other) {
    if (!(other instanceof DateTimeValue)) {
      throw new Error(`not a date or time value: ${other}`)
    }

    return this.type === other.type ? compareTemporal(this.#parsed, other.#parsed) : null
  }

  /**
   * Checks if two values are equal.
   *
   * @param {DateTimeValue} other
   * @returns {boolean}
   * @throws {Error} if the other value is not a DateTimeValue
   */
  equals (other) {
    return this.compare(other) === 0
  }

  /**
   * Converts to a JavaScript Date.
   *
   * @returns {Date|null} the start of the period, UTC without timezone, null outside of the range of Date
   */
  toDate () {
    return toDate(this.#parsed)
  }

  /**
   * Formats the value.
   *
   * @returns {string} the canonical lexical form
   */
  toString () {
    return formatTemporal(this.#parsed)
  }

  /**
   * Converts to a JavaScript value.
   *
   * @returns {Date|string|null} like toValue of the registry: a Date or the lexical form
   */
  toValue () {
    return dateTypes.has(this.type) ? this.toDate() : this.#parsed.lexical
  }

  /**
   * Creates a value from a literal.
   *
   * @param {import('./core.js').Registry} registry
   * @param {import('@rdfjs/types').Term} term
   * @returns {DateTimeValue|null} null if the term is not a valid date or time literal
   */
  static fromTerm (registry, term) {
    const parsed = registry.parse(term)

    return parsed !== null && types.has(parsed.type) ? new this(parsed) : null
  }
}

export default DateTimeValue
