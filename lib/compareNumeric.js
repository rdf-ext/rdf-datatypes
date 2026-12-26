// comparison of numeric values { type, value } with the type promotion, null if there is no order
import compareValues from './compareValues.js'
import { commonType, promote } from './numericPromotion.js'

/**
 * Compares numeric values with the type promotion.
 *
 * @param {{type: import('../core.js').NumericType, value: *}} a
 * @param {{type: import('../core.js').NumericType, value: *}} b
 * @returns {number|null} null if there is no order
 */
function compareNumeric (a, b) {
  const type = commonType(a, b)
  const x = promote(a, type)
  const y = promote(b, type)

  if (type === 'decimal') {
    return x.compare(y)
  }

  if (Number.isNaN(x) || Number.isNaN(y)) {
    return null
  }

  return compareValues(x, y)
}

export default compareNumeric
