import { describe, expect, it } from 'vitest'
import { encodeDecimalText } from '../../conversion'
import { type RoundingMode, roundingModes } from '../../shared'
import {
  createRandom,
  exactDecimalOfDouble,
  hostNearestBits,
  oracleBits,
  randomDouble,
} from '../../testing/float32-oracle.testing'
import { unwrapResult } from '../../../../shared/testing/unwrap-result.testing'
import { decodeBits } from '../decode'
import { roundToSingle } from '../encode'

function convertFully(text: string, mode: RoundingMode = 'nearest') {
  return unwrapResult(encodeDecimalText(text, mode))
}

function convert(text: string, mode: RoundingMode = 'nearest'): number {
  return convertFully(text, mode).bits
}

const hex = (bits: number) => bits.toString(16).padStart(8, '0')

function findMismatches(value: number, text: string): string[] {
  return roundingModes
    .filter((mode) => convert(text, mode) !== oracleBits(value, mode))
    .map(
      (mode) => `${value} ${mode}: ${hex(convert(text, mode))} != ${hex(oracleBits(value, mode))}`,
    )
}

describe('Test 1 - fixed conversions, round to nearest [Positive]', () => {
  const cases: [string, number][] = [
    ['12.375', 0x41460000],
    ['-12.375', 0xc1460000],
    ['0.1', 0x3dcccccd],
    ['1', 0x3f800000],
    ['-1', 0xbf800000],
    ['0', 0x00000000],
    ['-0', 0x80000000],
    ['3.4028235e38', 0x7f7fffff],
    ['3.5e38', 0x7f800000],
    ['1e-45', 0x00000001],
    ['1e-46', 0x00000000],
    ['1.17549435e-38', 0x00800000],
    ['16777217', 0x4b800000],
    ['NaN', 0x7fc00000],
    ['Infinity', 0x7f800000],
    ['-Infinity', 0xff800000],
  ]
  describe.each(cases)('Given: "%s"', (text, expected) => {
    describe('When: it is converted', () => {
      it(`Then: the bits are ${expected.toString(16)}`, () => {
        expect(hex(convert(text))).toBe(hex(expected))
      })
    })
  })
  describe('Given: the numeric literals above', () => {
    describe('When: the host converts them', () => {
      it('Then: the host agrees with our bits', () => {
        const numeric = cases.filter(([text]) => !/[a-z]/i.test(text))
        for (const [text] of numeric) {
          expect(hex(convert(text)), text).toBe(hex(hostNearestBits(Number(text))))
        }
      })
    })
  })
})

describe('Test 2 - rounding details [Positive]', () => {
  describe('Given: 16777217 (2^24 + 1), an exact tie', () => {
    describe('When: each mode converts it', () => {
      it('Then: the tie goes to even for nearest and the neighbors follow the mode', () => {
        const nearest = roundToSingle(0, 16777217n, 1n, 'nearest')
        expect(nearest.tie).toBe(true)
        expect(nearest.remainderClass).toBe('half')
        expect(nearest.incremented).toBe(false)
        expect(nearest.flags.inexact).toBe(true)
        expect(roundToSingle(0, 16777217n, 1n, 'up').bits).toBe(0x4b800001)
        expect(roundToSingle(0, 16777217n, 1n, 'down').bits).toBe(0x4b800000)
        expect(roundToSingle(0, 16777217n, 1n, 'chop').bits).toBe(0x4b800000)
      })
    })
  })
  describe('Given: 16777219 (2^24 + 3), a tie whose lower neighbor is odd', () => {
    describe('When: it is rounded to nearest', () => {
      it('Then: it goes up to the even neighbor', () => {
        const result = roundToSingle(0, 16777219n, 1n, 'nearest')
        expect(result.tie).toBe(true)
        expect(result.incremented).toBe(true)
        expect(result.bits).toBe(0x4b800002)
      })
    })
  })
  describe('Given: 16777215.5, which has 25 bits', () => {
    describe('When: it is rounded up', () => {
      it('Then: the carry bumps the exponent and the fraction becomes zero', () => {
        const result = roundToSingle(0, 33554431n, 2n, 'up')
        expect(result.bits).toBe(0x4b800000)
        expect(result.incremented).toBe(true)
      })
    })
  })
  describe('Given: an exact value such as 12.375', () => {
    describe('When: it is converted', () => {
      it('Then: nothing is inexact and the steps are normalize, round, pack', () => {
        const result = roundToSingle(0, 12375n, 1000n, 'nearest')
        expect(result.flags).toEqual({ overflow: false, underflow: false, inexact: false })
        expect(result.remainderClass).toBe('exact')
        expect(result.steps.map((step) => step.id)).toEqual(['normalize', 'round', 'pack'])
        expect(result.steps[0].values.unbiasedExponent).toBe(3)
        expect(result.steps[0].values.biasedExponent).toBe(130)
      })
    })
  })
})

describe('Test 3 - overflow and underflow by mode [Positive]', () => {
  const huge: [RoundingMode, string, number][] = [
    ['nearest', '1e39', 0x7f800000],
    ['chop', '1e39', 0x7f7fffff],
    ['up', '1e39', 0x7f800000],
    ['down', '1e39', 0x7f7fffff],
    ['nearest', '-1e39', 0xff800000],
    ['chop', '-1e39', 0xff7fffff],
    ['up', '-1e39', 0xff7fffff],
    ['down', '-1e39', 0xff800000],
  ]
  describe.each(huge)('Given: mode %s and %s', (mode, text, expected) => {
    describe('When: it is converted', () => {
      it('Then: the overflow rule gives the expected pattern and flag', () => {
        const result = convertFully(text, mode)
        expect(hex(result.bits)).toBe(hex(expected))
        expect(result.flags.overflow).toBe(true)
      })
    })
  })
  const tiny: [RoundingMode, string, number][] = [
    ['chop', '1e-46', 0],
    ['nearest', '1e-46', 0],
    ['up', '1e-46', 1],
    ['down', '1e-46', 0],
    ['chop', '-1e-46', 0x80000000],
    ['up', '-1e-46', 0x80000000],
    ['down', '-1e-46', 0x80000001],
  ]
  describe.each(tiny)(
    'Given: mode %s and %s, below the smallest subnormal',
    (mode, text, expected) => {
      describe('When: it is converted', () => {
        it(`Then: the bits are ${expected.toString(16)}`, () => {
          expect(convert(text, mode)).toBe(expected)
        })
      })
    },
  )
  describe('Given: 1e-46 converted to nearest', () => {
    describe('When: the flags are read', () => {
      it('Then: underflow is reported', () => {
        expect(convertFully('1e-46', 'nearest').flags.underflow).toBe(true)
      })
    })
  })
  describe('Given: 3.4028235e38 and 3.40282357e38 (just above the largest finite)', () => {
    describe('When: they are rounded to nearest', () => {
      it('Then: the first is the largest finite, the second is past the halfway point', () => {
        expect(convert('3.4028235e38')).toBe(0x7f7fffff)
        expect(convert('3.40282357e38')).toBe(0x7f800000)
        expect(convertFully('1e39', 'nearest').flags.overflow).toBe(true)
      })
    })
  })
  describe('Given: the exact limits of the exponent range', () => {
    describe('When: 2^128 and 2^-150 are converted to nearest', () => {
      it('Then: 2^128 overflows and 2^-150 (half the smallest subnormal) ties to zero', () => {
        expect(roundToSingle(0, 2n ** 128n, 1n, 'nearest').flags.overflow).toBe(true)
        const tiny = roundToSingle(0, 1n, 2n ** 150n, 'nearest')
        expect(tiny.bits).toBe(0)
        expect(tiny.tie).toBe(true)
      })
    })
  })
})

describe('Test 4 - invalid arguments [Negative]', () => {
  describe('Given: a negative numerator or a zero denominator', () => {
    describe('When: roundToSingle is called', () => {
      it('Then: it throws because that is a programming error', () => {
        expect(() => roundToSingle(0, -1n, 1n, 'nearest')).toThrow()
        expect(() => roundToSingle(0, 1n, 0n, 'nearest')).toThrow()
      })
    })
  })
  describe('Given: a bad sign or an unknown rounding mode', () => {
    describe('When: roundToSingle is called', () => {
      it('Then: it throws', () => {
        expect(() => roundToSingle(2 as 0, 1n, 1n, 'nearest')).toThrow(/Sign must be 0 or 1/)
        expect(() => roundToSingle(0, 1n, 1n, 'sideways' as 'up')).toThrow(/Unknown rounding mode/)
      })
    })
  })
})

describe('Test 5 - random doubles as exact decimal expansions [Positive]', () => {
  describe('Given: 4000 random doubles written as their exact decimal expansion', () => {
    describe('When: each is converted in all four modes', () => {
      it('Then: every result equals the oracle built from the host nearest float and neighbors', () => {
        const random = createRandom(20260101)
        const failures: string[] = []
        let overflowSeen = 0
        let subnormalSeen = 0
        for (let index = 0; index < 4000; index += 1) {
          const value = randomDouble(random)
          const text = exactDecimalOfDouble(value)
          failures.push(...findMismatches(value, text))
          const nearestKind = decodeBits(convert(text)).kind
          overflowSeen += nearestKind === 'inf' ? 1 : 0
          subnormalSeen += nearestKind === 'subnormal' ? 1 : 0
        }
        expect(failures.slice(0, 5)).toEqual([])
        expect(overflowSeen).toBeGreaterThan(20)
        expect(subnormalSeen).toBeGreaterThan(20)
      })
    })
  })
  describe('Given: short decimal literals like 0.1, 3.14159, 1e-40', () => {
    describe('When: each is converted in all four modes', () => {
      it('Then: the oracle agrees', () => {
        const literals = [
          '0.1',
          '0.2',
          '0.7',
          '3.14159',
          '1e-40',
          '-1e-40',
          '123456.789',
          '-2.5e-39',
          '7e37',
        ]
        for (const text of literals) {
          for (const mode of roundingModes) {
            expect(hex(convert(text, mode)), `${text} ${mode}`).toBe(
              hex(oracleBits(Number(text), mode)),
            )
          }
        }
      })
    })
  })
})
