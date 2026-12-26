import { derive } from './core.js'
import compareNumeric from './lib/compareNumeric.js'
import compareValues from './lib/compareValues.js'
import Decimal from './lib/Decimal.js'
import formatDouble from './lib/formatDouble.js'
import formatFloat from './lib/formatFloat.js'
import * as ns from './lib/namespaces.js'

/**
 * Exact position on the number line: -INF, finite numbers, INF, NaN.
 *
 * @param {{type: import('./core.js').NumericType, value: *}} parsed
 * @returns {any[]} the rank and, for finite numbers, the Decimal
 */
function position ({ type, value }) {
  if (type === 'integer') {
    return [1, new Decimal(value)]
  }

  if (type === 'decimal') {
    return [1, value]
  }

  if (Number.isFinite(value)) {
    return [1, Decimal.fromNumber(value)]
  }

  return [value === -Infinity ? 0 : value === Infinity ? 2 : 3]
}

/**
 * The value space of all numeric datatypes.
 *
 * @type {import('./core.js').ValueSpace}
 */
const space = {
  name: 'numeric',
  /**
   * Without the rounding of the type promotion, which would not be transitive.
   *
   * @param {{type: import('./core.js').NumericType, value: any}} a parsed value
   * @param {{type: import('./core.js').NumericType, value: any}} b parsed value
   * @returns {number}
   */
  order (a, b) {
    const [rankA, x] = position(a)
    const [rankB, y] = position(b)

    return compareValues(rankA, rankB) || (rankA === 1 ? x.compare(y) : 0)
  },
  compare: compareNumeric
}

/**
 * Parses the lexical form of a float or double.
 *
 * @param {string} lexical a valid float or double
 * @returns {number}
 */
function parseDouble (lexical) {
  if (lexical.endsWith('INF')) {
    return lexical.startsWith('-') ? -Infinity : Infinity
  }

  return Number(lexical)
}

const integerPattern = /^([-+]?[0-9]+)$/
const decimalPattern = /^((\+|-)?([0-9]+(\.[0-9]*)?|\.[0-9]+))$/
const floatPattern = /^((\+|-)?([0-9]+(\.[0-9]*)?|\.[0-9]+)([Ee](\+|-)?[0-9]+)?|(\+|-)?INF|NaN)$/

/**
 * xsd:integer
 *
 * @type {import('./core.js').Datatype}
 */
const integer = {
  iri: ns.xsd('integer'),
  space,
  constraints: [{ type: 'pattern', pattern: integerPattern }],
  parse: lexical => ({ type: 'integer', value: BigInt(lexical) }),
  format: ({ value }) => value.toString(),
  // bigint only if a number can't hold the exact value
  toValue: ({ value }) => Number.isSafeInteger(Number(value)) ? Number(value) : value,
  fromValue: value => {
    if (typeof value !== 'bigint' && !Number.isInteger(value)) {
      return null
    }

    return { type: 'integer', value: BigInt(value) }
  }
}

/**
 * xsd:decimal
 *
 * @type {import('./core.js').Datatype}
 */
const decimal = {
  iri: ns.xsd('decimal'),
  space,
  constraints: [{ type: 'pattern', pattern: decimalPattern }],
  parse: lexical => ({ type: 'decimal', value: Decimal.parse(lexical) }),
  format: ({ value }) => value.toString(),
  toValue: ({ value }) => value.toNumber(),
  fromValue: value => {
    if (typeof value === 'bigint') {
      return { type: 'decimal', value: new Decimal(value) }
    }

    return Number.isFinite(value) ? { type: 'decimal', value: Decimal.fromNumber(value) } : null
  }
}

/**
 * Creates the datatype for float or double.
 *
 * @param {'float'|'double'} type
 * @param {(value: number) => number} round rounds to the precision of the type
 * @param {(value: number) => string} format to the canonical lexical form
 * @returns {import('./core.js').Datatype}
 */
function floatingPoint (type, round, format) {
  return {
    iri: ns.xsd(type),
    space,
    constraints: [{ type: 'pattern', pattern: floatPattern }],
    parse: lexical => ({ type, value: round(parseDouble(lexical)) }),
    format: ({ value }) => format(value),
    toValue: ({ value }) => value,
    fromValue: value => typeof value === 'number' ? { type, value: round(value) } : null
  }
}

/** xsd:float */
const float = floatingPoint('float', Math.fround, formatFloat)
/** xsd:double */
const double = floatingPoint('double', value => value, formatDouble)

/**
 * Creates a datatype derived from xsd:integer with a range.
 *
 * @param {string} name the local name of a type derived from xsd:integer
 * @param {bigint|null} min
 * @param {bigint|null} max
 * @returns {import('./core.js').Datatype}
 */
function integerType (name, min, max) {
  const constraints = []

  if (min !== null) {
    constraints.push({ type: 'minInclusive', value: min })
  }

  if (max !== null) {
    constraints.push({ type: 'maxInclusive', value: max })
  }

  return derive(integer, { iri: ns.xsd(name), constraints })
}

/** xsd:nonPositiveInteger */
const nonPositiveInteger = integerType('nonPositiveInteger', null, 0n)
/** xsd:negativeInteger */
const negativeInteger = integerType('negativeInteger', null, -1n)
/** xsd:long */
const long = integerType('long', -(2n ** 63n), 2n ** 63n - 1n)
/** xsd:int */
const int = integerType('int', -(2n ** 31n), 2n ** 31n - 1n)
/** xsd:short */
const short = integerType('short', -(2n ** 15n), 2n ** 15n - 1n)
/** xsd:byte */
const byte = integerType('byte', -(2n ** 7n), 2n ** 7n - 1n)
/** xsd:nonNegativeInteger */
const nonNegativeInteger = integerType('nonNegativeInteger', 0n, null)
/** xsd:unsignedLong */
const unsignedLong = integerType('unsignedLong', 0n, 2n ** 64n - 1n)
/** xsd:unsignedInt */
const unsignedInt = integerType('unsignedInt', 0n, 2n ** 32n - 1n)
/** xsd:unsignedShort */
const unsignedShort = integerType('unsignedShort', 0n, 2n ** 16n - 1n)
/** xsd:unsignedByte */
const unsignedByte = integerType('unsignedByte', 0n, 2n ** 8n - 1n)
/** xsd:positiveInteger */
const positiveInteger = integerType('positiveInteger', 1n, null)

/** The numeric datatypes. */
export default [
  integer,
  decimal,
  float,
  double,
  nonPositiveInteger,
  negativeInteger,
  long,
  int,
  short,
  byte,
  nonNegativeInteger,
  unsignedLong,
  unsignedInt,
  unsignedShort,
  unsignedByte,
  positiveInteger
]
