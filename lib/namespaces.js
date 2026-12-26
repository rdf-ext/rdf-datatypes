// plain IRI strings, so that no DataFactory is needed

/**
 * Builds an IRI of the RDF namespace.
 *
 * @param {string} term
 * @returns {string} the IRI of the RDF namespace
 */
const rdf = term => `http://www.w3.org/1999/02/22-rdf-syntax-ns#${term}`

/**
 * Builds an IRI of the XSD namespace.
 *
 * @param {string} term
 * @returns {string} the IRI of the XSD namespace
 */
const xsd = term => `http://www.w3.org/2001/XMLSchema#${term}`

export {
  rdf,
  xsd
}
