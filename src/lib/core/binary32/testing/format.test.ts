import { describe, expect, it } from 'vitest'
import { formatExactDecimal, formatHex, formatShortestDecimal, formatSpacedBinary } from '../format'
import { createRandom, hostValueOfBits } from '../../test-support/float32-oracle.testing'

describe('Test 1 - spaced binary and hex [Positive]', () => {
  describe('Given: 12.375 (0x41460000)', () => {
    describe('When: formatted', () => {
      it('Then: binary is spaced s | e | m and hex has the 0x prefix', () => {
        expect(formatSpacedBinary(0x41460000)).toBe('0 10000010 10001100000000000000000')
        expect(formatHex(0x41460000)).toBe('0x41460000')
      })
    })
  })
  describe('Given: -0 and a small pattern', () => {
    describe('When: formatted', () => {
      it('Then: leading zeros are kept', () => {
        expect(formatSpacedBinary(0x80000000)).toBe('1 00000000 00000000000000000000000')
        expect(formatHex(1)).toBe('0x00000001')
      })
    })
  })
})

describe('Test 2 - exact decimal [Positive]', () => {
  const cases: [number, string][] = [
    [0x41460000, '12.375'],
    [0xc1460000, '-12.375'],
    [0x3dcccccd, '0.100000001490116119384765625'],
    [0x3f800000, '1'],
    [0x00000000, '0'],
    [0x80000000, '-0'],
    [0x4b800000, '16777216'],
    [0x7f7fffff, '340282346638528859811704183484516925440'],
    [0x7f800000, 'Infinity'],
    [0xff800000, '-Infinity'],
    [0x7fc00000, 'NaN'],
  ]
  describe.each(cases)('Given: bits %i', (bits, expected) => {
    describe('When: formatted exactly', () => {
      it(`Then: it is ${expected}`, () => {
        expect(formatExactDecimal(bits)).toBe(expected)
      })
    })
  })
  describe('Given: the smallest subnormal', () => {
    describe('When: formatted exactly', () => {
      it('Then: it is 2^-149 written out in full', () => {
        const text = formatExactDecimal(1)
        expect(
          text.startsWith('0.00000000000000000000000000000000000000000000140129846432481707'),
        ).toBe(true)
        expect(text.endsWith('125')).toBe(true)
      })
    })
  })
})

describe('Test 3 - shortest decimal [Positive]', () => {
  const cases: [number, string][] = [
    [0x41460000, '12.375'],
    [0x3dcccccd, '0.1'],
    [0x3f800000, '1'],
    [0x80000000, '-0'],
    [0x00000001, '1e-45'],
    [0x7f7fffff, '3.4028235e+38'],
    [0x4b800000, '16777216'],
    [0x00800000, '1.1754944e-38'],
    [0x7fc00000, 'NaN'],
    [0xff800000, '-Infinity'],
  ]
  describe.each(cases)('Given: bits %i', (bits, expected) => {
    describe('When: the shortest round-tripping decimal is found', () => {
      it(`Then: it is ${expected}`, () => {
        expect(formatShortestDecimal(bits)).toBe(expected)
      })
    })
  })
  describe('Given: 3000 random finite patterns', () => {
    describe('When: the shortest decimal is parsed back by the host', () => {
      it('Then: it returns the same float and is never longer than 9 digits', () => {
        const random = createRandom(7)
        for (let index = 0; index < 3000; index += 1) {
          const bits = Math.floor(random() * 2 ** 32)
          if (Math.floor(bits / 2 ** 23) % 256 === 255) continue
          const text = formatShortestDecimal(bits)
          expect(Math.fround(Number(text)), text).toBe(hostValueOfBits(bits))
          expect(text.replace(/[-.]|e.*$/g, '').replace(/^0+|0+$/g, '').length).toBeLessThanOrEqual(
            9,
          )
        }
      })
    })
  })
})
