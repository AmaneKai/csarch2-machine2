import { describe, expect, it } from 'vitest'
import { assertRoundingMode, classifyRemainder, roundQuotient } from '../rounding'
import type { RoundingMode } from '../types'

describe('Test 1 - classifyRemainder [Positive]', () => {
  describe('Given: remainders over a divisor of 10', () => {
    describe('When: classified', () => {
      it('Then: exact, below-half, half and above-half are told apart', () => {
        expect(classifyRemainder(0n, 10n)).toBe('exact')
        expect(classifyRemainder(4n, 10n)).toBe('below-half')
        expect(classifyRemainder(5n, 10n)).toBe('half')
        expect(classifyRemainder(6n, 10n)).toBe('above-half')
      })
    })
  })
})

describe('Test 2 - roundQuotient by mode and sign [Positive]', () => {
  const cases: [string, bigint, bigint, boolean, RoundingMode, bigint][] = [
    ['7/2 positive chop', 7n, 2n, false, 'chop', 3n],
    ['7/2 positive up', 7n, 2n, false, 'up', 4n],
    ['7/2 positive down', 7n, 2n, false, 'down', 3n],
    ['7/2 positive nearest, tie goes to even 4', 7n, 2n, false, 'nearest', 4n],
    ['5/2 positive nearest, tie goes to even 2', 5n, 2n, false, 'nearest', 2n],
    ['7/2 negative chop', 7n, 2n, true, 'chop', 3n],
    ['7/2 negative up moves toward zero', 7n, 2n, true, 'up', 3n],
    ['7/2 negative down moves away from zero', 7n, 2n, true, 'down', 4n],
    ['8/2 exact is never moved', 8n, 2n, false, 'up', 4n],
    ['9/4 below half nearest', 9n, 4n, false, 'nearest', 2n],
    ['11/4 above half nearest', 11n, 4n, false, 'nearest', 3n],
  ]
  describe.each(cases)('Given: %s', (_name, numerator, denominator, negative, mode, expected) => {
    describe('When: rounded', () => {
      it(`Then: the integer is ${expected}`, () => {
        expect(roundQuotient(numerator, denominator, negative, mode).chosen).toBe(expected)
      })
    })
  })
})

describe('Test 3 - roundQuotient rejects bad input [Negative]', () => {
  describe('Given: a negative numerator, zero denominator or unknown mode', () => {
    describe('When: rounded', () => {
      it('Then: it throws', () => {
        expect(() => roundQuotient(-1n, 1n, false, 'up')).toThrow()
        expect(() => roundQuotient(1n, 0n, false, 'up')).toThrow()
        expect(() => roundQuotient(1n, 2n, false, 'sideways' as 'up')).toThrow(/Unknown/)
        expect(() => assertRoundingMode('nearest')).not.toThrow()
      })
    })
  })
})
