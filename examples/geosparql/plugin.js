// geo:wktLiteral and geo:geoJSONLiteral as plugin. 2D geometries without GeometryCollection, syntax only.
// A plugin is a list of plain objects, it doesn't need to import anything from rdf-datatypes.

const geo = term => `http://www.opengis.net/ont/geosparql#${term}`

const CRS84 = 'http://www.opengis.net/def/crs/OGC/1.3/CRS84'

// nesting depth of the coordinates of each geometry type
const depths = {
  Point: 0,
  LineString: 1,
  MultiPoint: 1,
  Polygon: 2,
  MultiLineString: 2,
  MultiPolygon: 3
}

function isCoordinates (node, depth) {
  if (!Array.isArray(node)) {
    return false
  }

  if (depth === 0) {
    return node.length === 2 && node.every(Number.isFinite)
  }

  return node.length > 0 && node.every(child => isCoordinates(child, depth - 1))
}

// parsed and JavaScript values are { crs, geometry }, geometry is GeoJSON or null if empty
function geometryValue ({ crs = CRS84, geometry } = {}) {
  if (geometry === null) {
    return { crs, geometry }
  }

  const { type, coordinates } = geometry || {}

  if (!Object.hasOwn(depths, type) || !isCoordinates(coordinates, depths[type])) {
    return null
  }

  return { crs, geometry: { type, coordinates } }
}

// "(1 2, 3 4)" to [[1, 2], [3, 4]]
function parseList (tokens) {
  if (tokens.shift() !== '(') {
    return null
  }

  const list = []
  let separator

  do {
    if (tokens[0] === '(') {
      list.push(parseList(tokens))
    } else {
      list.push(tokens.splice(0, 2).map(Number))
    }

    separator = tokens.shift()
  } while (separator === ',')

  return separator === ')' ? list : null
}

function parseWkt (lexical) {
  const [, crs = CRS84, text] = /^\s*(?:<([^<>\s]*)>)?\s*([^]*?)\s*$/.exec(lexical)

  // an empty literal is an empty geometry
  if (!text) {
    return { crs, geometry: null }
  }

  const [, name, body] = /^([a-z]*)\s*([^]*)$/i.exec(text)
  const type = Object.keys(depths).find(key => key.toUpperCase() === name.toUpperCase())
  const tokens = body.match(/[(),]|[^\s(),]+/g) || []
  let coordinates = parseList(tokens)

  if (!type || !coordinates || tokens.length > 0) {
    return null
  }

  if (type === 'Point') {
    coordinates = coordinates.length === 1 ? coordinates[0] : null
  }

  // both MULTIPOINT (1 2, 3 4) and MULTIPOINT ((1 2), (3 4)) are allowed
  if (type === 'MultiPoint') {
    coordinates = coordinates.map(item => item?.length === 1 ? item[0] : item)
  }

  return geometryValue({ crs, geometry: { type, coordinates } })
}

function formatList (node, depth) {
  return depth === 0 ? node.join(' ') : `(${node.map(child => formatList(child, depth - 1)).join(', ')})`
}

function formatWkt ({ crs, geometry }) {
  const prefix = crs === CRS84 ? '' : `<${crs}> `

  if (!geometry) {
    return prefix.trim()
  }

  const { type, coordinates } = geometry
  const list = formatList(coordinates, depths[type])

  return `${prefix}${type.toUpperCase()} ${type === 'Point' ? `(${list})` : list}`
}

// geometries have no order, they are only equal or not
const geometrySpace = {
  name: 'geometry',
  equals: (a, b) => formatWkt(a) === formatWkt(b)
}

const wktLiteral = {
  iri: geo('wktLiteral'),
  space: geometrySpace,
  parse: parseWkt,
  format: formatWkt,
  fromValue: geometryValue
}

// a second datatype in the same value space: it uses the same parsed format
const geoJSONLiteral = {
  iri: geo('geoJSONLiteral'),
  space: geometrySpace,
  parse: lexical => {
    if (!lexical) {
      return { crs: CRS84, geometry: null }
    }

    try {
      return geometryValue({ geometry: JSON.parse(lexical) })
    } catch (err) {
      return null
    }
  },
  format: ({ geometry }) => geometry ? JSON.stringify(geometry) : '',
  // GeoJSON has no other coordinate reference system
  fromValue: value => value?.crs && value.crs !== CRS84 ? null : geometryValue(value)
}

export default [
  wktLiteral,
  geoJSONLiteral
]
