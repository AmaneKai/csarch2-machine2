import { describe, expect, it } from 'vitest'
import { convertDecimal } from '../convert'
import { errorOf, unwrapResult } from './unwrap-result.testing'

describe('Test 1 - convertDecimal [Positive]', () => {
  const cases: [string, number][] = [
    ['12.375', 0x41460000],
    ['NaN', 0x7fc00000],
    ['-Infinity', 0xff800000],
    ['-0', 0x80000000],
  ]
  describe.each(cases)('Given: "%s"', (text, expected) => {
    describe('When: converted to nearest', () => {
      it(`Then: the bits are ${expected.toString(16)}`, () => {
        expect(unwrapResult(convertDecimal(text, 'nearest')).bits).toBe(expected)
      })
    })
  })
})

describe('Test 2 - convertDecimal bad input [Negative]', () => {
  describe('Given: text that is not a number', () => {
    describe('When: converted', () => {
      it('Then: it returns the parse error instead of throwing', () => {
        expect(errorOf(convertDecimal('abc', 'nearest'))).toMatch(/not a valid decimal/)
      })
    })
  })
})

describe('Test 3 - convertDecimal programming errors [Negative]', () => {
  describe('Given: an unknown rounding mode', () => {
    describe('When: converted', () => {
      it('Then: it throws because that is a bug, not user input', () => {
        expect(() => convertDecimal('1', 'sideways' as 'up')).toThrow(/Unknown rounding mode/)
      })
    })
  })
})
