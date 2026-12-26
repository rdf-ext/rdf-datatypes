import { deepStrictEqual, strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import { Registry } from '../core.js'
import datatypes from '../index.js'
import compareStrings from '../lib/compareStrings.js'
import { factory, literal } from './support/literal.js'

const { compare, equals, order } = datatypes

const custom = {
  iri: 'http://example.org/custom',
  space: { name: 'custom' },
  parse: lexical => lexical
}

const other = { ...custom, iri: 'http://example.org/other', space: {} }

const plugins = new Registry([custom, other], { factory })

const unknown = value => factory.literal(value, factory.namedNode('http://example.org/unknown'))
const typed = (value, datatype) => factory.literal(value, factory.namedNode(datatype.iri))
const compareTyped = (a, typeA, b, typeB = typeA) => compare(literal(a, typeA), literal(b, typeB))
const equalsTyped = (a, typeA, b, typeB = typeA) => equals(literal(a, typeA), literal(b, typeB))

function assertOrder (terms) {
  // every pair must agree, which also proves that the order is transitive
  for (let i = 0; i < terms.length; i++) {
    for (let j = 0; j < terms.length; j++) {
      strictEqual(Math.sign(order(terms[i], terms[j])), Math.sign(i - j), `${terms[i]?.value} ${terms[j]?.value}`)
    }
  }
}

describe('compare', () => {
  describe('compareStrings', () => {
    it('should use the code point order', () => {
      strictEqual(compareStrings('', '\u{10000}'), -1)
      strictEqual(compareStrings('\u{10000}a', '\u{10000}b'), -1)
      strictEqual(compareStrings('a', 'aa'), -1)
      strictEqual(compareStrings('a', 'a'), 0)
    })
  })

  describe('compare', () => {
    it('should compare values of the same value space', () => {
      strictEqual(compareTyped('5', 'int', '10.5', 'decimal'), -1)
      strictEqual(compareTyped('2', 'integer', '1E0', 'double'), 1)
      strictEqual(compareTyped('b', 'token', 'a', 'string'), 1)
      strictEqual(compareTyped('de', 'language', 'de', 'string'), 0)
      strictEqual(compareTyped('false', 'boolean', '1'), -1)
      strictEqual(compareTyped('2024-01-01T00:00:00Z', 'dateTimeStamp', '2024-01-01T01:00:00+01:00', 'dateTime'), 0)
      strictEqual(compareTyped('2023', 'gYear', '2024'), -1)
      strictEqual(compareTyped('P1Y', 'yearMonthDuration', 'P400D', 'duration'), -1)
    })

    it('should return null if there is no order', () => {
      strictEqual(compareTyped('NaN', 'double', '1'), null)
      strictEqual(compareTyped('P1M', 'duration', 'P30D'), null)
      strictEqual(compareTyped('1', 'integer', '1', 'string'), null)
      strictEqual(compareTyped('2024-01-01', 'date', '2024-01-01T00:00:00', 'dateTime'), null)
      strictEqual(compareTyped('a', 'anyURI', 'b'), null)
      strictEqual(compareTyped('a', 'anyURI', 'b', 'string'), null)
      strictEqual(compareTyped('a', 'integer', '1'), null)
      strictEqual(compare(unknown('a'), unknown('b')), null)
      strictEqual(compare(factory.namedNode('a'), factory.namedNode('b')), null)
    })
  })

  describe('equals', () => {
    it('should compare values', () => {
      strictEqual(equalsTyped('1', 'integer', '01.0', 'decimal'), true)
      strictEqual(equalsTyped('YQ==', 'base64Binary', 'Y Q = ='), true)
      strictEqual(equalsTyped('a', 'anyURI', 'a'), true)
      strictEqual(equalsTyped('a', 'token', 'a', 'string'), true)
      strictEqual(equals(factory.literal('a', 'en'), factory.literal('a', 'EN')), true)
    })

    it('should return false for different values', () => {
      strictEqual(equals(factory.literal('a', 'en'), factory.literal('a', 'de')), false)
      strictEqual(equalsTyped('1', 'integer', '1', 'string'), false)
      strictEqual(equalsTyped('NaN', 'double', 'NaN'), false)
      strictEqual(equalsTyped('P1M', 'duration', 'P30D'), false)
    })

    it('should return null if it can not be decided', () => {
      strictEqual(equals(unknown('a'), unknown('b')), null)
      strictEqual(equalsTyped('a', 'integer', '1'), null)
      strictEqual(equals(unknown('a'), unknown('a')), true)
    })

    it('should return null for value spaces without equality', () => {
      strictEqual(plugins.equals(typed('a', custom), typed('a', custom)), true)
      strictEqual(plugins.equals(typed('a', custom), typed('b', custom)), null)
    })

    it('should compare other terms and quads', () => {
      const quad = value => factory.quad(factory.namedNode('s'), factory.namedNode('p'), value)

      strictEqual(equals(factory.namedNode('a'), factory.namedNode('a')), true)
      strictEqual(equals(factory.namedNode('a'), literal('a')), false)
      strictEqual(equals(quad(literal('1', 'integer')), quad(literal('01', 'integer'))), true)
      strictEqual(equals(quad(unknown('a')), quad(unknown('b'))), null)
      strictEqual(equals(quad(literal('1', 'integer')), quad(literal('2', 'integer'))), false)
    })

    it('should return null for missing terms, like compare', () => {
      strictEqual(equals(undefined, undefined), null)
      strictEqual(equals(literal('a'), undefined), null)
      strictEqual(equals(undefined, factory.namedNode('a')), null)
      strictEqual(compare(undefined, undefined), null)
    })
  })

  describe('order', () => {
    it('should order term types', () => {
      const graph = factory.defaultGraph()
      const quad = factory.quad(factory.namedNode('s'), factory.namedNode('p'), literal('a'))

      assertOrder([undefined, factory.blankNode('a'), factory.blankNode('b'), factory.namedNode('a'), literal('a'),
        quad, factory.variable('a'), graph])
      strictEqual(order(quad, quad), 0)
      strictEqual(order(null, undefined), 0)
    })

    it('should order numbers exactly', () => {
      assertOrder([
        literal('-INF', 'double'),
        literal('-1', 'integer'),
        literal('16777216', 'float'),
        literal('16777216', 'int'),
        literal('16777217', 'int'),
        literal('16777217.5', 'decimal'),
        literal('INF', 'float'),
        literal('NaN', 'double')
      ])
    })

    it('should be consistent for mixed datatypes', () => {
      assertOrder([literal('2000', 'gYear'), literal('5', 'int'), literal('10', 'decimal'), literal('a')])
    })

    it('should order strings by value and language', () => {
      assertOrder([
        literal('a'),
        factory.literal('a', 'de'),
        factory.literal('a', { language: 'de', direction: 'rtl' }),
        factory.literal('a', 'en'),
        literal('b')
      ])
    })

    it('should order partially ordered values', () => {
      assertOrder([literal('2024-01-01T00:00:00', 'dateTime'), literal('2024-01-01T01:00:00Z', 'dateTime')])
      assertOrder([literal('P29D', 'duration'), literal('P1M', 'duration'), literal('P32D', 'duration')])
      assertOrder([literal('a', 'anyURI'), literal('b', 'anyURI')])
    })

    it('should put literals without value last', () => {
      assertOrder([literal('1', 'integer'), unknown('a'), literal('a', 'integer')])
    })

    it('should handle value spaces without order or name', () => {
      const terms = [typed('a', other), typed('a', custom), typed('b', custom)]

      for (const a of terms) {
        for (const b of terms) {
          strictEqual(plugins.order(a, b), Math.sign(terms.indexOf(a) - terms.indexOf(b)))
        }
      }
    })

    it('should be usable for sort', () => {
      const terms = [literal('10', 'integer'), literal('9', 'integer')]

      deepStrictEqual(terms.sort(order).map(term => term.value), ['9', '10'])
    })
  })

  it('should have value spaces for all built-in datatypes', () => {
    for (const iri of datatypes.iris()) {
      strictEqual(typeof datatypes.get(iri).space.name, 'string')
    }
  })
})
