import { deepStrictEqual, strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import binary from '../binary.js'
import { Registry } from '../core.js'
import * as ns from '../lib/namespaces.js'
import { factory, literal } from './support/literal.js'

const [base64Binary, hexBinary] = ['base64Binary', 'hexBinary']
  .map(name => binary.find(({ iri }) => iri === ns.xsd(name)))

const registry = new Registry(binary, { factory })

describe('binary', () => {
  it('should parse the bytes', () => {
    deepStrictEqual([...registry.parse(literal('0aFF', 'hexBinary')).bytes], [10, 255])
    deepStrictEqual([...registry.parse(literal('', 'hexBinary')).bytes], [])
    deepStrictEqual([...registry.parse(literal('Cv 8=', 'base64Binary')).bytes], [10, 255])
  })

  it('should check the lexical form', () => {
    strictEqual(registry.isValid(literal('0', 'hexBinary')), false)
    strictEqual(registry.isValid(literal('Cv9=', 'base64Binary')), false)
  })

  it('should check spaces, characters and padding of base64', () => {
    const isValid = value => registry.isValid(literal(value, 'base64Binary'))

    for (const value of ['', 'ab+/', 'AB09', 'Cv 8=', 'CQ==']) {
      strictEqual(isValid(value), true, value)
    }

    for (const value of [' Cv8=', 'Cv8= ', 'Cv  8=', 'C===', 'Cv=8', 'Cv-8', 'Cv8', 'CR==']) {
      strictEqual(isValid(value), false, value)
    }
  })

  it('should compare the bytes', () => {
    const equals = (a, b) => hexBinary.space.equals(hexBinary.parse(a), hexBinary.parse(b))

    strictEqual(equals('0a', '0A'), true)
    strictEqual(equals('0a', '0b'), false)
    strictEqual(equals('0a', '0a0a'), false)
  })

  it('should format canonical lexical forms', () => {
    const bytes = Uint8Array.of(10, 255)

    strictEqual(hexBinary.format(hexBinary.fromValue(bytes)), '0AFF')
    strictEqual(base64Binary.format(base64Binary.fromValue(bytes)), 'Cv8=')
    strictEqual(hexBinary.toValue(hexBinary.fromValue('0a')), '0a')
    strictEqual(base64Binary.toValue(base64Binary.fromValue('Cv8=')), 'Cv8=')
  })

  it('should reject other values', () => {
    strictEqual(hexBinary.fromValue('x'), null)
    strictEqual(base64Binary.fromValue('x'), null)
    strictEqual(base64Binary.fromValue(1), null)
  })
})
