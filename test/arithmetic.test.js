import { strictEqual, throws } from 'node:assert'
import { describe, it } from 'mocha'
import { abs, add, ceil, divide, floor, multiply, negate, round, subtract } from '../arithmetic.js'
import { Registry } from '../core.js'
import datatypes from '../index.js'
import numeric from '../numeric.js'
import { factory, literal } from './support/literal.js'

// result as "lexical type", arguments as [lexical, type]
function run (operator, ...args) {
  const result = operator(datatypes, ...args.map(([value, type = 'integer']) => literal(value, type)))

  if (result === null) {
    return null
  }

  return `${result.value} ${result.datatype.value.split('#')[1]}`
}

describe('arithmetic', () => {
  it('should calculate with integers of any size', () => {
    strictEqual(run(add, ['9007199254740993'], ['1', 'byte']), '9007199254740994 integer')
    strictEqual(run(subtract, ['1'], ['3']), '-2 integer')
    strictEqual(run(multiply, ['4'], ['-3']), '-12 integer')
  })

  it('should divide integers as decimals', () => {
    strictEqual(run(divide, ['1'], ['4']), '0.25 decimal')
    strictEqual(run(divide, ['2'], ['3']), '0.666666666666666666666666 decimal')
    throws(() => run(divide, ['1'], ['0']), /division by zero/)
  })

  it('should calculate with exact decimals', () => {
    strictEqual(run(add, ['0.1', 'decimal'], ['0.2', 'decimal']), '0.3 decimal')
    strictEqual(run(subtract, ['1', 'decimal'], ['0.75', 'decimal']), '0.25 decimal')
    strictEqual(run(multiply, ['1.5', 'decimal'], ['2']), '3.0 decimal')
    strictEqual(run(divide, ['1.5', 'decimal'], ['0.5', 'decimal']), '3.0 decimal')
  })

  it('should promote to floating point types', () => {
    strictEqual(run(add, ['0.1', 'float'], ['0.2', 'decimal']), '3.0E-1 float')
    strictEqual(run(subtract, ['1', 'float'], ['0.5', 'double']), '5.0E-1 double')
    strictEqual(run(multiply, ['2'], ['1.5E0', 'double']), '3.0E0 double')
    strictEqual(run(divide, ['1', 'double'], ['0']), 'INF double')
  })

  it('should negate and calculate the absolute value', () => {
    strictEqual(run(negate, ['1']), '-1 integer')
    strictEqual(run(negate, ['-1.5', 'decimal']), '1.5 decimal')
    strictEqual(run(negate, ['0', 'double']), '-0.0E0 double')
    strictEqual(run(abs, ['-2']), '2 integer')
    strictEqual(run(abs, ['2']), '2 integer')
    strictEqual(run(abs, ['-1.5', 'decimal']), '1.5 decimal')
    strictEqual(run(abs, ['1.5', 'decimal']), '1.5 decimal')
    strictEqual(run(abs, ['-INF', 'float']), 'INF float')
  })

  it('should round', () => {
    const results = (value, type) => [round, ceil, floor].map(operator => run(operator, [value, type]).split(' ')[0])

    strictEqual(results('5').join(), '5,5,5')
    strictEqual(results('2.5', 'decimal').join(), '3.0,3.0,2.0')
    strictEqual(results('-2.5', 'decimal').join(), '-2.0,-2.0,-3.0')
    strictEqual(results('-2', 'decimal').join(), '-2.0,-2.0,-2.0')
    strictEqual(results('-2.5', 'double').join(), '-2.0E0,-2.0E0,-3.0E0')
  })

  it('should reject other terms', () => {
    strictEqual(run(add, ['a', 'string'], ['1']), null)
    strictEqual(run(add, ['1'], ['a']), null)
    strictEqual(run(abs, ['a']), null)
    strictEqual(abs(datatypes, factory.namedNode('a')), null)
  })

  it('should not require the datatype of the result in the registry', () => {
    const integers = new Registry(numeric.filter(({ iri }) => iri.endsWith('#integer')), { factory })

    strictEqual(divide(integers, literal('1', 'integer'), literal('4', 'integer')).value, '0.25')
  })

  it('should use the factory of the registry', () => {
    const custom = {
      literal: (...args) => Object.assign(factory.literal(...args), { marked: true }),
      namedNode: factory.namedNode.bind(factory)
    }
    const registry = new Registry(numeric, { factory: custom })

    strictEqual(add(registry, literal('1', 'integer'), literal('1', 'integer')).marked, true)
  })
})
