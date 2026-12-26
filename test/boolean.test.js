import { strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import booleans from '../boolean.js'

const [boolean] = booleans

describe('boolean', () => {
  it('should order false before true', () => {
    strictEqual(boolean.space.compare(false, true), -1)
    strictEqual(boolean.space.compare(true, true), 0)
  })

  it('should parse and format all lexical forms', () => {
    strictEqual(boolean.parse('1'), true)
    strictEqual(boolean.parse('true'), true)
    strictEqual(boolean.parse('0'), false)
    strictEqual(boolean.format(false), 'false')
  })

  it('should only accept booleans as value', () => {
    strictEqual(boolean.fromValue(false), false)
    strictEqual(boolean.fromValue('true'), null)
  })
})
