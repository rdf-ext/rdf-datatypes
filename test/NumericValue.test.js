import { strictEqual, throws } from 'node:assert'
import { describe, it } from 'mocha'
import ArithmeticValue from '../ArithmeticValue.js'
import { Registry } from '../core.js'
import builtins from '../datatypes.js'
import datatypes from '../index.js'
import * as ns from '../lib/namespaces.js'
import NumericValue from '../NumericValue.js'
import { factory, literal } from './support/literal.js'

const arithmetic = new Registry(builtins, { factory, Numeric: ArithmeticValue })
const numeric = (value, type = 'integer') => datatypes.toNumeric(literal(value, type))
const string = value => `${value} ${value.type}`

describe('NumericValue', () => {
  it('should keep the type of literals', () => {
    strictEqual(numeric('5', 'byte').isInteger(), true)
    strictEqual(numeric('1', 'decimal').isDecimal(), true)
    strictEqual(numeric('1', 'float').isFloat(), true)
    strictEqual(numeric('1', 'double').isDouble(), true)
    strictEqual(numeric('1', 'double').isInteger(), false)
  })

  it('should be read-only, but allow properties in subclasses', () => {
    class Price extends ArithmeticValue {
      currency = 'EUR'
    }

    throws(() => {
      numeric('1').type = 'double'
    }, TypeError)
    throws(() => {
      numeric('1').value = 2n
    }, TypeError)
    strictEqual(Price.from(1).add(Price.from(2)).currency, 'EUR')
  })

  it('should create values from numbers', () => {
    strictEqual(string(NumericValue.from(5n)), '5 integer')
    strictEqual(string(NumericValue.from(5)), '5 integer')
    strictEqual(string(NumericValue.from(1.5)), '1.5E0 double')
    strictEqual(NumericValue.from(NumericValue.from(1)).isInteger(), true)
    strictEqual(ArithmeticValue.from(NumericValue.from(1)) instanceof ArithmeticValue, true)
    throws(() => NumericValue.from('1'), /not a number/)
  })

  it('should return null for other terms', () => {
    strictEqual(datatypes.toNumeric(literal('a')), null)
    strictEqual(datatypes.toNumeric(literal('a', 'integer')), null)
    strictEqual(datatypes.toNumeric(factory.namedNode('a')), null)
    strictEqual(datatypes.toNumeric(), null)
  })

  it('should return JavaScript values', () => {
    strictEqual(numeric('5').toValue(), 5n)
    strictEqual(numeric('0.1000000000000000000001', 'decimal').toValue(), '0.1000000000000000000001')
    strictEqual(numeric('1.5', 'double').toValue(), 1.5)
    strictEqual(numeric('1.5', 'decimal').toNumber(), 1.5)
    strictEqual(numeric('5').toNumber(), 5)
  })

  it('should cast to other types', () => {
    strictEqual(string(numeric('5').toInteger()), '5 integer')
    strictEqual(string(numeric('-3.7', 'decimal').toInteger()), '-3 integer')
    strictEqual(string(numeric('-3.7', 'double').toInteger()), '-3 integer')
    strictEqual(string(numeric('5').toDecimal()), '5.0 decimal')
    strictEqual(string(numeric('1.5', 'decimal').toDecimal()), '1.5 decimal')
    strictEqual(string(numeric('1.5', 'double').toDecimal()), '1.5 decimal')
    strictEqual(string(numeric('5').toFloat()), '5.0E0 float')
    strictEqual(string(numeric('5').toDouble()), '5.0E0 double')
  })

  it('should not cast NaN and INF to exact types', () => {
    throws(() => numeric('NaN', 'double').toInteger(), /NaN can't be cast to integer/)
    throws(() => numeric('-INF', 'float').toDecimal(), /-INF can't be cast to decimal/)
  })

  it('should compare values', () => {
    strictEqual(numeric('1').compare(numeric('2', 'double')), -1)
    strictEqual(numeric('1').equals(numeric('1.0', 'decimal')), true)
    strictEqual(numeric('NaN', 'double').equals(numeric('NaN', 'double')), false)
    throws(() => numeric('1').compare(1), /not a numeric value/)
  })

  describe('toNumeric', () => {
    it('should use the class of the registry, also after extend', () => {
      const term = literal('1', 'integer')

      strictEqual(datatypes.toNumeric(term) instanceof ArithmeticValue, false)
      strictEqual(arithmetic.toNumeric(term) instanceof ArithmeticValue, true)
      strictEqual(arithmetic.extend().toNumeric(term) instanceof ArithmeticValue, true)
    })
  })

  describe('fromValue', () => {
    const check = (value, expected, type, datatype) => {
      const term = datatypes.fromValue(value, datatype && { datatype: ns.xsd(datatype) })

      strictEqual(term.value, expected)
      strictEqual(term.datatype.value, ns.xsd(type))
    }

    it('should keep the type', () => {
      check(numeric('1.0', 'double'), '1.0E0', 'double')
      check(numeric('1', 'decimal'), '1.0', 'decimal')
      check(numeric('5', 'byte'), '5', 'integer')
    })

    it('should use a matching datatype', () => {
      check(numeric('5'), '5', 'byte', 'byte')
      check(numeric('5'), '5.0E0', 'double', 'double')
    })

    it('should reject values which don\'t fit the datatype', () => {
      strictEqual(datatypes.fromValue(numeric('300'), { datatype: ns.xsd('byte') }), null)
      strictEqual(datatypes.fromValue(numeric('1', 'double'), { datatype: ns.xsd('integer') }), null)
      strictEqual(datatypes.fromValue(numeric('1'), { datatype: ns.xsd('string') }), null)
      strictEqual(datatypes.fromValue(numeric('1'), { datatype: ns.xsd('unknown') }), null)
    })
  })

  describe('ArithmeticValue', () => {
    const value = input => ArithmeticValue.from(input)

    it('should chain operations and casts', () => {
      const result = value(5n).divide(value(2n)).toDouble().add(NumericValue.from(1)).negate().abs()

      strictEqual(string(result), '3.5E0 double')
      strictEqual(string(value(1.5).round().subtract(value(1)).multiply(value(3))), '3.0E0 double')
      strictEqual(string(value(1.5).ceil()), '2.0E0 double')
      strictEqual(string(value(1.5).floor()), '1.0E0 double')
      strictEqual(value(5n).divide(value(2n)).toValue(), '2.5')
    })

    it('should reject other arguments', () => {
      throws(() => value(1).add(1), /not a numeric value/)
    })
  })
})
