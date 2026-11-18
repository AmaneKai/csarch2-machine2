import { describe, expect, it } from 'vitest'
import { errorOf, unwrapResult } from '../../../../shared/testing/unwrap-result.testing'
import { parseDecimal, parseHex32 } from '../parse'

function finiteValueOf(text: string) {
  const parsed = unwrapResult(parseDecimal(text))
  if (parsed.kind !== 'finite') throw new Error('expected a finite value')
  return parsed.value
}

describe('Test 1 - parseDecimal exact fractions [Positive]', () => {
  const cases: [string, boolean, bigint, bigint][] = [
    ['12.375', false, 12375n, 1000n],
    ['-1e-45', true, 1n, 10n ** 45n],
    ['1.5E3', false, 1500n, 1n],
    ['.5', false, 5n, 10n],
    ['5.', false, 5n, 1n],
    ['-0', true, 0n, 1n],
    ['+7', false, 7n, 1n],
  ]
  describe.each(cases)('Given: "%s"', (text, negative, numerator, denominator) => {
    describe('When: it is parsed', () => {
      it(`Then: it is ${numerator}/${denominator} with negative=${negative}`, () => {
        expect(finiteValueOf(text)).toEqual({ negative, numerator, denominator })
      })
    })
  })
})

describe('Test 2 - parseDecimal special words [Positive]', () => {
  const cases: [string, object][] = [
    ['NaN', { kind: 'nan' }],
    ['nan', { kind: 'nan' }],
    ['Infinity', { kind: 'infinity', negative: false }],
    ['-Infinity', { kind: 'infinity', negative: true }],
    ['inf', { kind: 'infinity', negative: false }],
    ['+INF', { kind: 'infinity', negative: false }],
    ['-inf', { kind: 'infinity', negative: true }],
  ]
  describe.each(cases)('Given: "%s"', (text, expected) => {
    describe('When: it is parsed', () => {
      it('Then: it maps to nan or a signed infinity', () => {
        expect(unwrapResult(parseDecimal(text))).toEqual(expected)
      })
    })
  })
})

describe('Test 3 - parseDecimal rejects malformed text [Negative]', () => {
  const malformed = [
    '',
    '   ',
    'abc',
    '1.2.3',
    '--1',
    '1e',
    'e5',
    '.',
    '+',
    '1,5',
    '0x10',
    '1 2',
    '-nan',
  ]
  describe.each(malformed)('Given: "%s"', (text) => {
    describe('When: it is parsed', () => {
      it('Then: it returns an error result with a message', () => {
        expect(errorOf(parseDecimal(text)).length).toBeGreaterThan(0)
      })
    })
  })
})

describe('Test 4 - parseDecimal exponent limit [Negative]', () => {
  const outOfRange = ['1e5001', '1e-5001', '1e99999999999999999999']
  describe.each(outOfRange)('Given: "%s"', (text) => {
    describe('When: it is parsed', () => {
      it('Then: the exponent is reported out of range', () => {
        expect(errorOf(parseDecimal(text))).toMatch(/out of range/)
      })
    })
  })
  describe('Given: input far too long', () => {
    describe('When: it is parsed', () => {
      it('Then: it is rejected as too long', () => {
        expect(errorOf(parseDecimal('1'.repeat(10001)))).toMatch(/too long/)
      })
    })
  })
  describe('Given: a value that is not text', () => {
    describe('When: it is parsed', () => {
      it('Then: it is rejected', () => {
        expect(errorOf(parseDecimal(42 as unknown as string))).toMatch(/must be text/)
      })
    })
  })
})

describe('Test 5 - parseDecimal accepts the exponent limit [Positive]', () => {
  const edges = ['1e5000', '1e-5000']
  describe.each(edges)('Given: "%s"', (text) => {
    describe('When: it is parsed', () => {
      it('Then: it is a finite value', () => {
        expect(unwrapResult(parseDecimal(text)).kind).toBe('finite')
      })
    })
  })
})

describe('Test 6 - parseHex32 [Positive]', () => {
  const cases: [string, number][] = [
    ['41460000', 0x41460000],
    ['0x41460000', 0x41460000],
    ['0XC1460000', 0xc1460000],
    ['ffffffff', 0xffffffff],
    [' 00000000 ', 0],
  ]
  describe.each(cases)('Given: "%s"', (text, expected) => {
    describe('When: it is parsed', () => {
      it(`Then: the unsigned pattern is ${expected}`, () => {
        expect(unwrapResult(parseHex32(text))).toBe(expected)
      })
    })
  })
})

describe('Test 7 - parseHex32 rejects bad input [Negative]', () => {
  const malformed = ['', '4146000', '414600000', '0x4146', 'GGGGGGGG', '4146 000', '-1460000', '0x']
  describe.each(malformed)('Given: "%s"', (text) => {
    describe('When: it is parsed', () => {
      it('Then: it returns an error result', () => {
        expect(errorOf(parseHex32(text)).length).toBeGreaterThan(0)
      })
    })
  })
  describe('Given: "1234"', () => {
    describe('When: it is parsed', () => {
      it('Then: the message names the 8 digit rule', () => {
        expect(errorOf(parseHex32('1234'))).toMatch(/exactly 8 hex digits/)
      })
    })
  })
})
