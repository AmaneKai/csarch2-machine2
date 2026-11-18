import { describe, expect, it } from 'vitest'
import { expandFractionPart, expandIntegerPart, fractionBitLimit } from '../positional-expansion'

describe('Test 1 - expandIntegerPart [Positive]', () => {
  const cases: [bigint, string, number[]][] = [
    [0n, '0', []],
    [1n, '1', [1]],
    [12n, '1100', [0, 0, 1, 1]],
    [255n, '11111111', [1, 1, 1, 1, 1, 1, 1, 1]],
    [256n, '100000000', [0, 0, 0, 0, 0, 0, 0, 0, 1]],
  ]
  describe.each(cases)('Given: %s', (integer, bits, remainders) => {
    describe('When: divided by 2 repeatedly', () => {
      it(`Then: the bits are ${bits} and the remainders are ${remainders.join(',')}`, () => {
        const expansion = expandIntegerPart(integer)
        expect(expansion.bits).toBe(bits)
        expect(expansion.rows.map((row) => row.remainder)).toEqual(remainders)
      })
    })
  })
})

describe('Test 2 - expandIntegerPart rows [Positive]', () => {
  describe('Given: 12', () => {
    describe('When: divided by 2 repeatedly', () => {
      it('Then: every row has the number, quotient and remainder', () => {
        const rows = expandIntegerPart(12n).rows.map((row) => [
          row.number,
          row.quotient,
          row.remainder,
        ])
        expect(rows).toEqual([
          [12n, 6n, 0],
          [6n, 3n, 0],
          [3n, 1n, 1],
          [1n, 0n, 1],
        ])
      })
    })
  })
})

describe('Test 3 - expandIntegerPart rejects negatives [Negative]', () => {
  describe('Given: -1', () => {
    describe('When: expanded', () => {
      it('Then: it throws', () => {
        expect(() => expandIntegerPart(-1n)).toThrow()
      })
    })
  })
})

describe('Test 4 - expandFractionPart exact [Positive]', () => {
  describe('Given: 0.375 as 375/1000', () => {
    describe('When: multiplied by 2 repeatedly', () => {
      it('Then: the bits are 011 and it stops because the fraction reached zero', () => {
        const expansion = expandFractionPart(375n, 1000n)
        expect(expansion.bits).toBe('011')
        expect(expansion.rows.map((row) => row.bit)).toEqual([0, 1, 1])
        expect(expansion.stoppedBecause).toBe('fraction-reached-zero')
      })
    })
  })
  describe('Given: a zero fraction', () => {
    describe('When: expanded', () => {
      it('Then: there are no rows and it reached zero at once', () => {
        const expansion = expandFractionPart(0n, 1n)
        expect(expansion.rows).toEqual([])
        expect(expansion.stoppedBecause).toBe('fraction-reached-zero')
      })
    })
  })
})

describe('Test 5 - expandFractionPart limit [Positive]', () => {
  describe('Given: 0.1 as 1/10, which never terminates in binary', () => {
    describe('When: expanded with the default limit', () => {
      it('Then: it stops after 64 bits and says the limit was hit', () => {
        const expansion = expandFractionPart(1n, 10n)
        expect(fractionBitLimit).toBe(64)
        expect(expansion.rows).toHaveLength(64)
        expect(expansion.stoppedBecause).toBe('bit-limit')
        expect(expansion.bits.startsWith('0001100110011001100110011001')).toBe(true)
      })
    })
  })
  describe('Given: a fraction that ends exactly at the limit', () => {
    describe('When: 1/8 is expanded with a limit of 3', () => {
      it('Then: it reports that the fraction reached zero, not the limit', () => {
        expect(expandFractionPart(1n, 8n, 3).stoppedBecause).toBe('fraction-reached-zero')
      })
    })
  })
})

describe('Test 6 - expandFractionPart rejects bad input [Negative]', () => {
  const invalid: [string, bigint, bigint, number][] = [
    ['zero denominator', 1n, 0n, 64],
    ['fraction of 1 or more', 10n, 10n, 64],
    ['negative numerator', -1n, 10n, 64],
    ['zero limit', 1n, 10n, 0],
    ['fractional limit', 1n, 10n, 1.5],
  ]
  describe.each(invalid)('Given: %s', (_name, numerator, denominator, limit) => {
    describe('When: expanded', () => {
      it('Then: it throws', () => {
        expect(() => expandFractionPart(numerator, denominator, limit)).toThrow()
      })
    })
  })
})
