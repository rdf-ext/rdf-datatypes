/**
 * Checks for a character of the Base64 alphabet, without padding.
 *
 * @param {number} code char code
 * @returns {boolean}
 */
function isBase64Char (code) {
  return (
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a) ||
    (code >= 0x30 && code <= 0x39) ||
    code === 0x2b ||
    code === 0x2f
  )
}

/**
 * Validates a Base64 value without decoding it.
 *
 * @param {string} value
 * @returns {boolean} whether it's a valid lexical form of xsd:base64Binary
 */
function isBase64Binary (value) {
  let count = 0
  let padding = 0
  let last = ''
  let space = false

  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)

    if (code === 0x20) {
      if (i === 0 || i === value.length - 1 || space) {
        return false
      }

      space = true

      continue
    }

    space = false
    count++

    if (code === 0x3d) {
      padding++

      if (padding > 2) {
        return false
      }
    } else {
      if (padding > 0 || !isBase64Char(code)) {
        return false
      }

      last = value[i]
    }
  }

  if (count % 4 !== 0) {
    return false
  }

  if (padding === 1) {
    return 'AEIMQUYcgkosw048'.includes(last)
  }

  if (padding === 2) {
    return 'AQgw'.includes(last)
  }

  return true
}

export default isBase64Binary
