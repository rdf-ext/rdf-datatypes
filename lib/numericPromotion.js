// parsed numeric values are { type, value }, type is the step of the numeric promotion
import Decimal from './Decimal.js'

const rank = { integer: 0, decimal: 1, float: 2, double: 3 }

/**
 * Finds the type for an operation with two values.
 *
 * @param {{type: import('../core.js').NumericType, value: *}} a
 * @param {{type: import('../core.js').NumericType, value: *}} b
 * @returns {import('../core.js').NumericType} the type both values are promoted to
 */
function commonType (a, b) {
  return rank[a.type] >= rank[b.type] ? a.type : b.type
}

/**
 * Converts a value to a type higher in the promotion.
 *
 * @param {{type: import('../core.js').NumericType, value: *}} parsed
 * @param {import('../core.js').NumericType} target
 * @returns {*} the value in the representation of the target type
 */
function promote ({ type, value }, target) {
  if (type === target) {
    return value
  }

  if (target === 'decimal') {
    return new Decimal(value)
  }

  const number = type === 'decimal' ? value.toNumber() : Number(value)

  return target === 'float' ? Math.fround(number) : number
}

export {
  commonType,
  promote
}
