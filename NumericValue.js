// a numeric value of one of the types of the numeric promotion, arithmetic is added by a subclass
import compareNumeric from './lib/compareNumeric.js'
import Decimal from './lib/Decimal.js'
import formatDouble from './lib/formatDouble.js'
import formatFloat from './lib/formatFloat.js'
import { promote } from './lib/numericPromotion.js'

/**
 * The numeric types of the XPath type promotion.
 *
 * @typedef {import('./core.js').NumericType} NumericType
 */

/**
 * Ensures that a value can be cast to an exact type.
 *
 * @param {number} value
 * @param {string} type the target of the cast
 * @returns {number} the value
 * @throws {Error} for NaN and INF
 */
function assertFinite (value, type) {
  if (!Number.isFinite(value)) {
    throw new Error(`${formatDouble(value)} can't be cast to ${type}`)
  }

  return value
}

/**
 * An immutable numeric value of one of the types of the numeric promotion. Arithmetic is added by a subclass.
 */
class NumericValue {
  #type
  #value

  /**
   * Wraps a parsed numeric value, use from or fromTerm to create one.
   *
   * @param {Object} parsed
   * @param {NumericType} parsed.type
   * @param {*} parsed.value bigint for integer, Decimal for decimal, number for float and double
   */
  constructor ({ type, value }) {
    this.#type = type
    this.#value = value
  }

  /**
   * The numeric type of the value.
   *
   * @type {NumericType}
   */
  get type () {
    return this.#type
  }

  /**
   * The internal representation, use toValue to read it.
   *
   * @type {bigint|Decimal|number}
   */
  get value () {
    return this.#value
  }

  /**
   * Compares the values with the type promotion.
   *
   * @param {NumericValue} other
   * @returns {number|null} -1, 0, 1 or null for NaN
   * @throws {Error} if the other value is not a NumericValue
   */
  compare (other) {
    if (!(other instanceof NumericValue)) {
      throw new Error(`not a numeric value: ${other}`)
    }

    return compareNumeric(this, other)
  }

  /**
   * Checks if two values are equal after the type promotion.
   *
   * @param {NumericValue} other
   * @returns {boolean} false for NaN
   * @throws {Error} if the other value is not a NumericValue
   */
  equals (other) {
    return this.compare(other) === 0
  }

  /**
   * Checks if the value is a decimal.
   *
   * @returns {boolean} whether the type is decimal
   */
  isDecimal () {
    return this.type === 'decimal'
  }

  /**
   * Checks if the value is a double.
   *
   * @returns {boolean} whether the type is double
   */
  isDouble () {
    return this.type === 'double'
  }

  /**
   * Checks if the value is a float.
   *
   * @returns {boolean} whether the type is float
   */
  isFloat () {
    return this.type === 'float'
  }

  /**
   * Checks if the value is an integer.
   *
   * @returns {boolean} whether the type is integer
   */
  isInteger () {
    return this.type === 'integer'
  }

  /**
   * Casts to decimal.
   *
   * @returns {this}
   * @throws {Error} for NaN and INF
   */
  toDecimal () {
    let value = this.value

    if (this.isInteger()) {
      value = new Decimal(/** @type {bigint} */ (value))
    } else if (!this.isDecimal()) {
      value = Decimal.fromNumber(assertFinite(/** @type {number} */ (value), 'decimal'))
    }

    return this.#create('decimal', value)
  }

  /**
   * Casts to double.
   *
   * @returns {this}
   */
  toDouble () {
    return this.#create('double', this.toNumber())
  }

  /**
   * Casts to float.
   *
   * @returns {this}
   */
  toFloat () {
    return this.#create('float', Math.fround(this.toNumber()))
  }

  /**
   * Casts to integer, the fraction is cut off.
   *
   * @returns {this}
   * @throws {Error} for NaN and INF
   */
  toInteger () {
    let value = this.value

    if (this.isDecimal()) {
      const { n, scale } = /** @type {Decimal} */ (value)

      value = n / 10n ** BigInt(scale)
    } else if (!this.isInteger()) {
      value = BigInt(Math.trunc(assertFinite(/** @type {number} */ (value), 'integer')))
    }

    return this.#create('integer', value)
  }

  /**
   * Converts to a JavaScript number.
   *
   * @returns {number} may lose precision for integers and decimals
   */
  toNumber () {
    return promote(this, 'double')
  }

  /**
   * Formats the value.
   *
   * @returns {string} the canonical lexical form
   */
  toString () {
    if (this.isFloat()) {
      return formatFloat(/** @type {number} */ (this.value))
    }

    return this.isDouble() ? formatDouble(/** @type {number} */ (this.value)) : this.value.toString()
  }

  /**
   * Converts to the JavaScript value of the type.
   *
   * @returns {bigint|number|string} bigint for integer, number for float and double, and the exact lexical
   * form for decimal
   */
  toValue () {
    return this.isDecimal() ? this.toString() : /** @type {bigint|number} */ (this.value)
  }

  /**
   * Creates a value of the same class.
   *
   * @param {NumericType} type
   * @param {bigint|Decimal|number} value
   * @returns {this}
   */
  #create (type, value) {
    const Class = /** @type {new (parsed: {type: NumericType, value: bigint|Decimal|number}) => this} */ (this.constructor)

    return new Class({ type, value })
  }

  /**
   * Whole numbers are integers and all other numbers doubles, like the defaults of the literals.
   *
   * @template {typeof NumericValue} T
   * @this {T}
   * @param {number|bigint|NumericValue} value
   * @returns {InstanceType<T>} an instance of the class on which the method is called
   * @throws {Error} if the value is not a number
   */
  static from (value) {
    if (value instanceof NumericValue) {
      return /** @type {InstanceType<T>} */ (new this(value))
    }

    if (typeof value === 'bigint' || Number.isInteger(value)) {
      return /** @type {InstanceType<T>} */ (new this({ type: 'integer', value: BigInt(value) }))
    }

    if (typeof value === 'number') {
      return /** @type {InstanceType<T>} */ (new this({ type: 'double', value }))
    }

    throw new Error(`not a number: ${value}`)
  }

  /**
   * Creates a value from a literal.
   *
   * @template {typeof NumericValue} T
   * @this {T}
   * @param {import('./core.js').Registry} registry
   * @param {import('@rdfjs/types').Term} term
   * @returns {InstanceType<T>|null} null if the term is not a valid numeric literal
   */
  static fromTerm (registry, term) {
    const parsed = registry.parse(term)

    // only literals can be parsed
    const isNumeric = parsed !== null &&
      registry.get(/** @type {import('@rdfjs/types').Literal} */ (term).datatype.value).space.name === 'numeric'

    return isNumeric ? /** @type {InstanceType<T>} */ (new this(parsed)) : null
  }
}

export default NumericValue
