// canonical lexical form of xsd:float and xsd:double
/**
 * Formats a float or double.
 *
 * @param {number} value
 * @returns {string} the canonical lexical form of xsd:float and xsd:double
 */
function formatDouble (value) {
  if (Number.isNaN(value)) {
    return 'NaN'
  }

  if (!Number.isFinite(value)) {
    return value > 0 ? 'INF' : '-INF'
  }

  if (Object.is(value, -0)) {
    return '-0.0E0'
  }

  const [mantissa, exponent] = value.toExponential().split('e')

  return `${mantissa.includes('.') ? mantissa : `${mantissa}.0`}E${Number(exponent)}`
}

export default formatDouble
