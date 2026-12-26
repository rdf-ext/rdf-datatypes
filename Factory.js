import { Registry } from './core.js'
import datatypes from './datatypes.js'

/**
 * Adds the object literals to an RDF/JS environment.
 */
class Factory {
  /**
   * Takes over the datatypes of the cloned environment. Called by the environment after init.
   */
  clone (original) {
    const { constructor: Class, datatypes, Numeric } = original.literals

    this.literals = new Class(datatypes, { factory: this, Numeric })
  }

  /**
   * Creates the registry literals, which uses the environment as factory. Called by the environment.
   */
  init () {
    // the environment creates the terms
    this.literals = new Registry(datatypes, { factory: /** @type {any} */ (this) })
  }
}

Factory.exports = []

export default Factory
