// language tags and base directions

/**
 * Basic filtering of RFC 4647, as used by langMatches of SPARQL.
 *
 * @param {string} tag
 * @param {string} range a language range, * matches any non-empty tag
 * @returns {boolean}
 */
function langMatches (tag, range) {
  if (range === '*') {
    return tag !== ''
  }

  const lower = tag.toLowerCase()
  const prefix = range.toLowerCase()

  return lower === prefix || lower.startsWith(`${prefix}-`)
}

/**
 * Compares the language and direction of two literals, tags are not case-sensitive.
 *
 * @param {{language: string, direction?: string}} a
 * @param {{language: string, direction?: string}} b
 * @returns {boolean}
 */
function sameLanguage (a, b) {
  return a.language.toLowerCase() === b.language.toLowerCase() && (a.direction || '') === (b.direction || '')
}

export {
  langMatches,
  sameLanguage
}
