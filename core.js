// registry and datatype contract, this module must not import any datatype or DataFactory
import Registry from './lib/Registry.js'

/**
 * The numeric types of the XPath type promotion.
 *
 * @typedef {'integer'|'decimal'|'float'|'double'} NumericType
 */

/**
 * An extra rule of a datatype.
 *
 * @typedef {Object} Constraint
 * @property {string} type custom, in, maxInclusive, minInclusive, pattern or value
 * @property {string} [name]
 * @property {(input: any) => boolean} [check] for custom (gets the lexical form) and value (gets the parsed value)
 * @property {string[]} [values] for in
 * @property {bigint} [value] for maxInclusive and minInclusive
 * @property {RegExp} [pattern] for pattern
 */

/**
 * Datatypes with the same value space object are compared. All functions get parsed values.
 *
 * @typedef {Object} ValueSpace
 * @property {string} [name]
 * @property {(a: any, b: any) => (number|null)} [compare] partial order
 * @property {(a: any, b: any) => boolean} [equals] by default compare is used
 * @property {(a: any, b: any) => number} [order] total order for sorting, by default compare is used
 */

/**
 * A datatype of a plugin, a plain object.
 *
 * @typedef {Object} Datatype
 * @property {string} iri
 * @property {ValueSpace} space
 * @property {(lexical: string, term?: import('@rdfjs/types').Literal) => any} parse returns null for invalid values, must
 * not throw
 * @property {(parsed: any) => string} [format] parsed value to lexical form, required with fromValue
 * @property {(parsed: any) => any} [toValue] parsed value to JavaScript, null if not possible
 * @property {(value: any) => any} [fromValue] JavaScript to parsed value, null if not possible
 * @property {Constraint[]} [constraints]
 */

/**
 * Creates a new datatype in the same value space as the parent.
 *
 * @param {Datatype} parent
 * @param {Partial<Datatype>} definition properties which replace those of the parent, iri is required. The
 * constraints are added to those of the parent.
 * @returns {Datatype}
 * @throws {Error} if there is no new iri
 */
function derive (parent, { constraints = [], ...overrides }) {
  if (!overrides.iri || overrides.iri === parent.iri) {
    throw new Error(`a derived datatype requires its own iri: <${parent.iri}>`)
  }

  return {
    ...parent,
    ...overrides,
    constraints: [...parent.constraints || [], ...constraints]
  }
}

export {
  Registry,
  derive
}
