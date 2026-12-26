// arithmetic of numeric literals, not imported by default
import ArithmeticValue from './ArithmeticValue.js'

/**
 * An arithmetic operation with two numeric literals.
 *
 * @callback BinaryFunction
 * @param {import('./core.js').Registry} registry
 * @param {import('@rdfjs/types').Term} a
 * @param {import('@rdfjs/types').Term} b
 * @returns {import('@rdfjs/types').Literal|null} null if an argument is not a valid numeric literal
 */

/**
 * An arithmetic operation with one numeric literal.
 *
 * @callback UnaryFunction
 * @param {import('./core.js').Registry} registry
 * @param {import('@rdfjs/types').Term} term
 * @returns {import('@rdfjs/types').Literal|null} null if the argument is not a valid numeric literal
 */

/**
 * The same operation as the method of ArithmeticValue for literals, the result is created with the factory of the
 * registry.
 *
 * @param {string} operator
 * @returns {BinaryFunction}
 */
function binary (operator) {
  return (registry, a, b) => {
    const x = ArithmeticValue.fromTerm(registry, a)
    const y = ArithmeticValue.fromTerm(registry, b)

    return x && y ? registry.fromValue(x[operator](y)) : null
  }
}

/**
 * The same operation as the method of ArithmeticValue for a literal.
 *
 * @param {string} operator
 * @returns {UnaryFunction}
 */
function unary (operator) {
  return (registry, term) => {
    const x = ArithmeticValue.fromTerm(registry, term)

    return x ? registry.fromValue(x[operator]()) : null
  }
}

/**
 * Adds two numeric literals.
 *
 * @type {BinaryFunction}
 */
const add = binary('add')
/**
 * Subtracts two numeric literals.
 *
 * @type {BinaryFunction}
 */
const subtract = binary('subtract')
/**
 * Multiplies two numeric literals.
 *
 * @type {BinaryFunction}
 */
const multiply = binary('multiply')
/**
 * Divides two numeric literals, throws on exact division by zero.
 *
 * @type {BinaryFunction}
 */
const divide = binary('divide')
/**
 * Changes the sign of a numeric literal.
 *
 * @type {UnaryFunction}
 */
const negate = unary('negate')
/**
 * The absolute value of a numeric literal.
 *
 * @type {UnaryFunction}
 */
const abs = unary('abs')
/**
 * Rounds a numeric literal to the closest integer.
 *
 * @type {UnaryFunction}
 */
const round = unary('round')
/**
 * Rounds a numeric literal towards positive infinity.
 *
 * @type {UnaryFunction}
 */
const ceil = unary('ceil')
/**
 * Rounds a numeric literal towards negative infinity.
 *
 * @type {UnaryFunction}
 */
const floor = unary('floor')

export {
  abs,
  add,
  ceil,
  divide,
  floor,
  multiply,
  negate,
  round,
  subtract
}
