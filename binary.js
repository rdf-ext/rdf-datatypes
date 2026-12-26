import isBase64Binary from './lib/isBase64Binary.js'
import * as ns from './lib/namespaces.js'

const hexBinaryPattern = /^((?:[0-9a-fA-F]{2})*)$/

/**
 * Binary values have no order. Parsed values are { lexical, bytes }.
 *
 * @param {{bytes: Uint8Array}} a
 * @param {{bytes: Uint8Array}} b
 * @returns {boolean}
 */
function equals (a, b) {
  return a.bytes.length === b.bytes.length && a.bytes.every((byte, index) => byte === b.bytes[index])
}

/**
 * Creates a datatype for binary values, each with its own value space.
 *
 * @param {Object} options
 * @param {string} options.name local name of the datatype
 * @param {import('./core.js').Constraint} options.constraint
 * @param {(lexical: string) => Uint8Array} options.decode
 * @param {(bytes: Uint8Array) => string} options.encode
 * @returns {import('./core.js').Datatype}
 */
function binaryType ({ name, constraint, decode, encode }) {
  /**
   * Decodes a lexical form to bytes.
   *
   * @param {string} lexical a valid lexical form
   * @returns {{lexical: string, bytes: Uint8Array}}
   */
  const parse = lexical => ({ lexical, bytes: decode(lexical) })

  return {
    iri: ns.xsd(name),
    space: { name, equals },
    constraints: [constraint],
    parse,
    format: ({ bytes }) => encode(bytes),
    toValue: ({ lexical }) => lexical,
    fromValue: value => {
      if (value instanceof Uint8Array) {
        return { bytes: value }
      }

      const valid = typeof value === 'string' && (constraint.pattern?.test(value) ?? constraint.check(value))

      return valid ? parse(value) : null
    }
  }
}

/** xsd:hexBinary */
const hexBinary = binaryType({
  name: 'hexBinary',
  constraint: { type: 'pattern', pattern: hexBinaryPattern },
  decode: lexical => Uint8Array.from(lexical.match(/../g) || [], pair => parseInt(pair, 16)),
  encode: bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
})

/** xsd:base64Binary */
const base64Binary = binaryType({
  name: 'base64Binary',
  constraint: { type: 'custom', name: 'base64Binary', check: isBase64Binary },
  // atob ignores the spaces which are allowed in the lexical form
  decode: lexical => Uint8Array.from(atob(lexical), char => char.charCodeAt(0)),
  encode: bytes => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
})

/** The binary datatypes. */
export default [
  hexBinary,
  base64Binary
]
