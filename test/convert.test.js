import { strictEqual, throws } from 'node:assert'
import { describe, it } from 'mocha'
import boolean from '../boolean.js'
import { Registry } from '../core.js'
import * as ns from '../lib/namespaces.js'
import numeric from '../numeric.js'
import strings from '../string.js'
import { factory, literal } from './support/literal.js'

const registry = new Registry([strings, boolean, numeric], { factory })
const toValue = (...args) => registry.toValue(literal(...args))
const toLiteral = (value, options) => registry.fromValue(value, options)

function assertLiteral (term, value, datatype) {
  strictEqual(term.value, value)
  strictEqual(term.datatype.value, datatype)
}

describe('lib/conversion', () => {
  describe('toValue', () => {
    it('should convert to JavaScript values', () => {
      strictEqual(toValue('a'), 'a')
      strictEqual(toValue('1', 'boolean'), true)
      strictEqual(toValue('42', 'int'), 42)
      strictEqual(toValue(' 42 ', 'int'), null)
      strictEqual(toValue('1.50', 'decimal'), 1.5)
      strictEqual(toValue('1e3', 'float'), 1000)
      strictEqual(toValue('-INF', 'double'), -Infinity)
    })

    it('should return bigint only outside the safe integer range', () => {
      strictEqual(toValue('9007199254740991', 'integer'), 9007199254740991)
      strictEqual(toValue('9007199254740992', 'integer'), 9007199254740992n)
      strictEqual(toValue('-9007199254740993', 'long'), -9007199254740993n)
    })

    it('should return the lexical form for unknown datatypes', () => {
      strictEqual(toValue(' x ', 'unknown'), ' x ')
    })

    it('should return the parsed value without toValue', () => {
      const custom = new Registry({ iri: ns.xsd('custom'), space: {}, parse: lexical => [lexical] }, { factory })

      strictEqual(custom.toValue(literal('a', 'custom'))[0], 'a')
    })

    it('should return null for invalid values', () => {
      strictEqual(toValue('300', 'byte'), null)
    })

    it('should return null for other terms', () => {
      strictEqual(registry.toValue(factory.namedNode('a')), null)
      strictEqual(registry.toValue(), null)
    })
  })

  describe('fromValue', () => {
    it('should use default datatypes', () => {
      assertLiteral(toLiteral('a'), 'a', ns.xsd('string'))
      assertLiteral(toLiteral(false), 'false', ns.xsd('boolean'))
      assertLiteral(toLiteral(1), '1', ns.xsd('integer'))
      assertLiteral(toLiteral(1e21), '1000000000000000000000', ns.xsd('integer'))
      assertLiteral(toLiteral(9007199254740993n), '9007199254740993', ns.xsd('integer'))
      assertLiteral(toLiteral(1.5), '1.5E0', ns.xsd('double'))
      assertLiteral(toLiteral(NaN), 'NaN', ns.xsd('double'))
    })

    it('should use an explicit datatype given as string or term', () => {
      assertLiteral(toLiteral(1, { datatype: ns.xsd('byte') }), '1', ns.xsd('byte'))
      assertLiteral(toLiteral(1, { datatype: factory.namedNode(ns.xsd('decimal')) }), '1.0', ns.xsd('decimal'))
      assertLiteral(toLiteral('a', { datatype: ns.xsd('unknown') }), 'a', ns.xsd('unknown'))
    })

    it('should create language strings', () => {
      const en = toLiteral('a', { language: 'en' })
      const rtl = toLiteral('a', { language: 'ar', direction: 'rtl', datatype: ns.rdf('dirLangString') })

      strictEqual(en.language, 'en')
      assertLiteral(en, 'a', ns.rdf('langString'))
      strictEqual(rtl.direction, 'rtl')
      assertLiteral(rtl, 'a', ns.rdf('dirLangString'))
    })

    it('should reject invalid language strings', () => {
      strictEqual(toLiteral(1, { language: 'en' }), null)
      throws(() => toLiteral('a', { direction: 'ltr' }), /language string/)
      throws(() => toLiteral('a', { language: 'en', datatype: ns.xsd('string') }), /language string/)
    })

    it('should return null for values which don\'t fit the datatype', () => {
      strictEqual(toLiteral(300, { datatype: ns.xsd('byte') }), null)
      strictEqual(toLiteral('1', { datatype: ns.xsd('integer') }), null)
      strictEqual(toLiteral(1, { datatype: ns.xsd('unknown') }), null)
      strictEqual(toLiteral(new Date()), null)
    })

    it('should return null for datatypes without fromValue', () => {
      const custom = new Registry({ iri: ns.xsd('custom'), space: {}, parse: lexical => lexical }, { factory })

      strictEqual(custom.fromValue('a', { datatype: ns.xsd('custom') }), null)
    })

    it('should treat undefined from fromValue like null', () => {
      const custom = new Registry({
        iri: ns.xsd('custom'),
        space: {},
        parse: lexical => lexical,
        format: parsed => parsed,
        fromValue: () => undefined
      }, { factory })

      strictEqual(custom.fromValue('a', { datatype: ns.xsd('custom') }), null)
    })

    it('should return null without a default datatype', () => {
      strictEqual(toLiteral({}), null)
    })

    it('should use the factory of the registry', () => {
      let used = false
      const spy = {
        namedNode: factory.namedNode,
        literal: (...args) => {
          used = true

          return factory.literal(...args)
        }
      }

      new Registry(strings, { factory: spy }).fromValue('a')

      strictEqual(used, true)
    })
  })
})
