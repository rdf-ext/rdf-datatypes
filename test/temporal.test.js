import { strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import { Registry } from '../core.js'
import { daysFromDate, isLeapYear } from '../lib/calendar.js'
import * as ns from '../lib/namespaces.js'
import temporal from '../temporal.js'
import { factory, literal } from './support/literal.js'

const registry = new Registry(temporal, { factory })
const isValid = (...args) => registry.isValid(literal(...args))
const toValue = (...args) => registry.toValue(literal(...args))
const toIso = (...args) => toValue(...args).toISOString()
const canonical = (value, type) => {
  const definition = registry.get(ns.xsd(type))

  return definition.format(registry.parse(literal(value, type)))
}
const compare = (a, b, type, otherType = type) => {
  return registry.get(ns.xsd(type)).space.compare(registry.parse(literal(a, type)), registry.parse(literal(b, otherType)))
}
const toLexical = (value, type) => registry.fromValue(value, { datatype: ns.xsd(type) })?.value ?? null

describe('temporal', () => {
  describe('calendar', () => {
    it('should count the days like Date', () => {
      for (const [year, month, day] of [[1970, 1, 1], [1969, 12, 31], [2000, 2, 29], [1600, 3, 1], [1, 1, 1], [-401, 12, 31]]) {
        const date = new Date(0)

        date.setUTCFullYear(year, month - 1, day)

        strictEqual(daysFromDate(BigInt(year), BigInt(month), BigInt(day)), BigInt(date.getTime() / 86400000))
      }
    })

    it('should detect leap years', () => {
      strictEqual(isLeapYear(2000n), true)
      strictEqual(isLeapYear(1900n), false)
      strictEqual(isLeapYear(0n), true)
      strictEqual(isLeapYear(-4n), true)
    })
  })

  describe('day of month', () => {
    it('should reject days which do not exist', () => {
      strictEqual(isValid('2024-02-29', 'date'), true)
      strictEqual(isValid('2023-02-29', 'date'), false)
      strictEqual(isValid('2024-04-31', 'date'), false)
      strictEqual(isValid('2024-02-30T00:00:00', 'dateTime'), false)
      strictEqual(isValid('2024-02-30T00:00:00Z', 'dateTimeStamp'), false)
      strictEqual(isValid('--02-29', 'gMonthDay'), true)
      strictEqual(isValid('--02-30', 'gMonthDay'), false)
      strictEqual(isValid('nonsense', 'date'), false)
    })
  })

  describe('toValue', () => {
    it('should return a Date for the start of the period', () => {
      strictEqual(toIso('2024-03-05T10:20:30.0405+01:00', 'dateTime'), '2024-03-05T09:20:30.040Z')
      strictEqual(toIso('2024-03-05T10:20:30.043-01:30', 'dateTime'), '2024-03-05T11:50:30.043Z')
      strictEqual(toIso('2024-03-05+01:00', 'date'), '2024-03-04T23:00:00.000Z')
      strictEqual(toIso('2024-03', 'gYearMonth'), '2024-03-01T00:00:00.000Z')
      strictEqual(toIso('0099', 'gYear'), '0099-01-01T00:00:00.000Z')
    })

    it('should return other types as string', () => {
      strictEqual(toValue('--02-29', 'gMonthDay'), '--02-29')
      strictEqual(toValue(' --02-29 ', 'gMonthDay'), null)
      strictEqual(toValue('24:00:00', 'time'), '24:00:00')
      strictEqual(toValue('PT36H', 'duration'), 'PT36H')
    })

    it('should return null if a Date can\'t hold the value', () => {
      strictEqual(toValue('300000', 'gYear'), null)
    })
  })

  describe('format', () => {
    it('should create canonical lexical forms', () => {
      strictEqual(canonical('2024-01-01T10:00:00.500+00:00', 'dateTime'), '2024-01-01T10:00:00.5Z')
      strictEqual(canonical('2024-01-01T10:00:10.000-00:00', 'dateTime'), '2024-01-01T10:00:10Z')
      strictEqual(canonical('2024-02-28T24:00:00', 'dateTime'), '2024-02-29T00:00:00')
      strictEqual(canonical('2024-12-31T24:00:00', 'dateTime'), '2025-01-01T00:00:00')
      strictEqual(canonical('24:00:00', 'time'), '00:00:00')
      strictEqual(canonical('-0001-01-01', 'date'), '-0001-01-01')
      strictEqual(canonical('2024-05+02:00', 'gYearMonth'), '2024-05+02:00')
      strictEqual(canonical('2024-05:00', 'gYear'), '2024-05:00')
      strictEqual(canonical('--02-29', 'gMonthDay'), '--02-29')
      strictEqual(canonical('---31', 'gDay'), '---31')
      strictEqual(canonical('--12', 'gMonth'), '--12')
    })

    it('should create canonical durations', () => {
      strictEqual(canonical('P14M', 'duration'), 'P1Y2M')
      strictEqual(canonical('-PT36H61M1.50S', 'duration'), '-P1DT13H1M1.5S')
      strictEqual(canonical('PT0.05S', 'dayTimeDuration'), 'PT0.05S')
      strictEqual(canonical('-P1M', 'yearMonthDuration'), '-P1M')
      strictEqual(canonical('P0Y', 'yearMonthDuration'), 'P0M')
      strictEqual(canonical('-P0D', 'duration'), 'PT0S')
      strictEqual(canonical('P1D', 'dayTimeDuration'), 'P1D')
    })
  })

  describe('compare', () => {
    it('should compare on the timeline', () => {
      strictEqual(compare('2024-01-01T01:00:00+01:00', '2024-01-01T00:00:00Z', 'dateTime'), 0)
      strictEqual(compare('2024-01-01T00:00:00.0000000001', '2024-01-01T00:00:00', 'dateTime'), 1)
      strictEqual(compare('300000-01-01', '300000-01-02', 'date'), -1)
      strictEqual(compare('2024-02', '2024-03', 'gYearMonth'), -1)
      strictEqual(compare('--02', '--03', 'gMonth'), -1)
      strictEqual(compare('23:00:00', '24:00:00', 'time'), 1)
    })

    it('should only compare with a single timezone if the order is certain', () => {
      strictEqual(compare('2024-01-01T00:00:00Z', '2024-01-01T14:00:00', 'dateTime'), null)
      strictEqual(compare('2024-01-01T00:00:00Z', '2024-01-01T14:00:01', 'dateTime'), -1)
      strictEqual(compare('2024-01-02T00:00:00', '2024-01-01T00:00:00Z', 'dateTime'), 1)
    })

    it('should order durations only if the order is certain', () => {
      strictEqual(compare('P1Y', 'P12M', 'duration'), 0)
      strictEqual(compare('P1M', 'P27D', 'duration'), 1)
      strictEqual(compare('P1M', 'P32D', 'duration'), -1)
      strictEqual(compare('P1M', 'P30D', 'duration'), null)
      strictEqual(compare('-P1M', 'PT0S', 'yearMonthDuration', 'dayTimeDuration'), -1)
    })
  })

  // the timeout of mocha fails this test if the runtime is quadratic
  it('should handle seconds with many zeros in the fraction', () => {
    const zeros = '0'.repeat(200000)
    const format = value => registry.toDateTime(literal(value, 'time')).toString()

    strictEqual(format('10:00:00.000'), '10:00:00')
    strictEqual(format('10:00:10.0500'), '10:00:10.05')
    strictEqual(format(`10:00:00.${zeros}1`), `10:00:00.${zeros}1`)
  })

  it('should cut off the fraction of a millisecond without rounding up', () => {
    for (const digits of [4, 10, 30]) {
      const value = `2024-12-31T23:59:59.${'9'.repeat(digits)}Z`

      strictEqual(toIso(value, 'dateTime'), '2024-12-31T23:59:59.999Z')
    }

    strictEqual(toIso('1969-12-31T23:59:59.0019Z', 'dateTime'), '1969-12-31T23:59:59.001Z')
  })

  describe('fromValue', () => {
    const value = new Date('2024-03-05T10:20:30.040Z')

    it('should use the UTC fields of a Date', () => {
      strictEqual(toLexical(value, 'dateTime'), '2024-03-05T10:20:30.04Z')
      strictEqual(toLexical(value, 'dateTimeStamp'), '2024-03-05T10:20:30.04Z')
      strictEqual(toLexical(value, 'date'), '2024-03-05')
      strictEqual(toLexical(value, 'time'), '10:20:30.04Z')
      strictEqual(toLexical(value, 'gYearMonth'), '2024-03')
      strictEqual(toLexical(value, 'gYear'), '2024')
      strictEqual(toLexical(value, 'gMonthDay'), '--03-05')
      strictEqual(toLexical(value, 'gDay'), '---05')
      strictEqual(toLexical(value, 'gMonth'), '--03')
    })

    it('should accept strings for types which are returned as string', () => {
      strictEqual(toLexical('---05', 'gDay'), '---05')
      strictEqual(toLexical('P1D', 'duration'), 'P1D')
      strictEqual(toLexical('P1D', 'dayTimeDuration'), 'P1D')
      strictEqual(toLexical('P1M', 'yearMonthDuration'), 'P1M')
    })

    it('should reject other values', () => {
      strictEqual(toLexical(new Date('x'), 'date'), null)
      strictEqual(toLexical('2024-01-01', 'date'), null)
      strictEqual(toLexical('x', 'gDay'), null)
      strictEqual(toLexical(1, 'gDay'), null)
      strictEqual(toLexical('x', 'duration'), null)
      strictEqual(toLexical(1, 'duration'), null)
      strictEqual(toLexical('--02-30', 'gMonthDay'), null)
    })
  })
})
