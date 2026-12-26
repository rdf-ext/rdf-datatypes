import factory from '@rdfjs/data-model'
import { derive } from '../core.js'
import datatypes from '../index.js'
import geosparql from './geosparql/plugin.js'

// add the plugin to the built-ins, datatypes itself is not changed
const [wktLiteral, geoJSONLiteral] = geosparql
const registry = datatypes.extend(geosparql)
const wkt = value => factory.literal(value, factory.namedNode(wktLiteral.iri))

// check and convert
console.log(registry.isValid(wkt('POINT (16.37 48.21)')))
console.log(registry.isValid(wkt('POINT (16.37)')))

const value = registry.toValue(wkt('LINESTRING (30 10, 10 30)'))
console.log(value)

// plugins are only used with an explicit datatype
console.log(registry.fromValue(value, { datatype: wktLiteral.iri }).value)
console.log(registry.fromValue(value, { datatype: geoJSONLiteral.iri }).value)

// equality of values, independent of the lexical form and datatype
const a = registry.parse(wkt('point(1.0 2.0)'))
const b = registry.parse(factory.literal('{"type":"Point","coordinates":[1,2]}', factory.namedNode(geoJSONLiteral.iri)))
console.log(wktLiteral.space.equals(a, b))

// restrict a datatype of a plugin
const pointLiteral = derive(wktLiteral, {
  iri: 'http://example.org/pointLiteral',
  constraints: [{ type: 'value', name: 'point', check: ({ geometry }) => geometry?.type === 'Point' }]
})
const points = registry.extend(pointLiteral)
const polygon = factory.literal('POLYGON ((0 0, 1 0, 1 1, 0 0))', factory.namedNode(pointLiteral.iri))
console.log(points.isValid(polygon))
