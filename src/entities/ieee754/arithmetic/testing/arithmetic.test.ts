import { describe, expect, it } from 'vitest'
import { decodeBits, roundToSingle, toDyadic } from '../../binary32'
import {
  type RoundingMode,
  roundingModes,
  type Step,
  scaleByPower,
  toBinaryField,
} from '../../shared'
import {
  createRandom,
  hostNearestBits,
  hostValueOfBits,
} from '../../testing/float32-oracle.testing'
import { errorOf, unwrapResult } from '../../../../shared/testing/unwrap-result.testing'
import { arithmetic } from '../arithmetic'
import type {
  AdditionMethod,
  ArithmeticOperation,
  ArithmeticResult,
  OperandFormat,
  OperandInput,
} from '../arithmetic-types'
import {
  oracleNoGrsSum,
  oracleProductBits,
  oracleSumBits,
  randomBitsNear,
  randomCancellingBits,
  randomFiniteBits,
  toHexText,
} from './arithmetic-oracle.testing'

function operand(format: OperandFormat, text: string): OperandInput {
  return { format, text }
}

function calculate(
  left: [OperandFormat, string],
  right: [OperandFormat, string],
  operation: ArithmeticOperation,
  mode: RoundingMode = 'nearest',
  method: AdditionMethod = 'no-grs',
): ArithmeticResult {
  return unwrapResult(arithmetic(operand(...left), operand(...right), operation, mode, method))
}

function hexOf(bits: number): string {
  return `0x${toHexText(bits).toUpperCase()}`
}

function stepById(result: ArithmeticResult, id: string): Step {
  const step = result.steps.find((candidate) => candidate.id === id)
  if (!step) throw new Error(`No step with id ${id}`)
  return step
}

function hexPairFromText(
  left: string,
  right: string,
): [[OperandFormat, string], [OperandFormat, string]] {
  return [
    ['hex', left],
    ['hex', right],
  ]
}

function hexPair(
  leftBits: number,
  rightBits: number,
): [[OperandFormat, string], [OperandFormat, string]] {
  return [
    ['hex', toHexText(leftBits)],
    ['hex', toHexText(rightBits)],
  ]
}

type Case = [string, OperandFormat, string, OperandFormat, RoundingMode, number]

describe('Test 1 - fixed additions [Positive]', () => {
  const cases: Case[] = [
    ['1.5', 'decimal', '2.25', 'decimal', 'nearest', 0x40700000],
    ['0.1', 'decimal', '0.2', 'decimal', 'nearest', 0x3e99999a],
    ['16777216', 'decimal', '1', 'decimal', 'nearest', 0x4b800000],
    ['16777216', 'decimal', '1', 'decimal', 'up', 0x4b800001],
    ['5.5', 'decimal', '-5.5', 'decimal', 'nearest', 0x00000000],
    ['5.5', 'decimal', '-5.5', 'decimal', 'down', 0x80000000],
    ['00000001', 'hex', '00000001', 'hex', 'nearest', 0x00000002],
    ['3e38', 'decimal', '3e38', 'decimal', 'nearest', 0x7f800000],
    ['3e38', 'decimal', '3e38', 'decimal', 'chop', 0x7f7fffff],
    ['7F800000', 'hex', 'FF800000', 'hex', 'nearest', 0x7fc00000],
    ['0', 'decimal', '-0', 'decimal', 'nearest', 0x00000000],
    ['0', 'decimal', '-0', 'decimal', 'down', 0x80000000],
    ['-0', 'decimal', '-0', 'decimal', 'nearest', 0x80000000],
    ['0', 'decimal', '0', 'decimal', 'down', 0x00000000],
  ]
  describe.each(cases)(
    'Given: %s (%s) + %s (%s), mode %s',
    (left, leftFormat, right, rightFormat, mode, expected) => {
      describe('When: they are added', () => {
        it(`Then: the result is ${hexOf(expected)}`, () => {
          const result = calculate([leftFormat, left], [rightFormat, right], 'add', mode)
          expect(result.bits).toBe(expected)
          expect(result.hex).toBe(hexOf(expected))
        })
      })
    },
  )
})

describe('Test 2 - fixed multiplications [Positive]', () => {
  const cases: Case[] = [
    ['1.5', 'decimal', '2.5', 'decimal', 'nearest', 0x40700000],
    ['-0.1', 'decimal', '0.1', 'decimal', 'nearest', 0xbc23d70b],
    ['3e38', 'decimal', '10', 'decimal', 'nearest', 0x7f800000],
    ['1e-30', 'decimal', '1e-30', 'decimal', 'nearest', 0x00000000],
    ['7F800000', 'hex', '0', 'decimal', 'nearest', 0x7fc00000],
    ['NaN', 'decimal', '2', 'decimal', 'nearest', 0x7fc00000],
    ['-0', 'decimal', '5', 'decimal', 'nearest', 0x80000000],
    ['-5', 'decimal', '-0', 'decimal', 'nearest', 0x00000000],
    ['7F800000', 'hex', 'C0000000', 'hex', 'nearest', 0xff800000],
  ]
  describe.each(cases)(
    'Given: %s (%s) x %s (%s), mode %s',
    (left, leftFormat, right, rightFormat, mode, expected) => {
      describe('When: they are multiplied', () => {
        it(`Then: the result is ${hexOf(expected)}`, () => {
          const result = calculate([leftFormat, left], [rightFormat, right], 'mul', mode)
          expect(result.bits).toBe(expected)
        })
      })
    },
  )
})

describe('Test 3 - output formats and flags [Positive]', () => {
  describe('Given: 1.5 + 2.25', () => {
    describe('When: the result is read', () => {
      it('Then: every format and the operands are filled in', () => {
        const result = calculate(['decimal', '1.5'], ['decimal', '2.25'], 'add')
        expect(result.spacedBinary).toBe('0 10000000 11100000000000000000000')
        expect(result.exactDecimal).toBe('3.75')
        expect(result.shortestDecimal).toBe('3.75')
        expect(result.kind).toBe('normal')
        expect(result.operands.map((item) => item.hex)).toEqual(['0x3FC00000', '0x40100000'])
        expect(result.flags).toEqual({
          invalid: false,
          overflow: false,
          underflow: false,
          inexact: false,
        })
      })
    })
  })
  const flagCases: [string, string, string, ArithmeticOperation, string, boolean][] = [
    ['invalid for Infinity + -Infinity', '7F800000', 'FF800000', 'add', 'invalid', true],
    ['invalid for Infinity x 0', '7F800000', '00000000', 'mul', 'invalid', true],
    ['not invalid for NaN + 1', '7FC00000', '3F800000', 'add', 'invalid', false],
    ['overflow for 3e38 + 3e38', '7F7FFFFF', '7F7FFFFF', 'add', 'overflow', true],
    ['underflow for 1e-30 x 1e-30', '0DA24260', '0DA24260', 'mul', 'underflow', true],
    ['inexact for 1 + 2^-24', '3F800000', '33800000', 'add', 'inexact', true],
    ['exact for 1 + 1', '3F800000', '3F800000', 'add', 'inexact', false],
  ]
  describe.each(flagCases)('Given: %s', (_name, left, right, operation, flag, expected) => {
    describe('When: the operation runs', () => {
      it(`Then: the ${flag} flag is ${expected}`, () => {
        const result = calculate(['hex', left], ['hex', right], operation)
        expect(result.flags[flag as keyof typeof result.flags]).toBe(expected)
      })
    })
  })
})

describe('Test 4 - operand conversion is reported [Positive]', () => {
  describe('Given: decimal operands 0.1 and 1.5', () => {
    describe('When: they are added', () => {
      it('Then: 0.1 is reported as rounded and 1.5 as exact', () => {
        const result = calculate(['decimal', '0.1'], ['decimal', '1.5'], 'add')
        expect(stepById(result, 'convert-a').values).toMatchObject({
          exact: false,
          hex: '0x3DCCCCCD',
        })
        expect(stepById(result, 'convert-b').values).toMatchObject({ exact: true })
        expect(result.operands[0].conversionExact).toBe(false)
        expect(result.operands[1].conversionExact).toBe(true)
      })
    })
  })
  describe('Given: the same decimal operand with different modes', () => {
    describe('When: 0.1 is converted up and down before adding 0', () => {
      it('Then: the converted operand follows the mode', () => {
        const up = calculate(['decimal', '0.1'], ['decimal', '0'], 'add', 'up')
        const down = calculate(['decimal', '0.1'], ['decimal', '0'], 'add', 'down')
        expect(up.operands[0].bits).toBe(0x3dcccccd)
        expect(down.operands[0].bits).toBe(0x3dcccccc)
      })
    })
  })
  describe('Given: hex operands', () => {
    describe('When: they are added', () => {
      it('Then: there are no conversion steps and the conversion fields are null', () => {
        const result = calculate(['hex', '3F800000'], ['hex', '3F800000'], 'add')
        expect(result.steps.some((step) => step.id.startsWith('convert-'))).toBe(false)
        expect(result.operands[0].conversionExact).toBeNull()
      })
    })
  })
})

describe('Test 5 - step order [Positive]', () => {
  const normalAdd = [
    'decode',
    'check-special',
    'align',
    'round-operand',
    'add',
    'normalize',
    'round',
    'result',
  ]
  const normalMultiply = [
    'decode',
    'check-special',
    'sign',
    'exponent-add',
    'multiply-significands',
    'normalize',
    'round',
    'result',
  ]
  const cases: [string, string, string, ArithmeticOperation, string[]][] = [
    ['a normal addition', '3FC00000', '40100000', 'add', normalAdd],
    ['a normal multiplication', '3FC00000', '40200000', 'mul', normalMultiply],
    [
      'an addition with NaN',
      '7FC00000',
      '3F800000',
      'add',
      ['decode', 'check-special', 'special-nan', 'result'],
    ],
    [
      'Infinity + -Infinity',
      '7F800000',
      'FF800000',
      'add',
      ['decode', 'check-special', 'special-invalid', 'result'],
    ],
    [
      'Infinity + 1',
      '7F800000',
      '3F800000',
      'add',
      ['decode', 'check-special', 'special-infinity', 'result'],
    ],
    ['0 + 1', '00000000', '3F800000', 'add', ['decode', 'check-special', 'special-zero', 'result']],
    [
      'x + -x',
      '40A00000',
      'C0A00000',
      'add',
      [
        'decode',
        'check-special',
        'align',
        'round-operand',
        'add',
        'special-cancellation',
        'result',
      ],
    ],
    [
      'Infinity x 0',
      '7F800000',
      '00000000',
      'mul',
      ['decode', 'check-special', 'special-invalid', 'result'],
    ],
    [
      'Infinity x 2',
      '7F800000',
      '40000000',
      'mul',
      ['decode', 'check-special', 'special-infinity', 'result'],
    ],
    ['0 x 2', '00000000', '40000000', 'mul', ['decode', 'check-special', 'special-zero', 'result']],
  ]
  describe.each(cases)('Given: %s', (_name, left, right, operation, expectedOrder) => {
    describe('When: the steps are listed', () => {
      it(`Then: they are ${expectedOrder.join(', ')}`, () => {
        const result = calculate(['hex', left], ['hex', right], operation)
        expect(result.steps.map((step) => step.id)).toEqual(expectedOrder)
      })
    })
  })
})

describe('Test 6 - overflow, underflow and subnormal steps [Positive]', () => {
  const cases: [string, string, string, ArithmeticOperation, string, string][] = [
    ['overflow on addition', '7F7FFFFF', '7F7FFFFF', 'add', 'overflow', 'overflow'],
    ['overflow on multiplication', '7F7FFFFF', '40000000', 'mul', 'overflow', 'overflow'],
    ['underflow to zero', '00000001', '3E800000', 'mul', 'underflow', 'underflow'],
    ['a subnormal result', '00800000', '3F000000', 'mul', 'subnormal-result', 'subnormal-result'],
    ['a subnormal operand', '00000003', '3F800000', 'add', 'subnormal-operands', 'round'],
  ]
  describe.each(cases)('Given: %s', (_name, left, right, operation, extraStep, roundingStep) => {
    describe('When: the steps are read', () => {
      it(`Then: there is a ${extraStep} step and the rounding step is ${roundingStep}`, () => {
        const result = calculate(['hex', left], ['hex', right], operation)
        expect(result.steps.some((step) => step.id === extraStep)).toBe(true)
        expect(result.steps.some((step) => step.id === roundingStep)).toBe(true)
        expect(result.steps.some((step) => step.id === 'round' && roundingStep !== 'round')).toBe(
          false,
        )
      })
    })
  })
  describe('Given: the smallest subnormals added', () => {
    describe('When: the result is a subnormal', () => {
      it('Then: it is exact and the subnormal step says so', () => {
        const result = calculate(['hex', '00000001'], ['hex', '00000001'], 'add')
        expect(result.kind).toBe('subnormal')
        expect(result.flags.inexact).toBe(false)
        expect(stepById(result, 'decode').values.aClass).toBe('subnormal')
        expect(stepById(result, 'subnormal-operands').values.effectiveExponent).toBe(-126)
      })
    })
  })
})

describe('Test 7 - addition step data [Positive]', () => {
  describe('Given: 1.5 + 0.25', () => {
    describe('When: the exponents are aligned', () => {
      it('Then: the smaller operand is shifted right by 2 and nothing is shifted out', () => {
        const result = calculate(['hex', '3FC00000'], ['hex', '3E800000'], 'add')
        const values = stepById(result, 'align').values
        expect(values).toMatchObject({
          shiftedOperand: 'B',
          shiftAmount: 2,
          alignedA: '11000000000000000000000000',
          alignedB: '00100000000000000000000000',
          shiftedOutBits: '00',
        })
        expect(result.bits).toBe(0x3fe00000)
      })
    })
  })
  describe('Given: 1.0 + 1.5 x 2^-24', () => {
    describe('When: the exponents are aligned', () => {
      it('Then: every shifted-out bit is kept and the sum rounds up', () => {
        const result = calculate(
          ['hex', '3F800000'],
          ['hex', '33C00000'],
          'add',
          'nearest',
          'exact',
        )
        const align = stepById(result, 'align').values
        expect(align.shiftAmount).toBe(24)
        expect(align.windowBits).toBe('0'.repeat(24))
        expect(align.shiftedOutBits).toBe('110000000000000000000000')
        expect(stepById(result, 'round').values).toMatchObject({
          remainderClass: 'above-half',
          increment: true,
        })
        expect(result.bits).toBe(0x3f800001)
      })
    })
  })
  describe('Given: 2 + -3', () => {
    describe('When: the signed significands are combined', () => {
      it('Then: the smaller magnitude is subtracted and the sign of the larger wins', () => {
        const result = calculate(['decimal', '2'], ['decimal', '-3'], 'add')
        expect(stepById(result, 'add').values).toMatchObject({
          operation: 'subtract',
          resultSign: 1,
        })
        expect(result.bits).toBe(0xbf800000)
        expect(stepById(result, 'normalize').values.normalizeShift).toBeGreaterThan(0)
      })
    })
  })
  describe('Given: 1.5 + 1.5', () => {
    describe('When: the significands are added', () => {
      it('Then: there is a carry out and normalization shifts right by 1', () => {
        const result = calculate(['decimal', '1.5'], ['decimal', '1.5'], 'add')
        expect(stepById(result, 'add').values.carryOut).toBe(true)
        expect(stepById(result, 'normalize').values.normalizeShift).toBe(-1)
      })
    })
  })
})

describe('Test 8 - multiplication step data [Positive]', () => {
  describe('Given: 1.5 x 2.5', () => {
    describe('When: the steps are read', () => {
      it('Then: the sign, exponents and the 48-bit product are exposed', () => {
        const result = calculate(['decimal', '1.5'], ['decimal', '2.5'], 'mul')
        expect(stepById(result, 'sign').values).toMatchObject({ aSign: 0, bSign: 0, resultSign: 0 })
        expect(stepById(result, 'exponent-add').values).toMatchObject({
          unbiasedExponentSum: 1,
          bias: 127,
          biasedExponent: 128,
        })
        const product = stepById(result, 'multiply-significands').values
        expect(String(product.productBits)).toHaveLength(48)
        expect(String(product.productBits).startsWith('0111100')).toBe(true)
        expect(stepById(result, 'normalize').values.unbiasedExponent).toBe(1)
      })
    })
  })
  describe('Given: -1.5 x 2', () => {
    describe('When: the sign is computed', () => {
      it('Then: it is the XOR of the signs', () => {
        const result = calculate(['decimal', '-1.5'], ['decimal', '2'], 'mul')
        expect(stepById(result, 'sign').values).toMatchObject({ aSign: 1, bSign: 0, resultSign: 1 })
      })
    })
  })
  describe('Given: a subnormal operand', () => {
    describe('When: it is multiplied', () => {
      it('Then: it uses the effective exponent -126', () => {
        const result = calculate(['hex', '00400000'], ['hex', '40000000'], 'mul')
        expect(stepById(result, 'exponent-add').values.aUnbiasedExponent).toBe(-126)
        expect(result.bits).toBe(0x00800000)
      })
    })
  })
})

describe('Test 9 - multiplication partial products [Positive]', () => {
  describe('Given: 1.5 x 2.5', () => {
    describe('When: the multiply step is read', () => {
      it('Then: there are 2 partial products and the running sum ends at the product', () => {
        const result = calculate(['decimal', '1.5'], ['decimal', '2.5'], 'mul')
        const step = stepById(result, 'multiply-significands')
        expect(step.table?.rows).toHaveLength(24)
        expect(step.values.partialProductCount).toBe(2)
        const addedRows = (step.table?.rows ?? []).filter((row) => row[1] === '1')
        expect(addedRows.map((row) => row[0])).toEqual(['21', '23'])
        expect(addedRows[0][2]).toBe(toBinaryField(0xc00000n << 21n, 48))
        expect(addedRows[1][2]).toBe(toBinaryField(0xc00000n << 23n, 48))
        expect(step.table?.rows.at(-1)?.[3]).toBe(step.values.productBits)
      })
    })
  })
  describe('Given: 300 random multiplications including subnormal operands', () => {
    describe('When: the partial products are added up', () => {
      it('Then: they always equal the 48-bit product', () => {
        const random = createRandom(1357)
        const mismatches = Array.from({ length: 300 }, () => {
          const [left, right] = hexPair(randomFiniteBits(random), randomFiniteBits(random))
          const step = stepById(calculate(left, right, 'mul'), 'multiply-significands')
          const rows = step.table?.rows ?? []
          const sum = rows.reduce((total, row) => total + BigInt(`0b${row[2]}`), 0n)
          const lastRunningSum = BigInt(`0b${rows.at(-1)?.[3]}`)
          const product = BigInt(`0b${step.values.productBits}`)
          return sum === product && lastRunningSum === product ? null : `${left[1]} ${right[1]}`
        }).filter((entry) => entry !== null)
        expect(mismatches).toEqual([])
      })
    })
  })
})

describe('Test 10 - rounding step data [Positive]', () => {
  describe('Given: 16777216 + 1, an exact tie', () => {
    describe('When: the rounding step is read', () => {
      it('Then: the neighbors, the choice and the reason are exposed', () => {
        const result = calculate(
          ['decimal', '16777216'],
          ['decimal', '1'],
          'add',
          'nearest',
          'exact',
        )
        expect(stepById(result, 'round').values).toMatchObject({
          lowerNeighborHex: '0x4B800000',
          upperNeighborHex: '0x4B800001',
          chosenNeighbor: 'lower',
          reason: 'tie-to-even',
          tie: true,
        })
      })
    })
  })
  describe('Given: 1.5 + 2.25, which is exact', () => {
    describe('When: the rounding step is read', () => {
      it('Then: the choice is exact', () => {
        const values = stepById(
          calculate(['decimal', '1.5'], ['decimal', '2.25'], 'add'),
          'round',
        ).values
        expect(values).toMatchObject({ chosenNeighbor: 'exact', reason: 'exact', exact: true })
      })
    })
  })
  describe('Given: an inexact sum, 1.0 + 1.5 x 2^-24, in different modes', () => {
    describe('When: the reason is read', () => {
      it('Then: directed modes say "mode" and nearest says "closer"', () => {
        const reasonFor = (mode: RoundingMode) =>
          stepById(
            calculate(['hex', '3F800000'], ['hex', '33C00000'], 'add', mode, 'exact'),
            'round',
          ).values.reason
        expect(reasonFor('nearest')).toBe('closer')
        expect(reasonFor('chop')).toBe('mode')
        expect(reasonFor('up')).toBe('mode')
        expect(reasonFor('down')).toBe('mode')
      })
    })
  })
})

describe('Test 11 - bad input [Negative]', () => {
  const badOperands: [string, OperandInput, OperandInput, RegExp][] = [
    [
      'hex with 7 digits',
      operand('hex', '4146000'),
      operand('hex', '3F800000'),
      /Operand A.*exactly 8 hex digits/,
    ],
    [
      'hex with 9 digits',
      operand('hex', '3F800000'),
      operand('hex', '3F8000000'),
      /Operand B.*exactly 8 hex digits/,
    ],
    ['empty hex', operand('hex', ''), operand('hex', '3F800000'), /Operand A.*empty/],
    ['empty decimal', operand('decimal', '1'), operand('decimal', ''), /Operand B.*empty/],
    [
      'letters',
      operand('decimal', 'abc'),
      operand('decimal', '1'),
      /Operand A.*not a valid decimal/,
    ],
  ]
  describe.each(badOperands)('Given: %s', (_name, left, right, message) => {
    describe('When: the operation runs', () => {
      it('Then: an error result names the operand', () => {
        expect(errorOf(arithmetic(left, right, 'add'))).toMatch(message)
      })
    })
  })
  describe('Given: an unknown operation, mode or format', () => {
    describe('When: the operation runs', () => {
      it('Then: it throws because that is a programming error', () => {
        const one = operand('decimal', '1')
        expect(() => arithmetic(one, one, 'divide' as 'add')).toThrow(/Unknown operation/)
        expect(() => arithmetic(one, one, 'add', 'sideways' as 'up')).toThrow(
          /Unknown rounding mode/,
        )
        expect(() => arithmetic(operand('octal' as 'hex', '1'), one, 'add')).toThrow(
          /Unknown operand format/,
        )
      })
    })
  })
})

describe('Test 12 - random sums against the oracle [Positive]', () => {
  describe.each(roundingModes)(
    'Given: mode %s and 1500 random pairs within 28 exponent steps',
    (mode) => {
      describe('When: each pair is added', () => {
        it('Then: the bits equal the oracle built from the nearest float and its neighbors', () => {
          const random = createRandom(9001)
          const mismatches: string[] = []
          for (let index = 0; index < 1500; index += 1) {
            const leftBits = randomFiniteBits(random)
            const pick = random()
            const rightBits =
              pick < 0.15
                ? randomCancellingBits(random, leftBits)
                : randomBitsNear(random, leftBits, 28)
            const [left, right] = hexPair(leftBits, rightBits)
            const actual = calculate(left, right, 'add', mode, 'exact').bits
            if (actual !== oracleSumBits(leftBits, rightBits, mode)) {
              mismatches.push(`${toHexText(leftBits)}+${toHexText(rightBits)}`)
            }
          }
          expect(mismatches.slice(0, 5)).toEqual([])
        })
      })
    },
  )
})

describe('Test 13 - random products against the oracle [Positive]', () => {
  describe.each(roundingModes)('Given: mode %s and 1500 random pairs', (mode) => {
    describe('When: each pair is multiplied', () => {
      it('Then: the bits equal the oracle, including overflow, underflow and subnormals', () => {
        const random = createRandom(4242)
        const mismatches: string[] = []
        for (let index = 0; index < 1500; index += 1) {
          const leftBits = randomFiniteBits(random)
          const rightBits = randomFiniteBits(random)
          const [left, right] = hexPair(leftBits, rightBits)
          const actual = calculate(left, right, 'mul', mode).bits
          if (actual !== oracleProductBits(leftBits, rightBits, mode)) {
            mismatches.push(`${toHexText(leftBits)}*${toHexText(rightBits)}`)
          }
        }
        expect(mismatches.slice(0, 5)).toEqual([])
      })
    })
  })
})

describe('Test 14 - wide exponent range, round to nearest [Positive]', () => {
  describe('Given: 3000 random finite pairs with any exponents', () => {
    describe('When: each is added and multiplied to nearest', () => {
      it('Then: the bits equal Math.fround of the double sum and product', () => {
        const random = createRandom(555)
        const mismatches: string[] = []
        for (let index = 0; index < 3000; index += 1) {
          const leftBits = randomFiniteBits(random)
          const rightBits = randomFiniteBits(random)
          const [left, right] = hexPair(leftBits, rightBits)
          const leftValue = hostValueOfBits(leftBits)
          const rightValue = hostValueOfBits(rightBits)
          const sum = calculate(left, right, 'add', 'nearest', 'exact').bits
          const product = calculate(left, right, 'mul').bits
          if (sum !== hostNearestBits(leftValue + rightValue))
            mismatches.push(`add ${leftBits} ${rightBits}`)
          if (product !== hostNearestBits(leftValue * rightValue))
            mismatches.push(`mul ${leftBits} ${rightBits}`)
        }
        expect(mismatches.slice(0, 5)).toEqual([])
      })
    })
  })
})

function exactResultOf(result: ArithmeticResult) {
  const values = stepById(result, 'normalize').values
  const integer = BigInt(`0b${values.exactIntegerBits}`)
  const exact = scaleByPower(integer, 1n, 2, Number(values.exactWeightExponent))
  return { sign: Number(values.exactSign) as 0 | 1, ...exact }
}

function finiteRational(bits: number) {
  const decoded = decodeBits(bits)
  if (decoded.kind === 'inf') {
    return scaleByPower(decoded.sign === 1 ? -1n : 1n, 1n, 2, 128)
  }
  const { significand, exponent } = toDyadic(decoded)
  return scaleByPower(decoded.sign === 1 ? -significand : significand, 1n, 2, exponent)
}

function distanceBetween(exactSigned: { numerator: bigint; denominator: bigint }, bits: number) {
  const neighbor = finiteRational(bits)
  const difference =
    exactSigned.numerator * neighbor.denominator - neighbor.numerator * exactSigned.denominator
  return {
    numerator: difference < 0n ? -difference : difference,
    denominator: exactSigned.denominator * neighbor.denominator,
  }
}

describe('Test 15 - step data is consistent with the result [Positive]', () => {
  describe.each(roundingModes)('Given: mode %s and 800 random operations of each kind', (mode) => {
    const random = createRandom(2468)
    const results: ArithmeticResult[] = Array.from({ length: 800 }, (_unused, index) => {
      const leftBits = randomFiniteBits(random)
      const isAddition = index % 2 === 0
      const rightBits = isAddition ? randomBitsNear(random, leftBits, 20) : randomFiniteBits(random)
      const [left, right] = hexPair(leftBits, rightBits)
      return calculate(left, right, isAddition ? 'add' : 'mul', mode)
    })
    const computed = results.filter((result) =>
      result.steps.some((step) => step.id === 'normalize'),
    )

    describe('When: the exact result before rounding is rounded again', () => {
      it('Then: it gives the final bits', () => {
        const mismatches = computed.filter((result) => {
          const exact = exactResultOf(result)
          return (
            roundToSingle(exact.sign, exact.numerator, exact.denominator, mode).bits !== result.bits
          )
        })
        expect(computed.length).toBeGreaterThan(300)
        expect(mismatches).toHaveLength(0)
      })
    })

    describe('When: the chosen neighbor is compared with the mode', () => {
      it('Then: it matches chop, up, down or nearest', () => {
        const violations = computed.filter((result) => {
          const rounding = result.steps.find((step) =>
            ['round', 'overflow', 'underflow', 'subnormal-result'].includes(step.id),
          )
          if (!rounding) return true
          return !chosenNeighborMatchesMode(result, rounding, mode)
        })
        expect(violations).toHaveLength(0)
      })
    })
  })
})

function chosenNeighborMatchesMode(
  result: ArithmeticResult,
  rounding: Step,
  mode: RoundingMode,
): boolean {
  const { chosenNeighbor, lowerNeighborBits, upperNeighborBits } = rounding.values
  if (chosenNeighbor === 'exact') return true
  const exact = exactResultOf(result)
  const exactSigned = {
    numerator: exact.sign === 1 ? -exact.numerator : exact.numerator,
    denominator: exact.denominator,
  }
  const negative = exact.sign === 1
  const expectedByMode: Record<RoundingMode, string> = {
    chop: negative ? 'upper' : 'lower',
    up: 'upper',
    down: 'lower',
    nearest: nearestChoice(exactSigned, Number(lowerNeighborBits), Number(upperNeighborBits)),
  }
  return chosenNeighbor === expectedByMode[mode]
}

function nearestChoice(
  exactSigned: { numerator: bigint; denominator: bigint },
  lowerBits: number,
  upperBits: number,
): string {
  const lowerDistance = distanceBetween(exactSigned, lowerBits)
  const upperDistance = distanceBetween(exactSigned, upperBits)
  const lowerScaled = lowerDistance.numerator * upperDistance.denominator
  const upperScaled = upperDistance.numerator * lowerDistance.denominator
  if (lowerScaled < upperScaled) return 'lower'
  if (upperScaled < lowerScaled) return 'upper'
  return lowerBits % 2 === 0 ? 'lower' : 'upper'
}

describe('Test 16 - addition method selector [Positive]', () => {
  describe('Given: the default call and an explicit method', () => {
    describe('When: the result is read', () => {
      it('Then: the default is the lecture method and the result reports the method used', () => {
        const pair = hexPairFromText('3F800000', '3F800000')
        expect(calculate(...pair, 'add').method).toBe('no-grs')
        expect(calculate(...pair, 'add', 'nearest', 'exact').method).toBe('exact')
      })
    })
  })

  describe('Given: CD810A4D + 4D6FF2F9, where a tie is rounded away and cancellation magnifies it', () => {
    const pair = hexPairFromText('CD810A4D', '4D6FF2F9')
    describe('When: it is added with each method', () => {
      it('Then: the lecture method gives 0xCB910D10 and the exact method 0xCB910D08', () => {
        expect(calculate(...pair, 'add', 'nearest', 'no-grs').bits).toBe(0xcb910d10)
        expect(calculate(...pair, 'add', 'nearest', 'exact').bits).toBe(0xcb910d08)
      })
    })
    describe('When: the round-operand step is read', () => {
      it('Then: it exposes the window, the shifted-out bit, the tie and the rounded bits', () => {
        const result = calculate(...pair, 'add', 'nearest', 'no-grs')
        expect(stepById(result, 'round-operand').values).toMatchObject({
          shiftedOperand: 'B',
          shiftAmount: 1,
          windowBits: '011101111111100101111100',
          shiftedOutBits: '1',
          roundedBits: '011101111111100101111100',
          remainderClass: 'half',
          tie: true,
          increment: false,
          lostPrecision: true,
        })
      })
    })
    describe('When: the flags are read', () => {
      it('Then: the lecture method reports inexact because the operand was rounded, the exact method does not', () => {
        expect(calculate(...pair, 'add', 'nearest', 'no-grs').flags.inexact).toBe(true)
        expect(calculate(...pair, 'add', 'nearest', 'exact').flags.inexact).toBe(false)
      })
    })
  })

  describe('Given: 2.0 + -1.9999999 (all ones), where rounding the shifted operand cancels everything', () => {
    const pair = hexPairFromText('40000000', 'BFFFFFFF')
    describe('When: it is added with each method', () => {
      it('Then: the lecture method gives +0 with the cancellation step and the exact method gives 2^-23', () => {
        const rounded = calculate(...pair, 'add', 'nearest', 'no-grs')
        expect(rounded.bits).toBe(0x00000000)
        expect(rounded.flags.inexact).toBe(true)
        expect(rounded.steps.map((step) => step.id)).toContain('special-cancellation')
        expect(calculate(...pair, 'add', 'nearest', 'exact').bits).toBe(0x34000000)
      })
    })
  })

  describe('Given: operands with the same exponent (nothing is shifted)', () => {
    describe('When: they are added with each method', () => {
      it('Then: both methods agree and the round-operand step says nothing was rounded', () => {
        const pair = hexPairFromText('3FC00000', '3FA00000')
        expect(calculate(...pair, 'add', 'nearest', 'no-grs').bits).toBe(
          calculate(...pair, 'add', 'nearest', 'exact').bits,
        )
        const values = stepById(calculate(...pair, 'add'), 'round-operand').values
        expect(values).toMatchObject({ shiftAmount: 0, lostPrecision: false })
      })
    })
  })

  describe('Given: multiplications', () => {
    describe('When: the method changes', () => {
      it('Then: the product is the same, because the method only applies to addition', () => {
        const random = createRandom(8080)
        const mismatches = Array.from({ length: 200 }, () => {
          const [left, right] = hexPair(randomFiniteBits(random), randomFiniteBits(random))
          const first = calculate(left, right, 'mul', 'nearest', 'no-grs').bits
          const second = calculate(left, right, 'mul', 'nearest', 'exact').bits
          return first === second ? null : `${left[1]} ${right[1]}`
        }).filter((entry) => entry !== null)
        expect(mismatches).toEqual([])
      })
    })
  })

  describe.each(roundingModes)(
    'Given: mode %s and 1500 random pairs with any exponent gap',
    (mode) => {
      describe('When: each pair is added with the lecture method', () => {
        it('Then: the bits and the inexact flag equal the independent reference', () => {
          const random = createRandom(6006)
          const mismatches = Array.from({ length: 1500 }, () => {
            const leftBits = randomFiniteBits(random)
            const rightBits =
              random() < 0.2
                ? randomCancellingBits(random, leftBits)
                : randomBitsNear(random, leftBits, 40)
            const [left, right] = hexPair(leftBits, rightBits)
            const result = calculate(left, right, 'add', mode, 'no-grs')
            const reference = oracleNoGrsSum(leftBits, rightBits, mode)
            const finalInexact = reference.exactValue !== hostValueOfBits(reference.bits)
            const expectedInexact = reference.operandInexact || finalInexact
            const sameBits = result.bits === reference.bits
            const sameFlag =
              decodeBits(reference.bits).kind === 'inf' || result.flags.inexact === expectedInexact
            return sameBits && sameFlag ? null : `${left[1]}+${right[1]}`
          }).filter((entry) => entry !== null)
          expect(mismatches.slice(0, 5)).toEqual([])
        })
      })
    },
  )

  describe('Given: an unknown method', () => {
    describe('When: the operation runs', () => {
      it('Then: it throws because that is a programming error', () => {
        const one = operand('decimal', '1')
        expect(() => arithmetic(one, one, 'add', 'nearest', 'sideways' as 'exact')).toThrow(
          /Unknown addition method/,
        )
      })
    })
  })
})

describe('Test 17 - signalling and quiet NaN [Positive]', () => {
  const cases: [string, string, string, ArithmeticOperation, boolean][] = [
    ['a signalling NaN as the first operand', '7FA00001', '3F800000', 'add', true],
    ['a signalling NaN as the second operand', '3F800000', '7FA00001', 'add', true],
    ['the smallest signalling NaN', '7F800001', '40000000', 'mul', true],
    ['a negative signalling NaN', 'FFA00000', '3F800000', 'add', true],
    ['a quiet NaN with a payload', '7FC00001', '3F800000', 'add', false],
    ['the plain quiet NaN', '7FC00000', '40000000', 'mul', false],
    ['a signalling NaN with a quiet NaN', '7FA00001', '7FC00000', 'add', true],
  ]
  describe.each(cases)('Given: %s', (_name, left, right, operation, invalid) => {
    describe('When: the operation runs', () => {
      it(`Then: the result is the quiet NaN and the invalid flag is ${invalid}`, () => {
        const result = calculate(['hex', left], ['hex', right], operation)
        expect(result.bits).toBe(0x7fc00000)
        expect(result.flags.invalid).toBe(invalid)
        expect(stepById(result, 'special-nan').values.invalid).toBe(invalid)
      })
    })
  })
})

describe('Test 18 - grouped binary output [Positive]', () => {
  describe('Given: 1.5 + 2.25 = 0x40700000', () => {
    describe('When: the grouped forms are read', () => {
      it('Then: the fields are grouped by 4 and the whole word is grouped by 4', () => {
        const result = calculate(['decimal', '1.5'], ['decimal', '2.25'], 'add')
        expect(result.groupedBinary).toBe('0 1000 0000 111 0000 0000 0000 0000 0000')
        expect(result.nibbleBinary).toBe('0100 0000 0111 0000 0000 0000 0000 0000')
        expect(stepById(result, 'result').values.groupedBinary).toBe(result.groupedBinary)
      })
    })
  })
})
