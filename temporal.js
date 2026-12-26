import { derive } from './core.js'
import { daysInMonth } from './lib/calendar.js'
import { compareDurations, formatDuration, orderDurations, parseDuration } from './lib/durationValues.js'
import * as ns from './lib/namespaces.js'
import { compareTemporal, formatTemporal, fromDate, orderTemporal, parseTemporal, toDate } from './lib/temporalValues.js'

const dateTimePattern = /^(-?([1-9][0-9]{3,}|0[0-9]{3})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T(([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]+)?|(24:00:00(\.0+)?))(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/
const timePattern = /^((([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]+)?|(24:00:00(\.0+)?))(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/
const datePattern = /^(-?([1-9][0-9]{3,}|0[0-9]{3})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/
const gYearMonthPattern = /^(-?([1-9][0-9]{3,}|0[0-9]{3})-(0[1-9]|1[0-2])(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/
const gYearPattern = /^(-?([1-9][0-9]{3,}|0[0-9]{3})(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/
const gMonthDayPattern = /^(--(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/
const gDayPattern = /^(---(0[1-9]|[12][0-9]|3[01])(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/
const gMonthPattern = /^(--(0[1-9]|1[0-2])(Z|(\+|-)((0[0-9]|1[0-3]):[0-5][0-9]|14:00))?)$/

const durationPattern = /^(-?P((([0-9]+Y([0-9]+M)?([0-9]+D)?|([0-9]+M)([0-9]+D)?|([0-9]+D))(T(([0-9]+H)([0-9]+M)?([0-9]+(\.[0-9]+)?S)?|([0-9]+M)([0-9]+(\.[0-9]+)?S)?|([0-9]+(\.[0-9]+)?S)))?)|(T(([0-9]+H)([0-9]+M)?([0-9]+(\.[0-9]+)?S)?|([0-9]+M)([0-9]+(\.[0-9]+)?S)?|([0-9]+(\.[0-9]+)?S)))))$/
const yearMonthDurationPattern = /^([^DT]*)$/
const dayTimeDurationPattern = /^([^YM]*[DT].*)$/
const dateTimeStampPattern = /^(.*(Z|(\+|-)[0-9][0-9]:[0-9][0-9]))$/

/**
 * Creates a pattern constraint.
 *
 * @param {RegExp} value
 * @returns {import('./core.js').Constraint}
 */
function pattern (value) {
  return { type: 'pattern', pattern: value }
}

/**
 * The patterns allow 31 days in every month, a date without a year may be the 29th of February.
 *
 * @param {RegExp} layout with the groups month and day, and optional year
 * @returns {import('./core.js').Constraint}
 */
function dayOfMonth (layout) {
  return {
    type: 'custom',
    name: 'dayOfMonth',
    check: lexical => {
      const { year = '2000', month, day } = layout.exec(lexical).groups

      return BigInt(day) <= daysInMonth(BigInt(year), BigInt(month))
    }
  }
}

const dateLayout = /^(?<year>-?\d+)-(?<month>\d\d)-(?<day>\d\d)/
const monthDayLayout = /^--(?<month>\d\d)-(?<day>\d\d)/

/**
 * Creates a date or time datatype, each with its own value space.
 *
 * @param {string} type local name of the datatype
 * @param {RegExp} valuePattern
 * @param {Object} [options]
 * @param {import('./core.js').Constraint[]} [options.constraints]
 * @param {boolean} [options.date] the JavaScript value is a Date instead of the lexical form
 * @param {boolean} [options.stringValue] fromValue accepts a lexical form
 * @returns {import('./core.js').Datatype}
 */
function temporalType (type, valuePattern, { constraints = [], date = false, stringValue = false } = {}) {
  const definition = {
    iri: ns.xsd(type),
    space: { name: type, compare: compareTemporal, order: orderTemporal },
    constraints: [pattern(valuePattern), ...constraints],
    parse: lexical => parseTemporal(type, lexical),
    format: formatTemporal,
    toValue: date ? toDate : ({ lexical }) => lexical,
    fromValue: value => {
      if (value instanceof Date) {
        return fromDate(type, value)
      }

      const valid = stringValue && typeof value === 'string' && valuePattern.test(value)

      return valid ? parseTemporal(type, value) : null
    }
  }

  return definition
}

/** xsd:dateTime */
const dateTime = temporalType('dateTime', dateTimePattern, { constraints: [dayOfMonth(dateLayout)], date: true })
/** xsd:dateTimeStamp */
const dateTimeStamp = derive(dateTime, {
  iri: ns.xsd('dateTimeStamp'),
  constraints: [pattern(dateTimeStampPattern)]
})
/** xsd:date */
const date = temporalType('date', datePattern, { constraints: [dayOfMonth(dateLayout)], date: true })
/** xsd:time */
const time = temporalType('time', timePattern, { stringValue: true })
/** xsd:gYearMonth */
const gYearMonth = temporalType('gYearMonth', gYearMonthPattern, { date: true })
/** xsd:gYear */
const gYear = temporalType('gYear', gYearPattern, { date: true })
/** xsd:gMonthDay */
const gMonthDay = temporalType('gMonthDay', gMonthDayPattern, {
  constraints: [dayOfMonth(monthDayLayout)],
  stringValue: true
})
/** xsd:gDay */
const gDay = temporalType('gDay', gDayPattern, { stringValue: true })
/** xsd:gMonth */
const gMonth = temporalType('gMonth', gMonthPattern, { stringValue: true })

/**
 * The value space shared by all durations.
 *
 * @type {import('./core.js').ValueSpace}
 */
const durationSpace = { name: 'duration', compare: compareDurations, order: orderDurations }

/**
 * Creates a duration datatype.
 *
 * @param {string} type local name of the datatype
 * @returns {import('./core.js').Datatype}
 */
function durationType (type) {
  return {
    iri: ns.xsd(type),
    space: durationSpace,
    constraints: [pattern(durationPattern)],
    parse: lexical => parseDuration(type, lexical),
    format: formatDuration,
    toValue: ({ lexical }) => lexical,
    fromValue: value => {
      return typeof value === 'string' && durationPattern.test(value) ? parseDuration(type, value) : null
    }
  }
}

/** xsd:duration */
const duration = durationType('duration')

/**
 * Creates a datatype derived from xsd:duration.
 *
 * @param {string} type local name of the datatype
 * @param {RegExp} typePattern restricts the parts of the duration
 * @returns {import('./core.js').Datatype}
 */
function durationSubtype (type, typePattern) {
  const { constraints, ...overrides } = durationType(type)

  return derive(duration, { ...overrides, constraints: [pattern(typePattern)] })
}

/** xsd:yearMonthDuration */
const yearMonthDuration = durationSubtype('yearMonthDuration', yearMonthDurationPattern)
/** xsd:dayTimeDuration */
const dayTimeDuration = durationSubtype('dayTimeDuration', dayTimeDurationPattern)

/** The date, time and duration datatypes. */
export default [
  dateTime,
  dateTimeStamp,
  date,
  time,
  gYearMonth,
  gYear,
  gMonthDay,
  gDay,
  gMonth,
  duration,
  yearMonthDuration,
  dayTimeDuration
]
