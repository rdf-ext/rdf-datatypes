// the default registry, the only module which imports a DataFactory
import factory from '@rdfjs/data-model'
import { Registry } from './core.js'
import datatypes from './datatypes.js'

/** The default registry with all built-in datatypes and @rdfjs/data-model as factory. */
const registry = new Registry(datatypes, { factory })

export default registry
