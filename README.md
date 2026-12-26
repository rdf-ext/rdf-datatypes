# rdf-datatypes

[![build status](https://img.shields.io/github/actions/workflow/status/rdf-ext/rdf-datatypes/test.yaml?branch=master)](https://github.com/rdf-ext/rdf-datatypes/actions/workflows/test.yaml)
[![npm version](https://img.shields.io/npm/v/rdf-datatypes.svg)](https://www.npmjs.com/package/rdf-datatypes)

Convert, compare and validate RDF/JS literals, with support for JavaScript objects and primitives.

Built-in are the XSD string, boolean, numeric, date and time, duration and binary datatypes. More datatypes can
be added with plugins.

## Install

```bash
npm install --save rdf-datatypes
```

## Usage

All functions are methods of a registry, which knows the datatypes and has the DataFactory to create literals.
The default export is a registry with all built-in datatypes and
[`@rdfjs/data-model`](https://github.com/rdfjs-base/data-model).

```js
import factory from '@rdfjs/data-model'
import datatypes from 'rdf-datatypes'

const int = factory.namedNode('http://www.w3.org/2001/XMLSchema#int')

datatypes.toValue(factory.literal('5', int)) // 5
datatypes.toValue(factory.literal(' 5 ', int)) // null
datatypes.isValid(factory.literal(' 5 ', int)) // false
datatypes.fromValue(1.5) // "1.5E0"^^xsd:double
```

- `toValue` returns `null` for invalid values and other terms, and the lexical form for unknown datatypes.
- Lexical forms are used as written, as required by RDF. Surrounding spaces make a number or a date invalid.
- `fromValue` accepts the options `datatype`, `language` and `direction`. It returns `null` if the value doesn't
  fit the datatype, and throws for contradicting options.
- Integers outside the safe range are returned as `bigint`.
- `dateTime`, `dateTimeStamp`, `date`, `gYear` and `gYearMonth` are returned as `Date` for the start of
  the period, in UTC if there is no timezone. Fractions of a millisecond are cut off. `toValue` returns `null`
  for values outside of the range of `Date`.
- A `Date` has no timezone, so converting it back can change the value, even the day: the date `2024-01-01+02:00`
  becomes `2023-12-31`. Use [`toDateTime`](#date-and-time-values) or the [Temporal plugin](#temporal) to keep the
  timezone.
- `time`, `gMonth`, `gDay`, `gMonthDay`, durations and binary values are returned as strings.
- Days which don't exist in the month, like `2024-02-30`, are invalid.
- `Name`, `NCName`, `NMTOKEN`, `ID`, `IDREF` and `ENTITY` are checked against the name rules of XML 1.0. It's not
  checked if an `ID` is unique or if the referenced `ID` or entity exists.
- `QName`, `NOTATION`, `NMTOKENS`, `IDREFS` and `ENTITIES` are not supported.
- XSD strings can't contain `U+0000`, so `xsd:string` and the types derived from it reject it: `toValue` and
  `fromValue` return `null`. `rdf:langString` and `rdf:dirLangString` are not XSD types and accept it.
- Lone surrogates are invalid in all string types.
- `rdf:langString` requires a language, `rdf:dirLangString` also the direction `ltr` or `rtl`. The language tag
  must have the form of `xsd:language`, like `de-CH`. This is less strict than the full grammar of BCP 47.

### Compare

```js
datatypes.compare(one, two) // -1, 0, 1 or null if there is no order
datatypes.equals(one, two) // true, false or null if it can't be decided
terms.sort(datatypes.order)
```

- `compare` works with literals of the same value space: numbers of all numeric types, strings with the same
  language and direction, booleans, each date and time type and durations. Types derived from `xsd:string`
  compare with strings, `xsd:anyURI` doesn't.
- Some values have only a partial order: `compare` returns `null` for `NaN`, for a date with and a date
  without timezone which are less than 14 hours apart, and for durations like one month and 30 days.
- This goes beyond SPARQL, which defines `<` only for numbers, `xsd:string`, `xsd:boolean` and `xsd:dateTime`.
- `equals` returns `null` for different literals with an unknown datatype or an invalid value.
- `compare` and `equals` return `null` if a term is missing.
- `order` is a total order of all terms. Literals are grouped by value space.

### Numeric values

`toValue` returns JavaScript values, which don't tell the XSD type. `toNumeric` returns a `NumericValue`, which
keeps the type and the exact value.

```js
const value = datatypes.toNumeric(term) // "1.0"^^xsd:double

value.isDouble() // true
value.toValue() // 1
value.toInteger() // a new NumericValue
datatypes.fromValue(value) // "1.0E0"^^xsd:double
```

- The type is checked with `isInteger`, `isDecimal`, `isFloat` and `isDouble`. Derived types like `xsd:byte`
  are integers.
- `toValue` returns a `bigint` for integers, a `number` for floats and doubles, and the exact lexical form for
  decimals. `toNumber` may lose precision.
- `toInteger` cuts off the fraction, `toDecimal`, `toFloat` and `toDouble` cast to the other types. `NaN` and
  `INF` can't be cast to integer or decimal.
- `compare` and `equals` take another `NumericValue`.
- `fromValue` keeps the type. A `datatype` can be given, if the value is valid for it, for example `xsd:byte`
  for a small integer.
- Without a registry, `NumericValue.from(value)` from `rdf-datatypes/NumericValue.js` takes a number or bigint.

`toNumeric` returns `null` if the term is not a valid numeric literal.

### Date and time values

`toDateTime` returns a `DateTimeValue` with the parts of a date or time literal, or `null` for other terms.

```js
const value = datatypes.toDateTime(term) // "2024-12-31T24:00:00-05:30"^^xsd:dateTime

value.type // 'dateTime'
value.year // 2025
value.month // 1
value.timezone // '-05:30'
value.timezoneDuration // '-PT5H30M'
value.toDate() // a Date, null outside of the range of Date
value.toValue() // like toValue of the registry: a Date or the lexical form
datatypes.fromValue(value) // "2025-01-01T00:00:00-05:30"^^xsd:dateTime
```

- `year`, `month`, `day`, `hours` and `minutes` are numbers, `seconds` is the exact decimal as string. Parts which
  the type doesn't have are `null`.
- `compare` and `equals` take another `DateTimeValue`.

### Language tags

```js
import { langMatches, sameLanguage } from 'rdf-datatypes/language.js'

langMatches('en-GB', 'en') // true, basic filtering of RFC 4647
sameLanguage(one, two) // language and direction of two literals
```

### Arithmetic

`ArithmeticValue` is a `NumericValue` with `add`, `subtract`, `multiply`, `divide`, `negate`, `abs`, `round`,
`ceil` and `floor`. A registry returns it if it's given as `Numeric` option:

```js
import ArithmeticValue from 'rdf-datatypes/ArithmeticValue.js'
import { Registry } from 'rdf-datatypes/core.js'
import builtins from 'rdf-datatypes/datatypes.js'

const datatypes = new Registry(builtins, { factory, Numeric: ArithmeticValue })
const sum = datatypes.toNumeric(one).add(datatypes.toNumeric(two)).round()

datatypes.fromValue(sum)
ArithmeticValue.from(5n).divide(ArithmeticValue.from(2n)).toValue() // '2.5'
```

The same operations exist as functions for literals, which work with every registry:

```js
import datatypes from 'rdf-datatypes'
import { add, divide, round } from 'rdf-datatypes/arithmetic.js'

add(datatypes, one, two)
round(datatypes, divide(datatypes, one, two))
```

- `add`, `subtract`, `multiply`, `divide`, `negate`, `abs`, `round`, `ceil` and `floor` take numeric literals
  and return a literal, which is created with the factory of the registry. For other terms `null` is returned.
- The XPath type promotion is used. Results are `xsd:integer`, `xsd:decimal`, `xsd:float` or `xsd:double`,
  also for derived types.
- The division of integers results in a decimal, with at most 24 digits after the point. Dividing integers or
  decimals by zero throws.

The arithmetic is not imported by the root export.

### Own registry

Only the root export imports a DataFactory. To use another one, create a registry with `rdf-datatypes/core.js`:

```js
import { Registry } from 'rdf-datatypes/core.js'
import builtins from 'rdf-datatypes/datatypes.js'

const datatypes = new Registry(builtins, { factory })
```

The factory needs the methods `literal` and `namedNode`. It's only required to create literals. A registry can
also have just some of the datatypes:

```js
import boolean from 'rdf-datatypes/boolean.js'
import { Registry } from 'rdf-datatypes/core.js'
import numeric from 'rdf-datatypes/numeric.js'

const datatypes = new Registry([boolean, numeric], { factory })
```

The modules of the datatypes export a list. A single datatype is looked up by its IRI with `datatypes.get(iri)`.

### RDF/JS environment

`rdf-datatypes/Factory.js` adds the object `literals` to an
[RDF/JS environment](https://github.com/rdfjs-base/environment). `literals` is a registry with the built-in
datatypes, which uses the environment to create the literals, so the environment needs a DataFactory.

```js
import DataFactory from '@rdfjs/data-model/Factory.js'
import Environment from '@rdfjs/environment'
import DatatypesFactory from 'rdf-datatypes/Factory.js'

const env = new Environment([DataFactory, DatatypesFactory])

env.literals.toValue(env.literals.fromValue(1)) // 1
env.literals.isValid(term)
env.literals.compare(one, two)
env.literals.equals(one, two)
terms.sort(env.literals.order)

// plugins can be added for the whole environment
env.literals = env.literals.extend(plugin)

// clones keep the plugins, plugins added to a clone don't change the original
const clone = env.clone()
clone.literals = clone.literals.extend(otherPlugin)
```

### Temporal

`rdf-datatypes/temporal-api.js` is a plugin which converts date and time datatypes to and from
[Temporal](https://tc39.es/proposal-temporal/) objects. It is not part of the default set, as not all engines
support Temporal yet.

```js
import datatypes from 'rdf-datatypes'
import temporalApi from 'rdf-datatypes/temporal-api.js'

// without argument globalThis.Temporal is used, a polyfill can be given instead
const registry = datatypes.extend(temporalApi())

const value = registry.toValue(term)

// the datatype is required for Temporal objects
registry.fromValue(value, { datatype: 'http://www.w3.org/2001/XMLSchema#date' })
```

| Datatype | Without timezone | With timezone |
|---|---|---|
| `dateTime` | `PlainDateTime` | `ZonedDateTime` with an offset timezone |
| `dateTimeStamp` | - | `ZonedDateTime` |
| `date` | `PlainDate` | `ZonedDateTime` at the start of the day |
| `time` | `PlainTime` | string |
| `gYearMonth` | `PlainYearMonth` | string |
| `gMonthDay` | `PlainMonthDay` | string |
| `gYear` | string | string |
| durations | `Duration` | |

`gDay` and `gMonth` stay strings. Digits after nanoseconds are cut off.

### Plugins

```js
import { derive, Registry } from 'rdf-datatypes/core.js'
import numeric from 'rdf-datatypes/numeric.js'

const integer = new Registry(numeric).get('http://www.w3.org/2001/XMLSchema#integer')

const even = derive(integer, {
  iri: 'http://example.org/even',
  constraints: [{ type: 'custom', name: 'even', check: lexical => BigInt(lexical) % 2n === 0n }]
})

const datatypes = new Registry([integer, even], { factory })
```

The constraints `minInclusive` and `maxInclusive` can only be used with integer datatypes.

A plugin is a list of plain objects:

| Property | |
|---|---|
| `iri`, `space`, `parse` | required. `parse` returns `null` for invalid values and must not throw |
| `space` | datatypes with the same object are compared. It has a `name` and optional `compare`, `equals` and `order` |
| `format` | required if there is a `fromValue` |
| `toValue`, `fromValue` | conversion from and to JavaScript, `null` if not possible. Without `toValue` the parsed value is returned |
| `constraints` | extra rules, type `value` checks the parsed value, all others the lexical form |

Registries are immutable. `extend` returns a new registry with the same factory and additional datatypes:
`datatypes.extend(plugin)`. The read-only properties `datatypes` and `Numeric` give all datatypes and the class of the values
returned by `toNumeric`.

See [examples/geosparql.js](examples/geosparql.js) for `geo:wktLiteral` and `geo:geoJSONLiteral`.
