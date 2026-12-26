// compare: partial order of values, equals: equality of values, order: total order of terms for sorting
import compareStrings from './compareStrings.js'
import compareValues from './compareValues.js'

const termTypeRank = { BlankNode: 0, NamedNode: 1, Literal: 2, Quad: 3, Variable: 4, DefaultGraph: 5 }

const components = ['subject', 'predicate', 'object', 'graph']

/**
 * Parses a literal and looks up its value space.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Term} term
 * @returns {{parsed: *, space: import('../core.js').ValueSpace}|null} null if the value is unknown
 */
function parseLiteral (registry, term) {
  const parsed = registry.parse(term)

  if (parsed === null) {
    return null
  }

  // only literals can be parsed
  const { datatype } = /** @type {import('@rdfjs/types').Literal} */ (term)

  return { parsed, space: registry.get(datatype.value).space }
}

/**
 * Partial order of the values of two literals.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Literal} a
 * @param {import('@rdfjs/types').Literal} b
 * @returns {number|null} -1, 0, 1 or null if the literals have no order
 */
function compare (registry, a, b) {
  const x = parseLiteral(registry, a)
  const y = parseLiteral(registry, b)

  if (!x || !y || x.space !== y.space || !x.space.compare) {
    return null
  }

  return x.space.compare(x.parsed, y.parsed)
}

/**
 * Combines results with three-valued logic.
 *
 * @param {Array<boolean|null>} results
 * @returns {boolean|null} false if any is false, null if any is unknown, otherwise true
 */
function all (results) {
  if (results.includes(false)) {
    return false
  }

  return results.includes(null) ? null : true
}

/**
 * Equality of the values of two literals.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Literal} a
 * @param {import('@rdfjs/types').Literal} b
 * @returns {boolean|null} null if it can't be decided
 */
function literalEquals (registry, a, b) {
  const x = parseLiteral(registry, a)
  const y = parseLiteral(registry, b)

  if (!x || !y) {
    // the same term is equal, even if the value is unknown
    return a.equals(b) ? true : null
  }

  if (x.space !== y.space) {
    return false
  }

  if (x.space.equals) {
    return x.space.equals(x.parsed, y.parsed)
  }

  if (x.space.compare) {
    return x.space.compare(x.parsed, y.parsed) === 0
  }

  return a.equals(b) ? true : null
}

/**
 * Equality of the values of two terms, quads are compared component-wise.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Term} [a]
 * @param {import('@rdfjs/types').Term} [b]
 * @returns {boolean|null} null if it can't be decided or a term is missing
 */
function equals (registry, a, b) {
  if (!a || !b) {
    return null
  }

  if (a.termType === 'Literal' && b.termType === 'Literal') {
    return literalEquals(registry, a, b)
  }

  if (a.termType === 'Quad' && b.termType === 'Quad') {
    return all(components.map(component => equals(registry, a[component], b[component])))
  }

  return a.equals(b)
}

/**
 * Valid values grouped by value space come first, then all other literals.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Literal} a
 * @param {import('@rdfjs/types').Literal} b
 * @returns {number} 0 if the values don't decide the order
 */
function orderValues (registry, a, b) {
  const x = parseLiteral(registry, a)
  const y = parseLiteral(registry, b)

  if (!x || !y) {
    return Number(!x) - Number(!y)
  }

  const bySpace = compareStrings(x.space.name ?? '', y.space.name ?? '')

  if (bySpace !== 0 || x.space !== y.space) {
    return bySpace
  }

  const sort = x.space.order ?? x.space.compare

  return sort?.(x.parsed, y.parsed) ?? 0
}

/**
 * Total order of literals: value, datatype, lexical form, language, direction.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Literal} a
 * @param {import('@rdfjs/types').Literal} b
 * @returns {number}
 */
function orderLiterals (registry, a, b) {
  return orderValues(registry, a, b) ||
    compareStrings(a.datatype.value, b.datatype.value) ||
    compareStrings(a.value, b.value) ||
    compareStrings(a.language, b.language) ||
    compareStrings(a.direction || '', b.direction || '')
}

/**
 * Total order of all terms, missing terms come first.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Term} [a]
 * @param {import('@rdfjs/types').Term} [b]
 * @returns {number} negative, 0 or positive
 */
function order (registry, a, b) {
  if (!a || !b) {
    return Number(Boolean(a)) - Number(Boolean(b))
  }

  const byType = compareValues(termTypeRank[a.termType], termTypeRank[b.termType])

  if (byType !== 0) {
    return byType
  }

  if (a.termType === 'Literal') {
    return orderLiterals(registry, a, /** @type {import('@rdfjs/types').Literal} */ (b))
  }

  if (a.termType === 'Quad') {
    return components.reduce((result, component) => result || order(registry, a[component], b[component]), 0)
  }

  return compareStrings(a.value, b.value)
}

export {
  compare,
  equals,
  order
}
