import { describe, expect, it } from 'vitest'
import {
  compareToPower,
  describeLargeInteger,
  floorLogarithm,
  powerOf,
  scaleByPower,
  toBinaryField,
} from '../exact-math'

describe('Test 1 - powerOf [Positive]', () => {
  describe('Given: base 2 and 10 with exponents 0 and 100', () => {
    describe('When: powers are computed', () => {
      it('Then: they are exact BigInts', () => {
        expect(powerOf(2, 0)).toBe(1n)
        expect(powerOf(10, 3)).toBe(1000n)
        expect(powerOf(2, 100)).toBe(1267650600228229401496703205376n)
      })
    })
  })
})

describe('Test 2 - powerOf rejects bad exponents [Negative]', () => {
  describe('Given: a negative or fractional exponent', () => {
    describe('When: powerOf is called', () => {
      it('Then: it throws', () => {
        expect(() => powerOf(2, -1)).toThrow()
        expect(() => powerOf(2, 0.5)).toThrow()
      })
    })
  })
})

describe('Test 3 - floorLogarithm [Positive]', () => {
  const cases: [bigint, bigint, number, number][] = [
    [1n, 1n, 2, 0],
    [7n, 1n, 2, 2],
    [8n, 1n, 2, 3],
    [1n, 8n, 2, -3],
    [1n, 9n, 2, -4],
    [999n, 1n, 10, 2],
    [1000n, 1n, 10, 3],
    [1n, 1000n, 10, -3],
    [1n, 1001n, 10, -4],
  ]
  describe.each(cases)('Given: %s / %s in base %i', (numerator, denominator, base, expected) => {
    describe('When: the floor logarithm is taken', () => {
      it(`Then: it is ${expected}`, () => {
        expect(floorLogarithm(numerator, denominator, base)).toBe(expected)
      })
    })
  })
})

describe('Test 4 - floorLogarithm and compareToPower edges [Negative]', () => {
  describe('Given: zero inputs', () => {
    describe('When: floorLogarithm is called', () => {
      it('Then: it throws', () => {
        expect(() => floorLogarithm(0n, 1n, 2)).toThrow()
        expect(() => floorLogarithm(1n, 0n, 2)).toThrow()
      })
    })
  })
  describe('Given: values just below, at and above a power', () => {
    describe('When: compared with 2^10', () => {
      it('Then: the result is -1, 0 and 1', () => {
        expect(compareToPower(1023n, 1n, 2, 10)).toBe(-1)
        expect(compareToPower(1024n, 1n, 2, 10)).toBe(0)
        expect(compareToPower(1025n, 1n, 2, 10)).toBe(1)
        expect(compareToPower(1n, 1025n, 2, -10)).toBe(-1)
      })
    })
  })
})

describe('Test 5 - scaleByPower [Positive]', () => {
  describe('Given: 3/4 scaled by 10^2, 10^-2 and 10^0', () => {
    describe('When: scaled', () => {
      it('Then: positive exponents grow the numerator and negative ones the denominator', () => {
        expect(scaleByPower(3n, 4n, 10, 2)).toEqual({ numerator: 300n, denominator: 4n })
        expect(scaleByPower(3n, 4n, 10, -2)).toEqual({ numerator: 3n, denominator: 400n })
        expect(scaleByPower(3n, 4n, 10, 0)).toEqual({ numerator: 3n, denominator: 4n })
      })
    })
  })
})

describe('Test 6 - toBinaryField and describeLargeInteger [Positive]', () => {
  describe('Given: small values and a long integer', () => {
    describe('When: formatted', () => {
      it('Then: fields are zero padded, bad ones throw and long integers are shortened', () => {
        expect(toBinaryField(5, 8)).toBe('00000101')
        expect(toBinaryField(5n, 3)).toBe('101')
        expect(() => toBinaryField(8, 3)).toThrow(/does not fit/)
        expect(() => toBinaryField(-1, 8)).toThrow(/negative/)
        expect(describeLargeInteger(123n)).toBe('123')
        expect(describeLargeInteger(10n ** 60n)).toContain('(61 digits)')
      })
    })
  })
})
