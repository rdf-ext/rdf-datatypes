import { derive } from './core.js'
import { sameLanguage } from './language.js'
import compareStrings from './lib/compareStrings.js'
import * as ns from './lib/namespaces.js'

/**
 * The value space of the strings. Parsed values are { value, language, direction }.
 *
 * @type {import('./core.js').ValueSpace}
 */
const space = {
  name: 'string',
  compare: (a, b) => sameLanguage(a, b) ? compareStrings(a.value, b.value) : null,
  equals: (a, b) => sameLanguage(a, b) && a.value === b.value,
  order: (a, b) => compareStrings(a.value, b.value) ||
    compareStrings(a.language.toLowerCase(), b.language.toLowerCase()) ||
    compareStrings(a.direction, b.direction)
}

/**
 * IRIs are not strings and have no order.
 *
 * @type {import('./core.js').ValueSpace}
 */
const uriSpace = {
  name: 'anyURI',
  equals: (a, b) => a.value === b.value,
  order: (a, b) => compareStrings(a.value, b.value)
}

// refuses lone surrogates, U+0000 and U+FFFE/U+FFFF with a lookahead, which needs no backtracking entry per
// character and therefore also works for large values
const stringPattern = /^(?![^]*?(?:[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]|[\u0000\ufffe\uffff]))/ // eslint-disable-line no-control-regex
// RDF strings can't have lone surrogates, all other characters are allowed in language strings
const rdfStringPattern = /^(?![^]*?(?:[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]))/
const normalizedStringPattern = /^([^\u000d\u000a\u0009]*)$/ // eslint-disable-line no-control-regex
const tokenPattern = /^(?! |[^]*? $|[^]*? {2})/
// without a repeated group, which would overflow the stack for large values: 1 to 8 letters, followed by parts of 1 to
// 8 letters or digits, which are separated by a single -
const languagePattern = /^(?=[a-zA-Z]{1,8}(?![^-]))(?![^]*?(?:[^a-zA-Z0-9-]|-(?![a-zA-Z0-9])|[a-zA-Z0-9]{9}))/

// the NameStartChar and NameChar productions of XML 1.0, fifth edition, up to U+FFFF
const nameStartChar = ':A-Z_a-z\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u02ff\\u0370-\\u037d\\u037f-\\u1fff' +
  '\\u200c\\u200d\\u2070-\\u218f\\u2c00-\\u2fef\\u3001-\\ud7ff\\uf900-\\ufdcf\\ufdf0-\\ufffd'
const nameChar = `${nameStartChar}\\-.0-9\\u00b7\\u0300-\\u036f\\u203f\\u2040`

// U+10000 to U+EFFFF are allowed everywhere, as surrogate pairs
const supplementaryChar = '[\\ud800-\\udb7f][\\udc00-\\udfff]'
const wrongChar = `[^${nameChar}\\ud800-\\udfff]|[\\ud800-\\udb7f](?![\\udc00-\\udfff])|[\\udb80-\\udbff]|` +
  '(?<![\\ud800-\\udb7f])[\\udc00-\\udfff]'

// like the string pattern, a lookahead for a wrong character works also for large values, the u flag would not
// the combining characters and the zero width joiners are single characters of the ranges
/* eslint-disable no-misleading-character-class */
const namePattern = new RegExp(`^(?=[${nameStartChar}]|${supplementaryChar})(?![^]*?(?:${wrongChar}))`)
const nmTokenPattern = new RegExp(`^(?=[^])(?![^]*?(?:${wrongChar}))`)
/* eslint-enable no-misleading-character-class */
const noColonPattern = /^(?![^]*?:)/

/**
 * Creates a pattern constraint.
 *
 * @param {RegExp} value
 * @returns {import('./core.js').Constraint}
 */
function pattern (value) {
  return { type: 'pattern', pattern: value }
}

/**
 * xsd:string
 *
 * @type {import('./core.js').Datatype}
 */
const string = {
  iri: ns.xsd('string'),
  space,
  constraints: [pattern(stringPattern)],
  parse: (lexical, term) => ({ value: lexical, language: term?.language || '', direction: term?.direction || '' }),
  format: ({ value }) => value,
  toValue: ({ value }) => value,
  fromValue: value => typeof value === 'string' ? { value, language: '', direction: '' } : null
}

/** xsd:normalizedString */
const normalizedString = derive(string, {
  iri: ns.xsd('normalizedString'),
  constraints: [pattern(normalizedStringPattern)]
})
/** xsd:token */
const token = derive(normalizedString, { iri: ns.xsd('token'), constraints: [pattern(tokenPattern)] })
/** xsd:anyURI */
const anyURI = derive(string, { iri: ns.xsd('anyURI'), space: uriSpace })

/**
 * A datatype in the value space of the strings which is not restricted to the rules of xsd:string.
 *
 * @param {string} iri
 * @param {import('./core.js').Constraint[]} [constraints]
 * @returns {import('./core.js').Datatype}
 */
function unrestricted (iri, constraints = []) {
  return { ...string, iri, constraints }
}

/** xsd:language */
const language = unrestricted(ns.xsd('language'), [pattern(languagePattern)])
/** xsd:Name */
const name = unrestricted(ns.xsd('Name'), [pattern(namePattern)])
/** xsd:NCName */
const ncName = derive(name, { iri: ns.xsd('NCName'), constraints: [pattern(noColonPattern)] })
/** xsd:NMTOKEN */
const nmToken = unrestricted(ns.xsd('NMTOKEN'), [pattern(nmTokenPattern)])
// only the lexical form is checked, not if an ID is unique or if the referenced ID or entity exists
/** xsd:ID */
const id = derive(ncName, { iri: ns.xsd('ID') })
/** xsd:IDREF */
const idRef = derive(ncName, { iri: ns.xsd('IDREF') })
/** xsd:ENTITY */
const entity = derive(ncName, { iri: ns.xsd('ENTITY') })
/**
 * A language string requires a language tag, and a base direction only for rdf:dirLangString. The tag must have the
 * form of xsd:language.
 *
 * @param {string} iri
 * @param {(direction: string) => boolean} isDirection
 * @returns {import('./core.js').Datatype}
 */
function languageString (iri, isDirection) {
  return {
    ...unrestricted(iri, [pattern(rdfStringPattern)]),
    parse: (lexical, term) => {
      const valid = languagePattern.test(term?.language || '') && isDirection(term.direction || '')

      return valid ? string.parse(lexical, term) : null
    }
  }
}

/** rdf:langString */
const langString = languageString(ns.rdf('langString'), direction => direction === '')
/** rdf:dirLangString */
const dirLangString = languageString(ns.rdf('dirLangString'), direction => ['ltr', 'rtl'].includes(direction))

/** The string datatypes. */
export default [
  string,
  normalizedString,
  token,
  anyURI,
  language,
  name,
  ncName,
  nmToken,
  id,
  idRef,
  entity,
  langString,
  dirLangString
]
