import { describe, expect, it } from 'vitest'
import { composeBits, decodeBits, toDyadic } from '../decode'

describe('Test 1 - decodeBits classes [Positive]', () => {
  const cases: [number, string, bigint, number][] = [
    [0x41460000, 'normal', 0xc60000n | (1n << 23n), 3],
    [0x00000000, 'zero', 0n, 0],
    [0x80000000, 'zero', 0n, 0],
    [0x00000001, 'subnormal', 1n, -126],
    [0x007fffff, 'subnormal', 0x7fffffn, -126],
    [0x00800000, 'normal', 1n << 23n, -126],
    [0x7f7fffff, 'normal', 0xffffffn, 127],
    [0x7f800000, 'inf', 0n, 128],
    [0xff800000, 'inf', 0n, 128],
    [0x7fc00000, 'nan', 0n, 128],
    [0x7f800001, 'nan', 0n, 128],
  ]
  describe.each(cases)('Given: bits %i', (bits, kind, significand, unbiasedExponent) => {
    describe('When: decoded', () => {
      it(`Then: it is ${kind}`, () => {
        const decoded = decodeBits(bits)
        expect(decoded.kind).toBe(kind)
        expect(decoded.significand).toBe(significand)
        expect(decoded.unbiasedExponent).toBe(unbiasedExponent)
      })
    })
  })
  describe('Given: 0xC1460000', () => {
    describe('When: decoded', () => {
      it('Then: sign 1, exponent field 130 and the fraction are split', () => {
        const decoded = decodeBits(0xc1460000)
        expect(decoded.sign).toBe(1)
        expect(decoded.exponentField).toBe(130)
        expect(decoded.fraction).toBe(0x460000)
      })
    })
  })
})

describe('Test 2 - toDyadic [Positive]', () => {
  describe('Given: 12.375 and the smallest subnormal', () => {
    describe('When: converted to significand * 2^exponent', () => {
      it('Then: the products are exact', () => {
        const normalValue = toDyadic(decodeBits(0x41460000))
        expect(normalValue).toEqual({ significand: 12976128n, exponent: -20 })
        const subnormalValue = toDyadic(decodeBits(1))
        expect(subnormalValue).toEqual({ significand: 1n, exponent: -149 })
      })
    })
  })
})

describe('Test 3 - decodeBits rejects bad patterns [Negative]', () => {
  describe('Given: out of range or non-integer numbers', () => {
    describe('When: decoded', () => {
      it('Then: it throws', () => {
        expect(() => decodeBits(-1)).toThrow()
        expect(() => decodeBits(2 ** 32)).toThrow()
        expect(() => decodeBits(1.5)).toThrow()
      })
    })
  })
  describe('Given: infinity or NaN', () => {
    describe('When: toDyadic is called', () => {
      it('Then: it throws because they have no finite value', () => {
        expect(() => toDyadic(decodeBits(0x7f800000))).toThrow()
        expect(() => toDyadic(decodeBits(0x7fc00000))).toThrow()
      })
    })
  })
})

describe('Test 4 - composeBits [Positive]', () => {
  describe('Given: the fields of -12.375', () => {
    describe('When: composed, and given out-of-range fields', () => {
      it('Then: the pattern is 0xC1460000 and bad fields throw', () => {
        expect(composeBits(1, 130, 0x460000)).toBe(0xc1460000)
        expect(() => composeBits(2 as 0, 0, 0)).toThrow()
        expect(() => composeBits(0, 256, 0)).toThrow()
        expect(() => composeBits(0, 0, 2 ** 23)).toThrow()
        expect(() => composeBits(0, 0.5, 0)).toThrow()
      })
    })
  })
})
