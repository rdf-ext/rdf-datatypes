// NumericValue with arithmetic and the XPath type promotion, not imported by default
import Decimal from './lib/Decimal.js'
import { commonType, promote } from './lib/numericPromotion.js'
import NumericValue from './NumericValue.js'

/**
 * The numeric types of the XPath type promotion.
 *
 * @typedef {import('./core.js').NumericType} NumericType
 */

const divisionPrecision = 24

/**
 * The digits of a decimal at a higher scale.
 *
 * @param {Decimal} decimal
 * @param {number} target a scale which is not smaller
 * @returns {bigint} the digits at the target scale
 */
function scaled ({ n, scale }, target) {
  return n * 10n ** BigInt(target - scale)
}

/**
 * Adds two decimals exactly.
 *
 * @param {Decimal} a
 * @param {Decimal} b
 * @returns {Decimal}
 */
function addDecimals (a, b) {
  const scale = Math.max(a.scale, b.scale)

  return new Decimal(scaled(a, scale) + scaled(b, scale), scale)
}

/**
 * Changes the sign of a decimal.
 *
 * @param {Decimal} decimal
 * @returns {Decimal}
 */
function negateDecimal ({ n, scale }) {
  return new Decimal(-n, scale)
}

/**
 * Digits after the precision are cut off.
 *
 * @param {Decimal} a
 * @param {Decimal} b
 * @returns {Decimal}
 * @throws {Error} on division by zero
 */
function divideDecimals (a, b) {
  if (b.n === 0n) {
    throw new Error('division by zero')
  }

  const n = a.n * 10n ** BigInt(b.scale + divisionPrecision) / (b.n * 10n ** BigInt(a.scale))

  return new Decimal(n, divisionPrecision)
}

/**
 * Rounds a decimal towards negative infinity.
 *
 * @param {Decimal} decimal
 * @returns {Decimal} rounded towards negative infinity
 */
function floorDecimal ({ n, scale }) {
  const factor = 10n ** BigInt(scale)
  const quotient = n / factor

  return new Decimal(n < 0n && quotient * factor !== n ? quotient - 1n : quotient)
}

/**
 * The operators of float and double.
 *
 * @type {Record<string, (a: number, b?: number) => number>}
 */
const floatingPoint = {
  add: (a, b) => a + b,
  subtract: (a, b) => a - b,
  multiply: (a, b) => a * b,
  divide: (a, b) => a / b,
  negate: a => -a,
  abs: Math.abs,
  round: Math.round,
  ceil: Math.ceil,
  floor: Math.floor
}

/**
 * The operators of each type. Halves are rounded towards positive infinity.
 *
 * @type {Record<string, Record<string, (a: any, b?: any) => any>>}
 */
const operators = {
  integer: {
    add: (a, b) => a + b,
    subtract: (a, b) => a - b,
    multiply: (a, b) => a * b,
    negate: a => -a,
    abs: a => a < 0n ? -a : a,
    round: a => a,
    ceil: a => a,
    floor: a => a
  },
  decimal: {
    add: addDecimals,
    subtract: (a, b) => addDecimals(a, negateDecimal(b)),
    multiply: (/** @type {Decimal} */ a, /** @type {Decimal} */ b) => new Decimal(a.n * b.n, a.scale + b.scale),
    divide: divideDecimals,
    negate: negateDecimal,
    abs: a => a.n < 0n ? negateDecimal(a) : a,
    // halves are rounded towards positive infinity
    round: a => floorDecimal(addDecimals(a, new Decimal(5n, 1))),
    ceil: a => negateDecimal(floorDecimal(negateDecimal(a))),
    floor: floorDecimal
  },
  float: floatingPoint,
  double: floatingPoint
}

/**
 * A NumericValue with arithmetic and the XPath type promotion. All operations return a new value.
 */
class ArithmeticValue extends NumericValue {
  /**
   * The absolute value.
   *
   * @returns {this}
   */
  abs () {
    return this.#unary('abs')
  }

  /**
   * Adds another value.
   *
   * @param {NumericValue} other
   * @returns {this}
   * @throws {Error} if the other value is not a NumericValue
   */
  add (other) {
    return this.#binary('add', other)
  }

  /**
   * Rounds towards positive infinity.
   *
   * @returns {this}
   */
  ceil () {
    return this.#unary('ceil')
  }

  /**
   * Divides by another value, integers result in a decimal.
   *
   * @param {NumericValue} other
   * @returns {this}
   * @throws {Error} on exact division by zero or if the other value is not a NumericValue
   */
  divide (other) {
    return this.#binary('divide', other)
  }

  /**
   * Rounds towards negative infinity.
   *
   * @returns {this}
   */
  floor () {
    return this.#unary('floor')
  }

  /**
   * Multiplies with another value.
   *
   * @param {NumericValue} other
   * @returns {this}
   * @throws {Error} if the other value is not a NumericValue
   */
  multiply (other) {
    return this.#binary('multiply', other)
  }

  /**
   * Changes the sign.
   *
   * @returns {this}
   */
  negate () {
    return this.#unary('negate')
  }

  /**
   * Rounds to the closest integer, halves towards positive infinity.
   *
   * @returns {this}
   */
  round () {
    return this.#unary('round')
  }

  /**
   * Subtracts another value.
   *
   * @param {NumericValue} other
   * @returns {this}
   * @throws {Error} if the other value is not a NumericValue
   */
  subtract (other) {
    return this.#binary('subtract', other)
  }

  /**
   * Applies an operator with two operands after the type promotion.
   *
   * @param {string} operator
   * @param {NumericValue} other
   * @returns {this}
   */
  #binary (operator, other) {
    if (!(other instanceof NumericValue)) {
      throw new Error(`not a numeric value: ${other}`)
    }

    let type = commonType(this, other)

    // the division of integers results in a decimal
    if (operator === 'divide' && type === 'integer') {
      type = 'decimal'
    }

    const value = operators[type][operator](promote(this, type), promote(other, type))

    return this.#result(type, value)
  }

  /**
   * Creates the result of an operation as a new value of the same class.
   *
   * @param {NumericType} type
   * @param {bigint|Decimal|number} value
   * @returns {this}
   */
  #result (type, value) {
    const Class = /** @type {new (parsed: {type: NumericType, value: bigint|Decimal|number}) => this} */ (this.constructor)

    return new Class({ type, value: type === 'float' ? Math.fround(/** @type {number} */ (value)) : value })
  }

  /**
   * Applies an operator with one operand.
   *
   * @param {string} operator
   * @returns {this}
   */
  #unary (operator) {
    return this.#result(this.type, operators[this.type][operator](this.value))
  }
}

export default ArithmeticValue
