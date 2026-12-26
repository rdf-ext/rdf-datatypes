import compareValues from './lib/compareValues.js'
import * as ns from './lib/namespaces.js'

/**
 * The value space of xsd:boolean, false comes before true.
 *
 * @type {import('./core.js').ValueSpace}
 */
const space = {
  name: 'boolean',
  compare: (a, b) => compareValues(Number(a), Number(b))
}

/**
 * xsd:boolean
 *
 * @type {import('./core.js').Datatype}
 */
const boolean = {
  iri: ns.xsd('boolean'),
  space,
  constraints: [{ type: 'in', values: ['1', 'true', '0', 'false'] }],
  parse: lexical => lexical === 'true' || lexical === '1',
  format: value => String(value),
  fromValue: value => typeof value === 'boolean' ? value : null
}

/** The boolean datatypes. */
export default [boolean]
