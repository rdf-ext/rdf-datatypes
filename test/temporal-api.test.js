import { strictEqual, throws } from 'node:assert'
import { Temporal } from '@js-temporal/polyfill'
import { describe, it } from 'mocha'
import datatypes from '../index.js'
import * as ns from '../lib/namespaces.js'
import temporalApi from '../temporal-api.js'
import { literal } from './support/literal.js'

const registry = datatypes.extend(temporalApi(Temporal))
const toValue = (...args) => registry.toValue(literal(...args))
const toLexical = (value, type) => registry.fromValue(value, { datatype: ns.xsd(type) })?.value ?? null

function check (lexical, type, Type, expected = lexical) {
  const value = toValue(lexical, type)

  strictEqual(value.constructor, Type, `${type} ${lexical}`)
  strictEqual(toLexical(value, type), expected)
}

describe('temporal-api', () => {
  it('should require Temporal', () => {
    throws(() => temporalApi(null), /no Temporal support/)
  })

  it('should use the Temporal of the engine by default', () => {
    if (globalThis.Temporal) {
      strictEqual(temporalApi().length, 10)
    } else {
      throws(() => temporalApi(), /no Temporal support/)
    }
  })

  it('should not change the built-ins', () => {
    strictEqual(datatypes.toValue(literal('2024-01-01', 'date')).constructor, Date)
  })

  it('should convert dateTime with and without timezone', () => {
    check('2024-03-05T10:20:30.123456789', 'dateTime', Temporal.PlainDateTime)
    check('2024-03-05T10:20:30+01:00', 'dateTime', Temporal.ZonedDateTime)
    check('2024-03-05T10:20:30Z', 'dateTimeStamp', Temporal.ZonedDateTime, '2024-03-05T10:20:30Z')
    check('-0001-03-05T10:20:30-00:00', 'dateTime', Temporal.ZonedDateTime, '-0001-03-05T10:20:30Z')
    check('10000-03-05T24:00:00', 'dateTime', Temporal.PlainDateTime, '10000-03-06T00:00:00')
  })

  it('should cut off digits after nanoseconds', () => {
    strictEqual(toValue('2024-03-05T10:20:30.1234567899', 'dateTime').nanosecond, 789)
    strictEqual(toValue('PT0.1234567899S', 'duration').nanoseconds, 789)
  })

  it('should convert Instant and reject offsets with seconds', () => {
    strictEqual(toLexical(Temporal.Instant.from('2024-03-05T10:20:30Z'), 'dateTime'), '2024-03-05T10:20:30Z')

    const localMeanTime = Temporal.PlainDateTime.from('1800-01-01T00:00').toZonedDateTime('Europe/Vienna')

    strictEqual(toLexical(localMeanTime, 'dateTime'), null)
    strictEqual(toLexical(localMeanTime, 'date'), null)
  })

  it('should require a timezone for dateTimeStamp', () => {
    strictEqual(toLexical(Temporal.PlainDateTime.from('2024-01-01T00:00'), 'dateTimeStamp'), null)
  })

  it('should convert dates, times and partial dates', () => {
    check('2024-03-05', 'date', Temporal.PlainDate)
    check('2024-03-05+01:00', 'date', Temporal.ZonedDateTime)
    check('10:20:30.5', 'time', Temporal.PlainTime)
    check('2024-03', 'gYearMonth', Temporal.PlainYearMonth)
    check('--02-29', 'gMonthDay', Temporal.PlainMonthDay)
  })

  it('should keep the lexical form if there is no matching type', () => {
    for (const [lexical, type] of [
      ['10:20:30Z', 'time'],
      ['2024-03Z', 'gYearMonth'],
      ['--03-05Z', 'gMonthDay'],
      ['2024', 'gYear'],
      ['---05', 'gDay']
    ]) {
      strictEqual(toValue(lexical, type), lexical)
      strictEqual(toLexical(lexical, type), lexical)
    }
  })

  it('should reject strings which don\'t match', () => {
    strictEqual(toLexical('x', 'gYear'), null)
    strictEqual(toLexical(1, 'gYearMonth'), null)
    strictEqual(toLexical('x', 'gYearMonth'), null)
  })

  it('should reject other calendars for partial dates', () => {
    const value = Temporal.PlainDate.from('2024-03-05').withCalendar('gregory')

    strictEqual(toLexical(value.toPlainYearMonth(), 'gYearMonth'), null)
    strictEqual(toLexical(value.toPlainMonthDay(), 'gMonthDay'), null)
    strictEqual(toLexical(value, 'date'), '2024-03-05')
  })

  it('should convert durations', () => {
    check('P1Y2M3DT4H5M6.7S', 'duration', Temporal.Duration)
    check('-PT36H', 'dayTimeDuration', Temporal.Duration, '-P1DT12H')
    check('P0Y', 'yearMonthDuration', Temporal.Duration, 'P0M')
    check('P0D', 'duration', Temporal.Duration, 'PT0S')
    strictEqual(toLexical(Temporal.Duration.from('P2W1D'), 'duration'), 'P15D')
    strictEqual(toLexical(Temporal.Duration.from('P1D'), 'yearMonthDuration'), null)
  })

  it('should still accept the values of the built-ins', () => {
    strictEqual(toLexical(new Date(0), 'dateTime'), '1970-01-01T00:00:00Z')
    strictEqual(toLexical('P1D', 'duration'), 'P1D')
  })

  it('should return null for values outside of the range of Temporal', () => {
    strictEqual(toValue('300000-01-01', 'date'), null)
  })
})
