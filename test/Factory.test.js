import { strictEqual } from 'node:assert'
import DataFactory from '@rdfjs/data-model/Factory.js'
import Environment from '@rdfjs/environment'
import { describe, it } from 'mocha'
import ArithmeticValue from '../ArithmeticValue.js'
import { Registry } from '../core.js'
import DatatypesFactory from '../Factory.js'
import * as ns from '../lib/namespaces.js'
import { literal } from './support/literal.js'

// marks the literals which it creates
class MarkingFactory extends DataFactory {
  literal (...args) {
    return Object.assign(super.literal(...args), { marked: true })
  }
}

MarkingFactory.exports = [...DataFactory.exports]

const custom = {
  iri: 'http://example.org/custom',
  space: { name: 'custom', equals: () => false },
  parse: lexical => ({ lexical }),
  format: ({ lexical }) => lexical,
  fromValue: value => ({ lexical: value }),
  toValue: ({ lexical }) => `custom ${lexical}`
}

describe('Factory', () => {
  const create = () => new Environment([MarkingFactory, DatatypesFactory])
  const one = literal('1', 'integer')
  const two = literal('2', 'integer')

  it('should add the registry literals to an environment', () => {
    const env = create()

    strictEqual(env.literals instanceof Registry, true)
    strictEqual(env.literals.compare(one, two), -1)
    strictEqual(env.literals.toValue(one), 1)
  })

  it('should create literals with the environment', () => {
    const result = create().literals.fromValue(1)

    strictEqual(result.marked, true)
    strictEqual(result.datatype.value, ns.xsd('integer'))
  })

  it('should keep the factory if literals is extended', () => {
    const env = create()
    const result = env.literals.extend(custom).fromValue('a', { datatype: custom.iri })

    strictEqual(result.marked, true)
    strictEqual(env.literals.get(custom.iri), undefined)
  })

  it('should create a new registry for a cloned environment', () => {
    const env = create()
    const clone = env.clone()

    strictEqual(clone.literals === env.literals, false)
    strictEqual(clone.literals.fromValue(1).marked, true)
  })

  it('should keep the plugins in a cloned environment', () => {
    const env = create()
    env.literals = env.literals.extend(custom)

    const clone = env.clone()

    strictEqual(clone.literals.get(custom.iri), env.literals.get(custom.iri))
    strictEqual(clone.literals.fromValue('a', { datatype: custom.iri }).marked, true)
  })

  it('should keep the Numeric class in a cloned environment', () => {
    const env = create()
    env.literals = new Registry(env.literals.datatypes, { factory: env, Numeric: ArithmeticValue })

    const clone = env.clone()

    strictEqual(clone.literals.Numeric, ArithmeticValue)
    strictEqual(clone.literals.toNumeric(one) instanceof ArithmeticValue, true)
  })

  it('should not change the original if a plugin is added to a clone', () => {
    const env = create()
    const clone = env.clone()

    clone.literals = clone.literals.extend(custom)

    strictEqual(env.literals.get(custom.iri), undefined)
  })

  it('should create terms with the clone', () => {
    const env = create()
    const clone = env.clone()

    const createLiteral = clone.literal
    clone.literal = (...args) => Object.assign(createLiteral.apply(clone, args), { cloned: true })

    strictEqual(clone.literals.fromValue(1).cloned, true)
    strictEqual(env.literals.fromValue(1).cloned, undefined)
  })
})
