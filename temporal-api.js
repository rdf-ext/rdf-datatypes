// plugin which converts date and time datatypes from and to Temporal objects instead of Date and strings
import { Registry } from './core.js'
import * as ns from './lib/namespaces.js'
import { pad } from './lib/temporalValues.js'
import temporal from './temporal.js'

const builtins = new Registry(temporal)
const [
  date,
  dateTime,
  dateTimeStamp,
  dayTimeDuration,
  duration,
  gMonthDay,
  gYear,
  gYearMonth,
  time,
  yearMonthDuration
] = [
  'date',
  'dateTime',
  'dateTimeStamp',
  'dayTimeDuration',
  'duration',
  'gMonthDay',
  'gYear',
  'gYearMonth',
  'time',
  'yearMonthDuration'
].map(name => builtins.get(ns.xsd(name)))

/**
 * Temporal has nanoseconds, further digits are cut off.
 *
 * @param {string} seconds
 * @returns {{second: number, millisecond: number, microsecond: number, nanosecond: number}}
 */
function subSeconds (seconds) {
  const [second, fraction = ''] = seconds.split('.')
  const digits = fraction.padEnd(9, '0')

  return {
    second: Number(second),
    millisecond: Number(digits.slice(0, 3)),
    microsecond: Number(digits.slice(3, 6)),
    nanosecond: Number(digits.slice(6, 9))
  }
}

/**
 * The date fields of Temporal from a parsed value.
 *
 * @param {import('./lib/temporalValues.js').ParsedTemporal} parsed
 * @returns {{year: number, month: number, day: number}}
 */
function dateFields ({ year, month, day }) {
  return { year: Number(year), month: Number(month), day: Number(day) }
}

/**
 * The time fields of Temporal from a parsed value.
 *
 * @param {import('./lib/temporalValues.js').ParsedTemporal} parsed
 * @returns {Object} the time fields of Temporal
 */
function timeFields ({ hours, minutes, seconds }) {
  return { hour: Number(hours), minute: Number(minutes), ...subSeconds(seconds) }
}

/**
 * Converts a timezone of XSD for Temporal.
 *
 * @param {string} tz a XSD timezone
 * @returns {string} a Temporal time zone identifier
 */
function timeZone (tz) {
  if (tz === 'Z') {
    return 'UTC'
  }

  return tz === '-00:00' ? '+00:00' : tz
}

/**
 * Formats the date part of a lexical form.
 *
 * @param {{year: number, month: number, day: number}} value
 * @returns {string}
 */
function formatDate ({ year, month, day }) {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`
}

/**
 * Formats the time part of a lexical form.
 *
 * @param {any} value the time fields of a Temporal object
 * @returns {string}
 */
function formatTime ({ hour, minute, second, millisecond, microsecond, nanosecond }) {
  const fraction = `${pad(millisecond, 3)}${pad(microsecond, 3)}${pad(nanosecond, 3)}`

  return `${pad(hour)}:${pad(minute)}:${pad(second)}.${fraction}`
}

/**
 * XSD offsets have no seconds, which old local mean time zones may have.
 *
 * @param {string} offset
 * @returns {string|null}
 */
function validOffset (offset) {
  return offset.length === 6 ? offset : null
}

const reject = { overflow: 'reject' }

/**
 * Plugin which converts date and time datatypes from and to Temporal objects instead of Date and strings.
 *
 * @param {any} [Temporal] the Temporal namespace, required if the engine has none
 * @returns {Array<import('./core.js').Datatype>}
 * @throws {Error} without Temporal
 */
function temporalApi (Temporal = globalThis.Temporal) {
  if (!Temporal) {
    throw new Error('this engine has no Temporal support, a polyfill must be given as argument')
  }

  /**
   * Creates a date and time in a timezone.
   *
   * @param {Object} fields
   * @param {string} tz a XSD timezone
   * @returns {Object} a Temporal.ZonedDateTime
   */
  const zoned = (fields, tz) => Temporal.PlainDateTime.from(fields, reject).toZonedDateTime(timeZone(tz))
  /**
   * Checks the calendar, XSD only has the ISO calendar.
   *
   * @param {any} value a Temporal object
   * @returns {boolean} whether it uses the ISO calendar
   */
  const isIso = value => value.calendarId === 'iso8601'

  /**
   * Creates a copy of a datatype with conversions from and to Temporal.
   *
   * @param {import('./core.js').Datatype} definition
   * @param {Object} conversion
   * @param {(parsed: any) => any} conversion.toTemporal gets the parsed value
   * @param {(value: any) => (string|null|undefined)} conversion.fromTemporal returns a lexical form, null if the value
   * can't be converted, or undefined if it's not handled
   * @returns {import('./core.js').Datatype}
   */
  function override (definition, { toTemporal, fromTemporal }) {
    return {
      ...definition,
      toValue: parsed => {
        // null if Temporal can't represent the value
        try {
          return toTemporal(parsed)
        } catch (err) {
          return null
        }
      },
      fromValue: value => {
        const lexical = fromTemporal(value)

        if (lexical === undefined) {
          return definition.fromValue(value)
        }

        // the constraints are checked by the caller
        return lexical === null ? null : definition.parse(lexical)
      }
    }
  }

  /**
   * Converts a Temporal object with date and time to a lexical form.
   *
   * @param {*} value
   * @returns {string|null|undefined} the lexical form, see override
   */
  function fromDateTime (value) {
    if (value instanceof Temporal.PlainDateTime) {
      const iso = value.withCalendar('iso8601')

      return `${formatDate(iso)}T${formatTime(iso)}`
    }

    if (value instanceof Temporal.Instant) {
      return fromDateTime(value.toZonedDateTimeISO('UTC'))
    }

    if (value instanceof Temporal.ZonedDateTime) {
      const iso = value.withCalendar('iso8601')
      const offset = validOffset(iso.offset)

      return offset && `${formatDate(iso)}T${formatTime(iso)}${offset}`
    }
  }

  const dateTimeConversion = {
    toTemporal: parsed => {
      const fields = { ...dateFields(parsed), ...timeFields(parsed) }

      return parsed.tz ? zoned(fields, parsed.tz) : Temporal.PlainDateTime.from(fields, reject)
    },
    fromTemporal: fromDateTime
  }

  const dateConversion = {
    // a date with a timezone is the start of the day in that timezone
    toTemporal: parsed => {
      return parsed.tz ? zoned(dateFields(parsed), parsed.tz) : Temporal.PlainDate.from(dateFields(parsed), reject)
    },
    fromTemporal: value => {
      if (value instanceof Temporal.PlainDate) {
        return formatDate(value.withCalendar('iso8601'))
      }

      if (value instanceof Temporal.ZonedDateTime) {
        const iso = value.withCalendar('iso8601')
        const offset = validOffset(iso.offset)

        return offset && `${formatDate(iso)}${offset}`
      }
    }
  }

  // for the following types Temporal has no type with timezone, so the lexical form is kept
  const timeConversion = {
    toTemporal: parsed => parsed.tz ? parsed.lexical : Temporal.PlainTime.from(timeFields(parsed), reject),
    fromTemporal: value => value instanceof Temporal.PlainTime ? formatTime(value) : undefined
  }

  /**
   * For types where toTemporal may return the lexical form and the built-in only accepts Date.
   *
   * @param {import('./core.js').Datatype} definition
   * @param {*} value
   * @returns {string|undefined}
   */
  const fromLexical = ({ constraints }, value) => {
    return typeof value === 'string' && constraints[0].pattern.test(value) ? value : undefined
  }

  const gYearMonthConversion = {
    toTemporal: ({ year, month, tz, lexical }) => {
      return tz ? lexical : Temporal.PlainYearMonth.from({ year: Number(year), month: Number(month) }, reject)
    },
    fromTemporal: value => {
      if (value instanceof Temporal.PlainYearMonth) {
        return isIso(value) ? `${pad(value.year, 4)}-${pad(value.month)}` : null
      }

      return fromLexical(gYearMonth, value)
    }
  }

  const gMonthDayConversion = {
    toTemporal: ({ month, day, tz, lexical }) => {
      const fields = { monthCode: `M${month}`, day: Number(day) }

      return tz ? lexical : Temporal.PlainMonthDay.from(fields, reject)
    },
    fromTemporal: value => {
      if (value instanceof Temporal.PlainMonthDay) {
        return isIso(value) ? `--${value.monthCode.slice(1)}-${pad(value.day)}` : null
      }
    }
  }

  // there is no type for a year, and a Date would be inconsistent with the other types
  const gYearConversion = {
    toTemporal: ({ lexical }) => lexical,
    fromTemporal: value => fromLexical(gYear, value)
  }

  /**
   * The conversion of a duration datatype.
   *
   * @param {string} zero the lexical form of an empty duration
   * @returns {Object} the conversion, see override
   */
  const durationConversion = zero => ({
    toTemporal: ({ lexical }) => Temporal.Duration.from(lexical.replace(/(\.\d{9})\d+/, '$1')),
    fromTemporal: value => {
      if (value instanceof Temporal.Duration) {
        // XSD durations have no weeks
        const lexical = value.with({ weeks: 0, days: value.days + value.weeks * 7 }).toString()

        return value.blank ? zero : lexical
      }
    }
  })

  return [
    override(dateTime, dateTimeConversion),
    override(dateTimeStamp, dateTimeConversion),
    override(date, dateConversion),
    override(time, timeConversion),
    override(gYearMonth, gYearMonthConversion),
    override(gYear, gYearConversion),
    override(gMonthDay, gMonthDayConversion),
    override(duration, durationConversion('PT0S')),
    override(yearMonthDuration, durationConversion('P0M')),
    override(dayTimeDuration, durationConversion('PT0S'))
  ]
}

export default temporalApi
