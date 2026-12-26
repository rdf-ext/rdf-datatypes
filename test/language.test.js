import { strictEqual } from 'node:assert'
import { describe, it } from 'mocha'
import { langMatches, sameLanguage } from '../language.js'

describe('language', () => {
  describe('langMatches', () => {
    it('should match whole subtags independent of the case', () => {
      strictEqual(langMatches('en', 'EN'), true)
      strictEqual(langMatches('en-GB', 'en'), true)
      strictEqual(langMatches('eng', 'en'), false)
      strictEqual(langMatches('en', 'en-GB'), false)
    })

    it('should match any tag with a wildcard', () => {
      strictEqual(langMatches('de', '*'), true)
      strictEqual(langMatches('', '*'), false)
    })
  })

  describe('sameLanguage', () => {
    it('should compare the language and direction', () => {
      strictEqual(sameLanguage({ language: 'en' }, { language: 'EN', direction: '' }), true)
      strictEqual(sameLanguage({ language: 'en' }, { language: 'de' }), false)
      strictEqual(sameLanguage({ language: 'ar', direction: 'rtl' }, { language: 'ar', direction: 'ltr' }), false)
    })
  })
})
