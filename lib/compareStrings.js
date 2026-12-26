import compareValues from './compareValues.js'

/**
 * Code point order, < would compare UTF-16 code units.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function compareStrings (a, b) {
  const length = Math.min(a.length, b.length)

  for (let index = 0; index < length; index++) {
    const x = a.codePointAt(index)
    const y = b.codePointAt(index)

    if (x !== y) {
      return compareValues(x, y)
    }
  }

  return compareValues(a.length, b.length)
}

export default compareStrings
