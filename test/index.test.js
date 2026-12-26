import { strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import { Registry } from '../core.js'
import datatypes from '../datatypes.js'
import registry from '../index.js'
import * as ns from '../lib/namespaces.js'
import { literal } from './support/literal.js'

describe('index', () => {
  it('should be a registry with all built-in datatypes', () => {
    strictEqual(registry instanceof Registry, true)
    strictEqual(datatypes.length, 44)
    strictEqual(registry.iris().length, 44)
    strictEqual(Boolean(registry.get(ns.xsd('integer'))), true)
  })

  it('should create literals', () => {
    strictEqual(registry.toValue(literal('1', 'integer')), 1)
    strictEqual(registry.fromValue(1).value, '1')
    strictEqual(registry.fromValue(new Date(0)).value, '1970-01-01T00:00:00Z')
  })

  it('should have functions which can be used as callbacks', () => {
    const { isValid, parse } = registry

    strictEqual(isValid(literal('a', 'boolean')), false)
    strictEqual(parse(literal('1', 'integer')).value, 1n)
  })
})
