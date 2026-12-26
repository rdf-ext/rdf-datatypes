import { strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import { Registry } from '../core.js'
import * as ns from '../lib/namespaces.js'
import numeric from '../numeric.js'
import { factory, literal } from './support/literal.js'

const [byte, decimal, double, float, integer] = ['byte', 'decimal', 'double', 'float', 'integer']
  .map(name => numeric.find(({ iri }) => iri === ns.xsd(name)))

const registry = new Registry(numeric, { factory })
const compare = (a, b) => integer.space.compare(registry.parse(literal(...a)), registry.parse(literal(...b)))

describe('numeric', () => {
  it('should check the range of derived types', () => {
    strictEqual(registry.isValid(literal('-128', 'byte')), true)
    strictEqual(registry.isValid(literal('127', 'byte')), true)
    strictEqual(registry.isValid(literal('-129', 'byte')), false)
    strictEqual(registry.isValid(literal('128', 'byte')), false)
    strictEqual(byte.space, integer.space)
  })

  it('should remove the trailing zeros of decimals', () => {
    const format = value => registry.toNumeric(literal(value, 'decimal')).toString()

    strictEqual(format('1200.3400'), '1200.34')
    strictEqual(format('-1200.000'), '-1200.0')
    strictEqual(format('0.000'), '0.0')
  })

  // the timeout of mocha fails these tests if the runtime is quadratic
  it('should handle decimals with many trailing zeros', () => {
    const zeros = '0'.repeat(200000)

    strictEqual(registry.toNumeric(literal(`1.${zeros}`, 'decimal')).toString(), '1.0')
  })

  it('should format floats with the fewest digits which read back as the same float', () => {
    const format = value => registry.fromValue(value, { datatype: ns.xsd('float') }).value

    strictEqual(format(0.1), '1.0E-1')
    strictEqual(format(-1 / 3), '-3.3333334E-1')
    strictEqual(format(100), '1.0E2')
    strictEqual(format(16777216), '1.6777216E7')
    strictEqual(format(3.4028234663852886e38), '3.4028235E38')
    strictEqual(format(2 ** -149), '1.0E-45')
    strictEqual(format(0), '0.0E0')
    strictEqual(format(-0), '-0.0E0')
    strictEqual(format(Infinity), 'INF')
    strictEqual(format(NaN), 'NaN')
    strictEqual(registry.toNumeric(literal('0.1', 'float')).toString(), '1.0E-1')
  })

  it('should format all powers of two so that they read back', () => {
    for (let exponent = -149; exponent <= 127; exponent++) {
      const value = 2 ** exponent
      const lexical = registry.fromValue(value, { datatype: ns.xsd('float') }).value

      strictEqual(Math.fround(Number(lexical)), value, lexical)
    }
  })

  it('should compare with numeric promotion', () => {
    strictEqual(compare(['1', 'integer'], ['2', 'byte']), -1)
    strictEqual(compare(['1', 'integer'], ['1.0', 'decimal']), 0)
    strictEqual(compare(['1.5', 'decimal'], ['1.25', 'decimal']), 1)
    strictEqual(compare(['0.1', 'decimal'], ['0.1', 'float']), 0)
    strictEqual(compare(['16777217', 'integer'], ['16777216', 'float']), 0)
    strictEqual(compare(['0.1', 'float'], ['0.1', 'double']), 1)
    strictEqual(compare(['2', 'integer'], ['INF', 'double']), -1)
  })

  it('should not compare NaN', () => {
    strictEqual(compare(['NaN', 'double'], ['1', 'integer']), null)
    strictEqual(compare(['1', 'integer'], ['NaN', 'double']), null)
  })

  it('should parse the special values of double', () => {
    strictEqual(double.parse('INF').value, Infinity)
    strictEqual(double.parse('+INF').value, Infinity)
    strictEqual(double.parse('-INF').value, -Infinity)
    strictEqual(Number.isNaN(double.parse('NaN').value), true)
  })

  it('should format canonical lexical forms', () => {
    const format = (datatype, value) => datatype.format(datatype.fromValue(value))

    strictEqual(format(integer, 1e21), '1000000000000000000000')
    strictEqual(format(decimal, 1e21), '1000000000000000000000.0')
    strictEqual(format(decimal, -1.5e-7), '-0.00000015')
    strictEqual(format(decimal, 1.5e-7), '0.00000015')
    strictEqual(format(decimal, 5n), '5.0')
    strictEqual(format(double, 100), '1.0E2')
    strictEqual(format(double, 1.5), '1.5E0')
    strictEqual(format(double, -0), '-0.0E0')
    strictEqual(format(double, NaN), 'NaN')
    strictEqual(format(double, Infinity), 'INF')
    strictEqual(format(double, -Infinity), '-INF')
    strictEqual(format(float, 0.1), '1.0E-1')
  })

  it('should reject values of other types', () => {
    strictEqual(integer.fromValue(1.5), null)
    strictEqual(integer.fromValue('1'), null)
    strictEqual(decimal.fromValue(Infinity), null)
    strictEqual(double.fromValue(1n), null)
  })

  it('should parse decimals without integer or fraction digits', () => {
    const format = lexical => decimal.format(decimal.parse(lexical))

    strictEqual(format('-.5'), '-0.5')
    strictEqual(format('+.5'), '0.5')
    strictEqual(format('1.'), '1.0')
    strictEqual(format('-007'), '-7.0')
  })

  it('should reject a decimal without digits', () => {
    strictEqual(registry.isValid(literal('.', 'decimal')), false)
    strictEqual(registry.isValid(literal('', 'decimal')), false)
  })
})
