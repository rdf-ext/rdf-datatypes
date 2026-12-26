// canonical lexical form of xsd:float
import formatDouble from './formatDouble.js'

/**
 * Looks for a number with the given digits which reads back as the float. The closest number is preferred, but for powers
 * of two only a neighbor of it may read back.
 *
 * @param {number} value a finite float which is not zero
 * @param {number} digits after the first digit
 * @returns {number|undefined}
 */
function withDigits (value, digits) {
  const [mantissa, exponent] = value.toExponential(digits).split('e')
  const closest = Number(mantissa.replace('.', ''))

  return [closest, closest + 1, closest - 1]
    .map(integer => Number(`${integer}e${Number(exponent) - digits}`))
    .find(candidate => Math.fround(candidate) === value)
}

/**
 * Formats a float with the fewest digits which read back as the same float.
 *
 * @param {number} value a float
 * @returns {string} the canonical lexical form of xsd:float
 */
function formatFloat (value) {
  if (!Number.isFinite(value) || value === 0) {
    return formatDouble(value)
  }

  let digits = 0
  let short

  // nine digits are always enough for a float
  do {
    short = withDigits(Math.fround(value), digits++)
  } while (short === undefined)

  return formatDouble(short)
}

export default formatFloat
