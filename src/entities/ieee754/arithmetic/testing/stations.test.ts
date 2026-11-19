import { describe, expect, it } from 'vitest'
import { createRandom, hostValueOfBits } from '../../testing/float32-oracle.testing'
import { unwrapResult } from '../../../../shared/testing/unwrap-result.testing'
import type { Step } from '../../shared'
import { arithmetic } from '../arithmetic'
import type { ArithmeticOperation, ArithmeticResult } from '../arithmetic-types'
import {
  randomBitsNear,
  randomCancellingBits,
  randomFiniteBits,
  toHexText,
} from './arithmetic-oracle.testing'

const exactMethod = 'exact'

function run(
  leftBits: number,
  rightBits: number,
  operation: ArithmeticOperation,
): ArithmeticResult {
  return unwrapResult(
    arithmetic(
      { format: 'hex', text: toHexText(leftBits) },
      { format: 'hex', text: toHexText(rightBits) },
      operation,
      'nearest',
      exactMethod,
    ),
  )
}

function step(result: ArithmeticResult, id: string): Step | undefined {
  return result.steps.find((candidate) => candidate.id === id)
}

/** Value of the rounded digits read back as 1.xxx times 2^exponent, computed exactly in a double. */
function valueOfRoundedDigits(roundedBits: string, exponent: number, negative: boolean): number {
  const magnitude = Number(BigInt(`0b${roundedBits}`)) * 2 ** (exponent - (roundedBits.length - 1))
  return negative ? -magnitude : magnitude
}

describe('Test 1 - the rounded digits rebuild the result [Positive]', () => {
  describe.each(['add', 'mul'] as const)('Given: random finite operands for %s', (operation) => {
    describe('When: the round step is read', () => {
      it('Then: roundedBits and exponentAfterRound equal the Math.fround oracle value', () => {
        const random = createRandom(operation === 'add' ? 11 : 12)
        let checked = 0
        for (let attempt = 0; attempt < 400; attempt += 1) {
          const leftBits = randomFiniteBits(random)
          const rightBits =
            operation === 'add' ? randomBitsNear(random, leftBits, 30) : randomFiniteBits(random)
          const result = run(leftBits, rightBits, operation)
          const rounding = step(result, 'round')
          if (!rounding) continue
          const negative = result.bits >>> 31 === 1
          const rebuilt = valueOfRoundedDigits(
            String(rounding.values.roundedBits),
            Number(rounding.values.exponentAfterRound),
            negative,
          )
          expect(rebuilt).toBe(hostValueOfBits(result.bits))
          checked += 1
        }
        expect(checked).toBeGreaterThan(200)
      })
    })
  })
})

describe('Test 2 - a round that carries into a new digit [Positive]', () => {
  describe('Given: 16777215 + 0.5, whose 24 kept digits are all 1 and the dropped half rounds up', () => {
    describe('When: the round step is read', () => {
      it('Then: the digits become 1000...0 and the exponent goes up by 1', () => {
        const result = run(0x4b7fffff, 0x3f000000, 'add')
        const rounding = step(result, 'round')
        expect(rounding?.values.carriedOut).toBe(true)
        expect(rounding?.values.roundedBits).toBe(`1${'0'.repeat(23)}`)
        expect(Number(rounding?.values.exponentAfterRound)).toBe(
          Number(rounding?.values.exponentBeforeRound) + 1,
        )
        expect(result.bits).toBe(0x4b800000)
      })
    })
  })
  describe('Given: 1.5 + 2.25, which needs no carry', () => {
    describe('When: the round step is read', () => {
      it('Then: carriedOut is false and the exponent is unchanged', () => {
        const rounding = step(run(0x3fc00000, 0x40100000, 'add'), 'round')
        expect(rounding?.values.carriedOut).toBe(false)
        expect(rounding?.values.exponentAfterRound).toBe(rounding?.values.exponentBeforeRound)
      })
    })
  })
})

describe('Test 3 - a subtraction that cancels leading digits [Positive]', () => {
  describe('Given: 1.0000001 - 1', () => {
    describe('When: the normalize step is read', () => {
      it('Then: it shifts left by the number of cancelled digits and the exponent drops by that many', () => {
        const result = run(0x3f800001, 0xbf800000, 'add')
        const normalize = step(result, 'normalize')
        expect(normalize?.values.shiftDirection).toBe('left')
        const shift = Number(normalize?.values.normalizeShift)
        expect(shift).toBeGreaterThan(10)
        expect(
          Number(normalize?.values.exponentBefore) - Number(normalize?.values.exponentAfter),
        ).toBe(shift)
        expect(hostValueOfBits(result.bits)).toBe(Math.fround(Math.fround(1.0000001192092896) - 1))
      })
    })
  })
  describe('Given: random cancelling pairs', () => {
    describe('When: the normalize step is read', () => {
      it('Then: exponentBefore - exponentAfter equals the left shift', () => {
        const random = createRandom(5)
        for (let attempt = 0; attempt < 200; attempt += 1) {
          const leftBits = randomFiniteBits(random)
          const result = run(leftBits, randomCancellingBits(random, leftBits), 'add')
          const normalize = step(result, 'normalize')
          if (!normalize) continue
          const shift = Number(normalize.values.normalizeShift)
          expect(
            Number(normalize.values.exponentBefore) - Number(normalize.values.exponentAfter),
          ).toBe(shift)
        }
      })
    })
  })
})

describe('Test 4 - the column carries reproduce the sum [Positive]', () => {
  describe('Given: random additions and subtractions', () => {
    describe('When: every column is recomputed from the aligned digits and the carries', () => {
      it('Then: each sum digit and each carry or borrow matches the engine', () => {
        const random = createRandom(21)
        let checked = 0
        for (let attempt = 0; attempt < 300; attempt += 1) {
          const leftBits = randomFiniteBits(random)
          const rightBits =
            attempt % 2 === 0
              ? randomBitsNear(random, leftBits, 30)
              : randomCancellingBits(random, leftBits)
          const result = run(leftBits, rightBits, 'add')
          const align = step(result, 'align')
          const add = step(result, 'add')
          if (!align || !add) continue
          const subtracting = add.title.startsWith('Subtract')
          const highIsA = add.values.minuendLabel === 'A'
          const width = Number(align.values.alignedWidth) + 1
          const high = String(highIsA ? align.values.alignedA : align.values.alignedB).padStart(
            width,
            '0',
          )
          const low = String(highIsA ? align.values.alignedB : align.values.alignedA).padStart(
            width,
            '0',
          )
          const sum = String(add.values.sumBits).padStart(width, '0')
          const carries = String(add.values.carries)
          for (let column = 0; column < width; column += 1) {
            const highBit = Number(high[column])
            const lowBit = Number(low[column])
            const carryIn = column + 1 < width ? Number(carries[column + 1]) : 0
            const digit = highBit ^ lowBit ^ carryIn
            const carryOut = subtracting
              ? ((1 - highBit) & lowBit) | ((1 - (highBit ^ lowBit)) & carryIn)
              : (highBit & lowBit) | ((highBit ^ lowBit) & carryIn)
            expect(Number(sum[column])).toBe(digit)
            expect(Number(carries[column])).toBe(carryOut)
          }
          checked += 1
        }
        expect(checked).toBeGreaterThan(150)
      })
    })
  })
})

describe('Test 5 - the normalize step names the exponent change for products [Positive]', () => {
  describe('Given: 1.5 x 1.5 whose product 2.25 has two digits before the point', () => {
    describe('When: the normalize step is read', () => {
      it('Then: it shifts right by 1 and the exponent goes up by 1', () => {
        const normalize = step(run(0x3fc00000, 0x3fc00000, 'mul'), 'normalize')
        expect(normalize?.values.shiftDirection).toBe('right')
        expect(Number(normalize?.values.exponentAfter)).toBe(
          Number(normalize?.values.exponentBefore) + 1,
        )
      })
    })
  })
})
