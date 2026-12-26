import { deepStrictEqual, strictEqual, throws } from 'node:assert'
import { describe, it } from 'mocha'
import DateTimeValue from '../DateTimeValue.js'
import datatypes from '../index.js'
import * as ns from '../lib/namespaces.js'
import { factory, literal } from './support/literal.js'

const value = (lexical, type = 'dateTime') => datatypes.toDateTime(literal(lexical, type))

describe('DateTimeValue', () => {
  it('should have the parts of the value', () => {
    const result = value('2024-12-31T24:00:00-05:30')

    strictEqual(result instanceof DateTimeValue, true)
    strictEqual(result.type, 'dateTime')
    strictEqual(result.year, 2025)
    strictEqual(result.month, 1)
    strictEqual(result.day, 1)
    strictEqual(result.hours, 0)
    strictEqual(result.minutes, 0)
    strictEqual(result.seconds, '00')
    strictEqual(result.timezone, '-05:30')
    strictEqual(result.timezoneDuration, '-PT5H30M')
  })

  it('should be read-only', () => {
    throws(() => {
      value('2024', 'gYear').year = 2030
    }, TypeError)
  })

  it('should use null for parts which the type doesn\'t have', () => {
    const result = value('10:00:05.50', 'time')

    strictEqual(result.year, null)
    strictEqual(result.month, null)
    strictEqual(result.seconds, '05.50')
    strictEqual(result.timezone, '')
    strictEqual(result.timezoneDuration, null)
    strictEqual(value('--02', 'gMonth').hours, null)
    strictEqual(value('--02', 'gMonth').seconds, null)
  })

  it('should format timezone offsets', () => {
    strictEqual(value('2024Z', 'gYear').timezoneDuration, 'PT0S')
    strictEqual(value('2024+02:00', 'gYear').timezoneDuration, 'PT2H')
    strictEqual(value('2024+00:30', 'gYear').timezoneDuration, 'PT30M')
  })

  it('should use a bigint for huge years', () => {
    strictEqual(value('99999999999999999999', 'gYear').year, 99999999999999999999n)
  })

  it('should return null for other terms', () => {
    strictEqual(value('2024-02-30', 'date'), null)
    strictEqual(value('1', 'integer'), null)
    strictEqual(value('a', 'string'), null)
    strictEqual(value('P1D', 'duration'), null)
    strictEqual(datatypes.toDateTime(factory.namedNode('a')), null)
  })

  it('should convert to Date', () => {
    strictEqual(value('1970-01-02', 'date').toDate().getTime(), 86400000)
    strictEqual(value('999999999', 'gYear').toDate(), null)
  })

  it('should have the same value as toValue of the registry', () => {
    const literals = [
      ['2024-01-01T24:00:00', 'dateTime'],
      ['2024-01-01T00:00:00Z', 'dateTimeStamp'],
      ['2024-01-01', 'date'],
      ['24:00:00', 'time'],
      ['2024-01', 'gYearMonth'],
      ['2024', 'gYear'],
      ['--01-01', 'gMonthDay'],
      ['---01', 'gDay'],
      ['--01', 'gMonth'],
      ['999999999', 'gYear']
    ]

    for (const [lexical, type] of literals) {
      deepStrictEqual(value(lexical, type).toValue(), datatypes.toValue(literal(lexical, type)), type)
    }
  })

  it('should compare values of the same type', () => {
    strictEqual(value('2024-01-01', 'date').compare(value('2024-01-02', 'date')), -1)
    strictEqual(value('2024-01-01T01:00:00+01:00').equals(value('2024-01-01T00:00:00Z')), true)
    strictEqual(value('2024', 'gYear').compare(value('2024-01-01', 'date')), null)
    throws(() => value('2024', 'gYear').compare(1), /not a date or time value/)
  })

  it('should be converted back to a literal of the same type', () => {
    const term = datatypes.fromValue(value('2024-01-01T00:00:00.500+00:00'))

    strictEqual(term.value, '2024-01-01T00:00:00.5Z')
    strictEqual(term.datatype.value, ns.xsd('dateTime'))
    strictEqual(datatypes.fromValue(value('2024', 'gYear'), { datatype: ns.xsd('gYear') }).value, '2024')
    strictEqual(datatypes.fromValue(value('2024', 'gYear'), { datatype: ns.xsd('date') }), null)
    strictEqual(datatypes.fromValue(value('2024-01-01T00:00:00'), { datatype: ns.xsd('dateTimeStamp') }), null)
  })
})
