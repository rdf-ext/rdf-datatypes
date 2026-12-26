import compareValues from './compareValues.js'

// the lookbehind lets a match only start at the beginning of a run of zeros, which keeps the runtime linear
const trailingZeros = /(?<!0)0+$/

/**
 * Exact decimal number: n * 10^-scale
 */
class Decimal {
  /**
   * Creates a decimal from its digits and scale.
   *
   * @param {bigint} n
   * @param {number} [scale] digits after the point, trailing zeros are removed
   */
  constructor (n, scale = 0) {
    // all zeros are removed at once, one division per zero would have a quadratic runtime
    if (n === 0n) {
      scale = 0
    } else if (scale > 0 && n % 10n === 0n) {
      const zeros = Math.min(scale, trailingZeros.exec(n.toString())[0].length)

      n /= 10n ** BigInt(zeros)
      scale -= zeros
    }

    this.n = n
    this.scale = scale
  }

  /**
   * Adds an integer.
   *
   * @param {bigint} integer
   * @returns {Decimal}
   */
  addInteger (integer) {
    return new Decimal(this.n + integer * 10n ** BigInt(this.scale), this.scale)
  }

  /**
   * Compares two decimals.
   *
   * @param {Decimal} other
   * @returns {number} -1, 0 or 1
   */
  compare (other) {
    const scale = Math.max(this.scale, other.scale)
    const a = this.n * 10n ** BigInt(scale - this.scale)
    const b = other.n * 10n ** BigInt(scale - other.scale)

    return compareValues(a, b)
  }

  /**
   * Converts to a JavaScript number.
   *
   * @returns {number} may lose precision
   */
  toNumber () {
    return Number(this.toString())
  }

  /**
   * Formats the decimal.
   *
   * @returns {string} the canonical lexical form
   */
  toString () {
    const negative = this.n < 0n
    const digits = (negative ? -this.n : this.n).toString().padStart(this.scale + 1, '0')
    const int = digits.slice(0, digits.length - this.scale)
    const frac = digits.slice(digits.length - this.scale) || '0'

    return `${negative ? '-' : ''}${int}.${frac}`
  }

  /**
   * Converts a JavaScript number.
   *
   * @param {number} value finite
   * @returns {Decimal} the exact value of the shortest representation of the number
   */
  static fromNumber (value) {
    const [mantissa, exponent = '0'] = String(value).split('e')
    const { n, scale } = Decimal.parse(mantissa)
    const shifted = scale - Number(exponent)

    return shifted < 0 ? new Decimal(n * 10n ** BigInt(-shifted)) : new Decimal(n, shifted)
  }

  /**
   * Parses a lexical form.
   *
   * @param {string} value must already match the decimal pattern
   * @returns {Decimal}
   */
  static parse (value) {
    const [int, frac = ''] = value.split('.')

    return new Decimal(BigInt(`${int}${frac}`), frac.length)
  }
}

export default Decimal
