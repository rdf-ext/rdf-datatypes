import { deepStrictEqual, strictEqual, throws } from 'node:assert'
import { describe, it } from 'mocha'
import { derive, Registry } from '../core.js'
import * as ns from '../lib/namespaces.js'
import numeric from '../numeric.js'
import { factory, literal } from './support/literal.js'

const [integer, decimal] = numeric

const custom = {
  iri: 'http://example.org/custom',
  space: { name: 'custom' },
  parse: lexical => lexical
}

function customLiteral (value, iri = custom.iri) {
  return factory.literal(value, factory.namedNode(iri))
}

describe('core', () => {
  describe('constructor', () => {
    it('should accept a list of datatypes and lists', () => {
      const registry = new Registry([custom, [integer, decimal]], { factory })

      deepStrictEqual(registry.iris(), [custom.iri, ns.xsd('integer'), ns.xsd('decimal')])
      strictEqual(registry.get(custom.iri), custom)
    })

    it('should reject incomplete datatypes', () => {
      throws(() => new Registry({ iri: custom.iri }, { factory }), /requires iri, space and parse/)
      throws(() => new Registry([undefined], { factory }), /requires iri, space and parse/)
    })

    it('should accept a single datatype', () => {
      deepStrictEqual(new Registry(integer).iris(), [integer.iri])
    })

    it('should require the datatypes as one list', () => {
      throws(() => new Registry(integer, decimal), /given as one list/)
      throws(() => new Registry(integer, [decimal]), /given as one list/)
    })

    it('should reject unknown constraint types', () => {
      throws(() => new Registry({ ...custom, constraints: [{ type: 'length' }] }, { factory }), /unknown constraint type/)
    })
  })

  describe('factory', () => {
    it('should be the factory given as option', () => {
      strictEqual(new Registry([], { factory }).factory, factory)
    })

    it('should not be required to read literals', () => {
      const registry = new Registry(integer)

      strictEqual(registry.toValue(literal('1', 'integer')), 1)
      strictEqual(registry.compare(literal('1', 'integer'), literal('2', 'integer')), -1)
    })

    it('should be required to create literals', () => {
      throws(() => new Registry(integer).fromValue('a', { language: 'en' }), /no factory/)
      throws(() => new Registry().factory, /no factory/)
    })
  })

  describe('subclass', () => {
    it('should be kept by extend', () => {
      class CustomRegistry extends Registry {}

      const registry = new CustomRegistry(integer, { factory }).extend(custom)

      strictEqual(registry instanceof CustomRegistry, true)
      strictEqual(registry.factory, factory)
      deepStrictEqual(registry.iris(), [integer.iri, custom.iri])
    })
  })

  describe('datatypes', () => {
    it('should list all datatypes', () => {
      deepStrictEqual(new Registry([integer, decimal]).datatypes, [integer, decimal])
    })

    it('should not change the registry if the list is changed', () => {
      const registry = new Registry(integer)

      registry.datatypes.push(decimal)

      deepStrictEqual(registry.datatypes, [integer])
    })

    it('should be read-only', () => {
      const registry = new Registry(integer)

      throws(() => Object.assign(registry, { datatypes: [] }), TypeError)
      throws(() => Object.assign(registry, { Numeric: Object }), TypeError)
    })
  })

  describe('extend', () => {
    it('should not change the original registry', () => {
      const registry = new Registry(integer, { factory })

      registry.extend(custom)

      deepStrictEqual(registry.iris(), [ns.xsd('integer')])
    })

    it('should replace a datatype with the same IRI', () => {
      const replacement = { ...integer, parse: () => 'replaced' }
      const registry = new Registry(integer, { factory }).extend(replacement)

      strictEqual(registry.parse(literal('1', 'integer')), 'replaced')
    })
  })

  describe('parse', () => {
    it('should use the lexical form as written', () => {
      strictEqual(new Registry(custom, { factory }).parse(customLiteral(' a ')), ' a ')
      strictEqual(new Registry(integer, { factory }).parse(literal(' 5 ', 'integer')), null)
    })

    it('should return null for unknown datatypes and other terms', () => {
      const registry = new Registry(custom, { factory })

      strictEqual(registry.parse(literal('a')), null)
      strictEqual(registry.parse(factory.namedNode(custom.iri)), null)
      strictEqual(registry.parse(undefined), null)
    })
  })

  describe('isValid', () => {
    it('should not accept surrounding whitespace', () => {
      const registry = new Registry(integer, { factory })

      strictEqual(registry.isValid(literal(' 5 ', 'integer')), false)
    })

    it('should accept unknown datatypes and reject other terms', () => {
      const registry = new Registry()

      strictEqual(registry.isValid(literal('a')), true)
      strictEqual(registry.isValid(factory.blankNode()), false)
      strictEqual(registry.isValid(null), false)
    })

    it('should use parse if there are no constraints', () => {
      const registry = new Registry({ ...custom, parse: () => null }, { factory })

      strictEqual(registry.isValid(customLiteral('a')), false)
    })
  })

  describe('plugin contract', () => {
    it('should treat undefined from parse like null', () => {
      const registry = new Registry({ ...custom, parse: () => undefined }, { factory })

      strictEqual(registry.parse(customLiteral('a')), null)
      strictEqual(registry.isValid(customLiteral('a')), false)
    })

    it('should check value constraints against the parsed value', () => {
      const registry = new Registry({
        ...custom,
        parse: lexical => lexical.length,
        constraints: [{ type: 'value', name: 'short', check: length => length < 3 }]
      }, { factory })

      strictEqual(registry.parse(customLiteral('ab')), 2)
      strictEqual(registry.isValid(customLiteral('abc')), false)
    })

    it('should require format for fromValue', () => {
      throws(() => new Registry({ ...custom, fromValue: value => value }, { factory }), /requires format/)
    })
  })

  describe('derive', () => {
    it('should add constraints and check patterns first', () => {
      const even = derive(integer, {
        iri: custom.iri,
        constraints: [{ type: 'custom', name: 'even', check: lexical => BigInt(lexical) % 2n === 0n }]
      })
      const registry = new Registry(even, { factory })

      strictEqual(registry.isValid(customLiteral('2')), true)
      strictEqual(registry.isValid(customLiteral('3')), false)
      strictEqual(registry.isValid(customLiteral('a')), false)
      strictEqual(integer.constraints.length, 1)
    })

    it('should derive from a datatype without constraints', () => {
      deepStrictEqual(derive(custom, { iri: 'http://example.org/other' }).constraints, [])
    })

    it('should require a new IRI', () => {
      throws(() => derive(integer, {}), /requires its own iri/)
      throws(() => derive(integer, { iri: integer.iri }), /requires its own iri/)
    })
  })
})
