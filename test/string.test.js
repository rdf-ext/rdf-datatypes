import { deepStrictEqual, strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import { Registry } from '../core.js'
import * as ns from '../lib/namespaces.js'
import strings from '../string.js'
import { factory, literal } from './support/literal.js'

const [string] = ['string']
  .map(name => strings.find(({ iri }) => iri === ns.xsd(name)))

const registry = new Registry(strings, { factory })
const parse = (...args) => registry.parse(factory.literal(...args))

describe('string', () => {
  it('should compare strings with the same language and direction', () => {
    strictEqual(string.space.compare(parse('a', 'en'), parse('b', 'EN')), -1)
    strictEqual(string.space.compare(parse('a'), parse('a')), 0)
  })

  it('should not compare different languages or directions', () => {
    strictEqual(string.space.compare(parse('a', 'en'), parse('a', 'de')), null)
    strictEqual(string.space.compare(parse('a', 'en'), parse('a', { language: 'en', direction: 'ltr' })), null)
  })

  it('should parse without a term', () => {
    strictEqual(string.parse('a').language, '')
  })

  it('should check derived types', () => {
    strictEqual(registry.isValid(literal('a\tb', 'string')), true)
    strictEqual(registry.isValid(literal('a\tb', 'normalizedString')), false)
    strictEqual(registry.isValid(literal('a  b', 'normalizedString')), true)
    strictEqual(registry.isValid(literal('a  b', 'token')), false)
    strictEqual(registry.isValid(literal('en-GB', 'language')), true)
    strictEqual(registry.isValid(literal('en_GB', 'language')), false)
    strictEqual(registry.isValid(literal('\ud800', 'anyURI')), false)
  })

  it('should check language tags', () => {
    const check = value => registry.isValid(literal(value, 'language'))

    for (const value of ['a', 'abcdefgh', 'de-CH-1996', 'a-12345678']) {
      strictEqual(check(value), true, value)
    }

    for (const value of ['', '1a', 'abcdefghi', 'a-123456789', 'a-', '-a', 'a--b', 'a b', 'a\n']) {
      strictEqual(check(value), false, value)
    }
  })

  it('should check large language tags', function () {
    this.timeout(10000)

    const value = `a${'-a'.repeat(8 * 1024 * 1024)}`

    strictEqual(registry.isValid(literal(value, 'language')), true)
    strictEqual(registry.isValid(literal(`${value}-`, 'language')), false)
  })

  it('should reject U+0000 but no other control characters', () => {
    for (const type of ['string', 'normalizedString', 'token', 'anyURI']) {
      strictEqual(registry.isValid(literal('a\u0000b', type)), false, type)
      strictEqual(registry.isValid(literal('a\u0001b', type)), true, type)
    }
  })

  it('should only reject lone surrogates in language strings', () => {
    for (const options of ['en', { language: 'en', direction: 'ltr' }]) {
      const isValid = value => registry.isValid(factory.literal(value, options))
      const { language, direction } = factory.literal('', options)
      const fromValue = value => registry.fromValue(value, { language, direction: direction || undefined })

      for (const value of ['a\u0000b', 'a\uffff', '\u{10000}']) {
        strictEqual(isValid(value), true)
      }

      for (const value of ['a\ud800', '\udc00a']) {
        strictEqual(isValid(value), false)
        strictEqual(fromValue(value), null)
      }
    }
  })

  it('should require a language and a valid direction for language strings', () => {
    const term = (type, language, direction) => ({
      termType: 'Literal', value: 'a', language, direction, datatype: factory.namedNode(ns.rdf(type))
    })

    for (const [type, language, direction, expected] of [
      ['langString', 'en', '', true],
      ['langString', 'en', undefined, true],
      ['langString', '', '', false],
      ['langString', 'en', 'ltr', false],
      ['dirLangString', 'en', 'ltr', true],
      ['dirLangString', 'en', 'rtl', true],
      ['dirLangString', '', 'ltr', false],
      ['dirLangString', 'en', '', false],
      ['dirLangString', 'en', 'up', false]
    ]) {
      strictEqual(registry.isValid(term(type, language, direction)), expected, `${type} ${language} ${direction}`)
    }

    strictEqual(registry.fromValue('a', { datatype: ns.rdf('langString') }), null)
    strictEqual(registry.fromValue('a', { datatype: ns.rdf('dirLangString') }), null)
    strictEqual(registry.fromValue('a', { language: 'en', direction: 'up' }), null)
  })

  it('should check the form of language tags of language strings', () => {
    for (const language of ['en', 'de-CH-1996', 'x-whatever', 'i-klingon']) {
      strictEqual(registry.isValid(factory.literal('a', language)), true, language)
    }

    for (const language of ['not a tag!!', 'en_US', 'en-abcdefghi', 'en-', '1en']) {
      strictEqual(registry.isValid(factory.literal('a', language)), false, language)
      strictEqual(registry.fromValue('a', { language }), null, language)
      strictEqual(registry.fromValue('a', { language, direction: 'ltr' }), null, language)
    }
  })

  it('should check names and name tokens', () => {
    const check = (value, ...types) => types.map(type => registry.isValid(literal(value, type)))
    const types = ['Name', 'NCName', 'NMTOKEN', 'ID', 'IDREF', 'ENTITY']

    deepStrictEqual(check('a-1.b_c', ...types), [true, true, true, true, true, true])
    deepStrictEqual(check('_\u00e9\u{10000}\u00b7', ...types), [true, true, true, true, true, true])
    deepStrictEqual(check('a:b', ...types), [true, false, true, false, false, false])
    deepStrictEqual(check(':a', ...types), [true, false, true, false, false, false])

    for (const value of ['1a', '-a', '.a', '\u00b7']) {
      deepStrictEqual(check(value, ...types), [false, false, true, false, false, false])
    }

    deepStrictEqual(check('a\u{effff}', ...types), [true, true, true, true, true, true])

    for (const value of ['a\u{f0000}', 'a\u{10ffff}', 'a\udc00', 'a\ud800a', '', 'a b', ' a', 'a\n', 'a<', '\u00d7', '\ud800', 'a\ufffe']) {
      deepStrictEqual(check(value, ...types), [false, false, false, false, false, false])
    }
  })

  it('should check large names', function () {
    this.timeout(10000)

    const value = '\u{10000}'.repeat(8 * 1024 * 1024)

    strictEqual(registry.isValid(literal(value, 'NCName')), true)
    strictEqual(registry.isValid(literal(`${value} `, 'NCName')), false)
    strictEqual(registry.isValid(literal(value, 'NMTOKEN')), true)
  })

  it('should only accept strings as value', () => {
    strictEqual(string.fromValue(1), null)
  })
})
