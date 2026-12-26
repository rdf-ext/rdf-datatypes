import { deepStrictEqual, strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import { Registry } from '../core.js'
import geosparql from '../examples/geosparql/plugin.js'
import { factory } from './support/literal.js'

const [wktLiteral, geoJSONLiteral] = geosparql
const registry = new Registry(geosparql, { factory })
const parse = (value, datatype = wktLiteral) => {
  return registry.parse(factory.literal(value, factory.namedNode(datatype.iri)))
}

describe('examples/geosparql', () => {
  it('should parse and format all geometry types', () => {
    const forms = [
      'POINT (1 2)',
      'LINESTRING (1 2, 3 4)',
      'POLYGON ((0 0, 1 0, 1 1, 0 0))',
      'MULTIPOINT (1 2, 3 4)',
      'MULTILINESTRING ((1 2, 3 4), (5 6, 7 8))',
      'MULTIPOLYGON (((0 0, 1 0, 1 1, 0 0)))',
      '<http://www.opengis.net/def/crs/EPSG/0/4326> POINT (48 16)',
      '<http://www.opengis.net/def/crs/EPSG/0/4326>',
      ''
    ]

    for (const form of forms) {
      strictEqual(wktLiteral.format(parse(form)), form)
    }
  })

  it('should read both forms of MULTIPOINT', () => {
    deepStrictEqual(parse('MULTIPOINT ((1 2), (3 4))'), parse('multipoint(1 2,3 4)'))
  })

  it('should reject invalid WKT', () => {
    const forms = [
      'CIRCLE (1 2)',
      'POINT',
      'POINT 1 2',
      'POINT (1)',
      'POINT (1 a)',
      'POINT (1 2) x',
      'POINT (1 2',
      'POINT (1 2, 3 4)',
      'LINESTRING ((1 2))',
      'POLYGON (0 0, 1 1)',
      'MULTIPOLYGON (((0 0) x))'
    ]

    for (const form of forms) {
      strictEqual(parse(form), null, form)
    }
  })

  it('should read GeoJSON into the same value space', () => {
    const geometry = parse('{"type":"Point","coordinates":[1,2]}', geoJSONLiteral)

    strictEqual(wktLiteral.space.equals(geometry, parse('POINT (1 2)')), true)
    strictEqual(wktLiteral.space.equals(geometry, parse('POINT (2 1)')), false)
    strictEqual(parse('', geoJSONLiteral).geometry, null)
    strictEqual(parse('{', geoJSONLiteral), null)
    strictEqual(parse('{}', geoJSONLiteral), null)
  })

  it('should create geometries from values', () => {
    const value = { geometry: { type: 'Point', coordinates: [1, 2] } }

    strictEqual(wktLiteral.fromValue(value).crs, 'http://www.opengis.net/def/crs/OGC/1.3/CRS84')
    strictEqual(geoJSONLiteral.format(geoJSONLiteral.fromValue(value)), '{"type":"Point","coordinates":[1,2]}')
    strictEqual(geoJSONLiteral.format(geoJSONLiteral.fromValue({ geometry: null })), '')
    strictEqual(geoJSONLiteral.fromValue({ ...value, crs: 'http://example.org/crs' }), null)
    strictEqual(wktLiteral.fromValue(undefined), null)
    strictEqual(geoJSONLiteral.fromValue(undefined), null)
  })
})
