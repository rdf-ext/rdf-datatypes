import DateTimeValue from '../DateTimeValue.js'
import NumericValue from '../NumericValue.js'
import * as ns from './namespaces.js'

/**
 * Converts a literal to a JavaScript value.
 *
 * @param {import('../core.js').Registry} registry
 * @param {import('@rdfjs/types').Term} term
 * @returns {*} null if the term is not a literal, the value is invalid or JavaScript can't hold it
 */
function toValue (registry, term) {
  if (term?.termType !== 'Literal') {
    return null
  }

  const datatype = registry.get(term.datatype.value)

  if (!datatype) {
    return term.value
  }

  const parsed = registry.parse(term)

  if (parsed === null) {
    return null
  }

  return datatype.toValue ? datatype.toValue(parsed) : parsed
}

/**
 * Plugins are only used with an explicit datatype, so this doesn't depend on the registry.
 *
 * @param {*} value
 * @returns {string|null} the IRI of the default datatype of the value
 */
function defaultDatatype (value) {
  if (typeof value === 'string') {
    return ns.xsd('string')
  }

  if (typeof value === 'boolean') {
    return ns.xsd('boolean')
  }

  if (typeof value === 'bigint' || Number.isInteger(value)) {
    return ns.xsd('integer')
  }

  if (typeof value === 'number') {
    return ns.xsd('double')
  }

  if (value instanceof Date) {
    return ns.xsd('dateTime')
  }

  return null
}

/**
 * Creates a literal with a language and optional direction.
 *
 * @param {import('../core.js').Registry} registry
 * @param {*} value
 * @param {Object} options
 * @param {string} [options.datatype]
 * @param {string} [options.language]
 * @param {'ltr'|'rtl'} [options.direction]
 * @returns {import('@rdfjs/types').Literal|null} null if the value is not a string or not valid
 * @throws {Error} without language or with another datatype, which is a programming mistake
 */
function languageLiteral (registry, value, { datatype, language, direction }) {
  const expected = ns.rdf(direction ? 'dirLangString' : 'langString')

  // contradicting options are a programming mistake, unlike a value which doesn't fit
  if (!language || (datatype && datatype !== expected)) {
    throw new Error('a language string requires a language and no other datatype')
  }

  if (typeof value !== 'string') {
    return null
  }

  const term = registry.factory.literal(value, direction ? { language, direction } : language)

  return registry.isValid(term) ? term : null
}

/**
 * NumericValue and DateTimeValue keep their type, casts to other types have to be done before.
 *
 * @param {import('../core.js').Registry} registry
 * @param {NumericValue|DateTimeValue} value
 * @param {string} [iri] the datatype, by default the type of the value
 * @returns {import('@rdfjs/types').Literal|null} null if the value doesn't fit the datatype
 */
function typedLiteral (registry, value, iri) {
  const { factory } = registry

  // the canonical lexical form, which doesn't require the datatype in the registry
  if (!iri) {
    return factory.literal(value.toString(), factory.namedNode(ns.xsd(value.type)))
  }

  const definition = registry.get(iri)
  const space = value instanceof NumericValue ? 'numeric' : value.type

  if (definition?.space.name === space) {
    const parsed = registry.parse(factory.literal(value.toString(), factory.namedNode(iri)))

    if (parsed !== null) {
      return factory.literal(definition.format(parsed), factory.namedNode(iri))
    }
  }

  return null
}

/**
 * Creates a literal from a value.
 *
 * @param {import('../core.js').Registry} registry
 * @param {*} value
 * @param {Object} [options]
 * @param {string|import('@rdfjs/types').NamedNode} [options.datatype]
 * @param {string} [options.language]
 * @param {'ltr'|'rtl'} [options.direction]
 * @returns {import('@rdfjs/types').Literal|null} null if the value doesn't fit the datatype
 * @throws {Error} for contradicting language options or if the registry has no factory
 */
function fromValue (registry, value, { datatype, language, direction } = {}) {
  const { factory } = registry
  let iri = typeof datatype === 'string' ? datatype : datatype?.value

  if (language || direction) {
    return languageLiteral(registry, value, { datatype: iri, language, direction })
  }

  if (value instanceof NumericValue || value instanceof DateTimeValue) {
    return typedLiteral(registry, value, iri)
  }

  iri = iri || defaultDatatype(value)

  if (iri === null) {
    return null
  }

  const definition = registry.get(iri)
  let lexical = null

  if (definition) {
    const parsed = definition.fromValue?.(value) ?? null

    lexical = parsed === null ? null : definition.format(parsed)
  } else if (typeof value === 'string') {
    lexical = value
  }

  const term = lexical === null ? null : factory.literal(lexical, factory.namedNode(iri))

  return term && registry.isValid(term) ? term : null
}

export {
  fromValue,
  toValue
}
