// the registry, this module must not import any datatype or DataFactory
import DateTimeValue from '../DateTimeValue.js'
import NumericValue from '../NumericValue.js'
import * as comparison from './comparison.js'
import * as conversion from './conversion.js'

/**
 * @typedef {import('../core.js').Constraint} Constraint
 * @typedef {import('../core.js').Datatype} Datatype
 */

/**
 * The check of each constraint type. All get the lexical form, only "value" gets the parsed value.
 *
 * @type {Record<string, (constraint: any, input: any) => boolean>}
 */
const constraintChecks = {
  custom: (constraint, lexical) => constraint.check(lexical),
  in: (constraint, lexical) => constraint.values.includes(lexical),
  maxInclusive: (constraint, lexical) => BigInt(lexical) <= constraint.value,
  minInclusive: (constraint, lexical) => BigInt(lexical) >= constraint.value,
  pattern: (constraint, lexical) => constraint.pattern.test(lexical),
  // checks the parsed value instead of the lexical form
  value: (constraint, parsed) => constraint.check(parsed)
}

/**
 * An immutable set of datatypes. All conversions and comparisons of literals are done with a registry.
 *
 * @template {NumericValue} [N=NumericValue] the class of the values returned by toNumeric
 */
class Registry {
  #datatypes = new Map()
  #factory
  #Numeric

  /**
   * Creates a registry with the given datatypes.
   *
   * @param {Datatype|ReadonlyArray<Datatype|ReadonlyArray<Datatype>>} [datatypes] datatypes and lists of datatypes
   * @param {Object} [options]
   * @param {import('@rdfjs/types').DataFactory} [options.factory] only required to create terms, needs literal and namedNode
   * @param {typeof NumericValue & (new (...args: any[]) => N)} [options.Numeric] the class of the values returned by
   * toNumeric
   * @throws {Error} if a datatype is invalid or the datatypes are not given as one list
   */
  constructor (datatypes = [], options = {}) {
    if (Array.isArray(options) || /** @type {any} */ (options).iri) {
      throw new Error('the datatypes of a registry must be given as one list, followed by the options')
    }

    this.#factory = options.factory
    this.#Numeric = options.Numeric || NumericValue

    // the list can contain datatypes and lists of datatypes
    for (const datatype of [datatypes].flat(2)) {
      if (!datatype?.iri || !datatype.space || typeof datatype.parse !== 'function') {
        throw new Error(`a datatype requires iri, space and parse: ${datatype?.iri}`)
      }

      if (datatype.fromValue && typeof datatype.format !== 'function') {
        throw new Error(`a datatype with fromValue requires format: ${datatype.iri}`)
      }

      for (const constraint of datatype.constraints || []) {
        if (!Object.hasOwn(constraintChecks, constraint.type)) {
          throw new Error(`unknown constraint type "${constraint.type}" in datatype <${datatype.iri}>`)
        }
      }

      this.#datatypes.set(datatype.iri, datatype)
    }
  }

  /**
   * @returns {Datatype[]} all datatypes, as a new list
   */
  get datatypes () {
    return [...this.#datatypes.values()]
  }

  /**
   * The factory which creates the terms.
   *
   * @type {import('@rdfjs/types').DataFactory}
   * @throws {Error} if the registry has no factory
   */
  get factory () {
    if (!this.#factory) {
      throw new Error('this registry has no factory to create terms')
    }

    return this.#factory
  }

  /**
   * @returns {typeof NumericValue} the class of the values returned by toNumeric
   */
  get Numeric () {
    return this.#Numeric
  }

  /**
   * Compares the values of two literals. Like the other functions below, it can be used as callback.
   *
   * @param {import('@rdfjs/types').Literal} a
   * @param {import('@rdfjs/types').Literal} b
   * @returns {number|null} -1, 0, 1 or null if there is no order
   */
  compare = (a, b) => comparison.compare(this, a, b)

  /**
   * Checks if two terms have the same value.
   *
   * @param {import('@rdfjs/types').Term} [a]
   * @param {import('@rdfjs/types').Term} [b]
   * @returns {boolean|null} null if it can't be decided or a term is missing
   */
  equals = (a, b) => comparison.equals(this, a, b)

  /**
   * Creates a new registry with additional datatypes, the factory and Numeric class are kept.
   *
   * @param {...(Datatype|ReadonlyArray<Datatype>)} plugins replace datatypes with the same IRI
   * @returns {this}
   */
  extend (...plugins) {
    const Class = /** @type {new (datatypes: Datatype[], options: Object) => this} */ (this.constructor)

    return new Class([...this.#datatypes.values(), ...plugins.flat()], { factory: this.#factory, Numeric: this.#Numeric })
  }

  /**
   * Creates a literal from a JavaScript value, a NumericValue or a DateTimeValue.
   *
   * @param {*} value
   * @param {Object} [options]
   * @param {string|import('@rdfjs/types').NamedNode} [options.datatype]
   * @param {string} [options.language]
   * @param {'ltr'|'rtl'} [options.direction]
   * @returns {import('@rdfjs/types').Literal|null} null if the value doesn't fit the datatype
   * @throws {Error} for contradicting language options or if the registry has no factory
   */
  fromValue = (value, options) => conversion.fromValue(this, value, options)

  /**
   * Looks up a datatype.
   *
   * @param {string} iri
   * @returns {Datatype|undefined}
   */
  get (iri) {
    return this.#datatypes.get(iri)
  }

  /**
   * Lists the known datatypes.
   *
   * @returns {string[]} the IRIs of all datatypes
   */
  iris () {
    return [...this.#datatypes.keys()]
  }

  /**
   * Checks the lexical form. Literals with an unknown datatype are valid.
   *
   * @param {import('@rdfjs/types').Term} term
   * @returns {boolean} false for invalid values and other terms
   */
  isValid = term => {
    if (term?.termType !== 'Literal') {
      return false
    }

    return !this.get(term.datatype.value) || this.parse(term) !== null
  }

  /**
   * Total order of all terms, for example for Array.prototype.sort.
   *
   * @param {import('@rdfjs/types').Term} [a]
   * @param {import('@rdfjs/types').Term} [b]
   * @returns {number} negative, 0 or positive
   */
  order = (a, b) => comparison.order(this, a, b)

  /**
   * Parses a literal. The lexical form is used as written, without whitespace processing. Order of the checks:
   * patterns, other lexical constraints, parse, value constraints.
   *
   * @param {import('@rdfjs/types').Term} term
   * @returns {*} the parsed value, null for invalid values, unknown datatypes and other terms
   */
  parse = term => {
    const datatype = term?.termType === 'Literal' && this.get(term.datatype.value)

    if (!datatype) {
      return null
    }

    const constraints = datatype.constraints || []
    const patterns = constraints.filter(({ type }) => type === 'pattern')
    const others = constraints.filter(({ type }) => type !== 'pattern' && type !== 'value')
    const values = constraints.filter(({ type }) => type === 'value')
    const passes = input => constraint => constraintChecks[constraint.type](constraint, input)

    if (![...patterns, ...others].every(passes(term.value))) {
      return null
    }

    const parsed = datatype.parse(term.value, term) ?? null

    return parsed !== null && values.every(passes(parsed)) ? parsed : null
  }

  /**
   * Reads a date or time literal with all its parts.
   *
   * @param {import('@rdfjs/types').Term} term
   * @returns {DateTimeValue|null} null if the term is not a valid date or time literal
   */
  toDateTime = term => DateTimeValue.fromTerm(this, term)

  /**
   * Reads a numeric literal without losing its type.
   *
   * @param {import('@rdfjs/types').Term} term
   * @returns {N|null} an instance of the Numeric class, null if the term is not a valid numeric literal
   */
  toNumeric = term => /** @type {N|null} */ (this.#Numeric.fromTerm(this, term))

  /**
   * Converts a literal to a JavaScript value.
   *
   * @param {import('@rdfjs/types').Term} term
   * @returns {*} the lexical form for unknown datatypes, null if the term is not a literal, the value is invalid or
   * JavaScript can't hold it
   */
  toValue = term => conversion.toValue(this, term)
}

export default Registry
