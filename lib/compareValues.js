/**
 * Compares two values with the operators < and >.
 *
 * @param {number|bigint|string} a
 * @param {number|bigint|string} b
 * @returns {number} -1, 0 or 1
 */
function compareValues (a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

export default compareValues
