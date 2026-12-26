// all built-in datatypes, without registry and DataFactory
import binary from './binary.js'
import boolean from './boolean.js'
import numeric from './numeric.js'
import string from './string.js'
import temporal from './temporal.js'

/** All built-in datatypes. */
const datatypes = [...string, ...boolean, ...numeric, ...temporal, ...binary]

export default datatypes
