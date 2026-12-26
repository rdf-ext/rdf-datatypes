import factory from '@rdfjs/data-model'
import * as ns from '../../lib/namespaces.js'

function literal (value, datatype = 'string') {
  return factory.literal(value, factory.namedNode(ns.xsd(datatype)))
}

export {
  factory,
  literal
}
