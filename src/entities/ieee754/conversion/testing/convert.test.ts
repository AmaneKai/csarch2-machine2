import { describe, expect, it } from 'vitest'
import { decodeBits } from '../../binary32'
import type { ConversionResult, RoundingMode, Step } from '../../shared'
import { roundingModes } from '../../shared'
import {
  createRandom,
  exactDecimalOfDouble,
  hostNearestBits,
  oracleBits,
  randomDouble,
} from '../../testing/float32-oracle.testing'
import { errorOf, unwrapResult } from '../../../../shared/testing/unwrap-result.testing'
import { convertDecimal } from '../convert'

function convertFully(text: string, mode: RoundingMode = 'nearest'): ConversionResult {
  return unwrapResult(convertDecimal(text, mode))
}

function stepById(result: ConversionResult, id: string): Step {
  const step = result.steps.find((candidate) => candidate.id === id)
  if (!step) throw new Error(`No step with id ${id}`)
  return step
}

function hexText(bits: number): string {
  return `0x${bits.toString(16).toUpperCase().padStart(8, '0')}`
}

function columnOf(step: Step, columnName: string): string[] {
  if (!step.table) throw new Error(`Step ${step.id} has no table`)
  const columnIndex = step.table.columns.indexOf(columnName)
  return step.table.rows.map((row) => row[columnIndex])
}

function rebuildBinaryString(result: ConversionResult): string {
  const integerBits = [...columnOf(stepById(result, 'integer-division'), 'remainder')].reverse()
  const fractionBits = columnOf(stepById(result, 'fraction-multiplication'), 'bit')
  const integerText = integerBits.length === 0 ? '0' : integerBits.join('')
  return `${integerText}.${fractionBits.length === 0 ? '0' : fractionBits.join('')}`
}

describe('Test 1 - expected hex for fixed inputs [Positive]', () => {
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
    describe('When: it is converted with the default mode', () => {
      it(`Then: the hex is ${hexText(expected)}`, () => {
        const result = convertFully(text)
        expect(result.bits).toBe(expected)
        expect(result.hex).toBe(hexText(expected))
      })
    })
  })
})

describe('Test 2 - output formats [Positive]', () => {
  describe('Given: 12.375', () => {
    describe('When: it is converted', () => {
      it('Then: every output format is filled in', () => {
        const result = convertFully('12.375')
        expect(result.spacedBinary).toBe('0 10000010 10001100000000000000000')
        expect(result.kind).toBe('normal')
        expect(result.exactDecimal).toBe('12.375')
        expect(result.shortestDecimal).toBe('12.375')
        expect(result.flags).toEqual({ overflow: false, underflow: false, inexact: false })
      })
    })
  })
  describe('Given: 0.1', () => {
    describe('When: it is converted', () => {
      it('Then: the exact value differs from the shortest decimal and it is inexact', () => {
        const result = convertFully('0.1')
        expect(result.exactDecimal).toBe('0.100000001490116119384765625')
        expect(result.shortestDecimal).toBe('0.1')
        expect(result.flags.inexact).toBe(true)
      })
    })
  })
})

describe('Test 3 - classes and flags of special cases [Positive]', () => {
  const cases: [string, string, boolean, boolean, boolean][] = [
    ['NaN', 'nan', false, false, false],
    ['-Infinity', 'inf', false, false, false],
    ['-0', 'zero', false, false, false],
    ['1e-45', 'subnormal', false, true, true],
    [exactDecimalOfDouble(2 ** -149), 'subnormal', false, false, false],
    ['1e-40', 'subnormal', false, true, true],
    ['1e-46', 'zero', false, true, true],
    ['3.5e38', 'inf', true, false, true],
  ]
  describe.each(cases)('Given: "%s"', (text, kind, overflow, underflow, inexact) => {
    describe('When: it is converted to nearest', () => {
      it(`Then: the class is ${kind} with overflow=${overflow} underflow=${underflow} inexact=${inexact}`, () => {
        const result = convertFully(text)
        expect(result.kind).toBe(kind)
        expect(result.flags.overflow).toBe(overflow)
        expect(result.flags.underflow).toBe(underflow)
        expect(result.flags.inexact).toBe(inexact)
      })
    })
  })
})

describe('Test 4 - step order by path [Positive]', () => {
  const normalOrder = [
    'sign',
    'integer-division',
    'fraction-multiplication',
    'normalization',
    'bias',
    'fraction-bits',
    'assemble',
  ]
  const cases: [string, string, string[]][] = [
    ['normal number', '12.375', normalOrder],
    ['negative normal number', '-0.1', normalOrder],
    ['NaN', 'NaN', ['sign', 'special', 'assemble']],
    ['infinity', '-Infinity', ['sign', 'special', 'assemble']],
    ['zero', '-0', ['sign', 'zero', 'assemble']],
    ['subnormal', '1e-40', ['sign', 'subnormal', 'assemble']],
    ['overflow', '3.5e38', ['sign', 'overflow', 'assemble']],
    ['underflow', '1e-46', ['sign', 'underflow', 'assemble']],
  ]
  describe.each(cases)('Given: a %s (%s)', (_name, text, expectedOrder) => {
    describe('When: it is converted', () => {
      it(`Then: the steps are ${expectedOrder.join(', ')}`, () => {
        expect(convertFully(text).steps.map((step) => step.id)).toEqual(expectedOrder)
      })
    })
  })
})

describe('Test 5 - special value steps explain themselves [Positive]', () => {
  const cases: [string, string, string, string][] = [
    ['NaN', 'nan', 'Special value: NaN', 'quiet NaN'],
    ['Infinity', 'inf', 'Special value: Infinity', 'Infinity has'],
    ['-Infinity', 'inf', 'Special value: Infinity', 'Infinity has'],
  ]
  describe.each(cases)('Given: "%s"', (text, kind, title, explanationPart) => {
    describe('When: the special step is read', () => {
      it(`Then: it is titled "${title}" with kind ${kind}`, () => {
        const step = stepById(convertFully(text), 'special')
        expect(step.title).toBe(title)
        expect(step.explanation).toContain(explanationPart)
        expect(step.values).toMatchObject({ kind, exponentField: 255 })
      })
    })
  })
})

describe('Test 6 - integer table for 12 [Positive]', () => {
  describe('Given: 12', () => {
    describe('When: the integer step is read', () => {
      it('Then: the remainders are 0, 0, 1, 1 and the quotients end at 0', () => {
        const step = stepById(convertFully('12'), 'integer-division')
        expect(columnOf(step, 'number')).toEqual(['12', '6', '3', '1'])
        expect(columnOf(step, 'quotient')).toEqual(['6', '3', '1', '0'])
        expect(columnOf(step, 'remainder')).toEqual(['0', '0', '1', '1'])
        expect(step.values.integerBits).toBe('1100')
      })
    })
  })
})

describe('Test 7 - fraction table for 0.375 [Positive]', () => {
  describe('Given: 0.375', () => {
    describe('When: the fraction step is read', () => {
      it('Then: the bits are 0, 1, 1 and it says the fraction reached zero', () => {
        const step = stepById(convertFully('0.375'), 'fraction-multiplication')
        expect(columnOf(step, 'fraction')).toEqual(['0.375', '0.75', '0.5'])
        expect(columnOf(step, 'product')).toEqual(['0.75', '1.5', '1.0'])
        expect(columnOf(step, 'bit')).toEqual(['0', '1', '1'])
        expect(step.values.stoppedBecause).toBe('fraction-reached-zero')
        expect(step.lines.join('\n')).toContain('reached 0')
      })
    })
  })
  describe('Given: 0.1, which never ends in binary', () => {
    describe('When: the fraction step is read', () => {
      it('Then: it stops at 64 bits and says so', () => {
        const step = stepById(convertFully('0.1'), 'fraction-multiplication')
        expect(step.table?.rows).toHaveLength(64)
        expect(step.values.stoppedBecause).toBe('bit-limit')
        expect(step.lines.join('\n')).toContain('Stopped after 64 bits')
      })
    })
  })
})

describe('Test 8 - normalization, bias and fraction bits for 12.375 [Positive]', () => {
  describe('Given: 12.375', () => {
    describe('When: the middle steps are read', () => {
      it('Then: they carry the machine-readable values', () => {
        const result = convertFully('12.375')
        expect(stepById(result, 'normalization').values).toMatchObject({
          binaryString: '1100.011',
          pointShift: 3,
          unbiasedExponent: 3,
        })
        expect(stepById(result, 'bias').values).toMatchObject({
          bias: 127,
          biasedExponent: 130,
          exponentBits: '10000010',
        })
        expect(stepById(result, 'fraction-bits').values).toMatchObject({
          hiddenBit: 1,
          keptBits: '110001100000000000000000',
          keptFractionBits: '10001100000000000000000',
          droppedBits: '0',
          tie: false,
          increment: false,
          roundedFractionBits: '10001100000000000000000',
        })
      })
    })
  })
  describe('Given: 0.1 to nearest', () => {
    describe('When: the fraction bits step is read', () => {
      it('Then: the dropped bits start 1100 and rounding goes up', () => {
        const values = stepById(convertFully('0.1'), 'fraction-bits').values
        expect(String(values.droppedBits).startsWith('1100')).toBe(true)
        expect(values.remainderClass).toBe('above-half')
        expect(values.increment).toBe(true)
      })
    })
  })
  describe('Given: 16777217, an exact tie', () => {
    describe('When: the fraction bits step is read', () => {
      it('Then: the tie is reported and does not increment', () => {
        const values = stepById(convertFully('16777217'), 'fraction-bits').values
        expect(values.tie).toBe(true)
        expect(values.increment).toBe(false)
      })
    })
  })
  describe('Given: a value that rounds up into the next power of two', () => {
    describe('When: 16777215.9 is rounded up', () => {
      it('Then: the carry into the exponent is reported', () => {
        const result = convertFully('16777215.9', 'up')
        expect(stepById(result, 'fraction-bits').values.carriedIntoExponent).toBe(true)
        expect(stepById(result, 'assemble').values.biasedExponent).toBe(151)
      })
    })
  })
})

describe('Test 9 - subnormal, overflow and underflow steps [Positive]', () => {
  describe('Given: 1e-40 in the subnormal range', () => {
    describe('When: the subnormal step is read', () => {
      it('Then: the exponent field is zero and the fixed exponent is -126', () => {
        const values = stepById(convertFully('1e-40'), 'subnormal').values
        expect(values).toMatchObject({
          exponentField: 0,
          fixedExponent: -126,
          quantumExponent: -149,
        })
      })
    })
  })
  describe('Given: 1.17549435e-38, just below the smallest normal', () => {
    describe('When: it rounds up to the smallest normal', () => {
      it('Then: the subnormal step says it became normal', () => {
        expect(stepById(convertFully('1.17549435e-38'), 'subnormal').values.becameNormal).toBe(true)
      })
    })
  })
  const overflowCases: [RoundingMode, string, string][] = [
    ['nearest', '1e39', 'infinity'],
    ['chop', '1e39', 'largest-finite'],
    ['up', '-1e39', 'largest-finite'],
    ['down', '-1e39', 'infinity'],
  ]
  describe.each(overflowCases)('Given: mode %s and %s', (mode, text, expected) => {
    describe('When: the overflow step is read', () => {
      it(`Then: the result is ${expected}`, () => {
        expect(stepById(convertFully(text, mode), 'overflow').values.result).toBe(expected)
      })
    })
  })
})

describe('Test 10 - consistency between steps and bits [Positive]', () => {
  const samples = [
    '12.375',
    '-12.375',
    '0.1',
    '1',
    '-1',
    '255.5',
    '1e10',
    '3.14159',
    '0.375',
    '1e-5',
  ]
  describe.each(samples)('Given: "%s"', (text) => {
    describe('When: the biased exponent in the steps is compared with the bits', () => {
      it('Then: the bias step, the assemble step and the exponent field agree', () => {
        const result = convertFully(text)
        const exponentField = decodeBits(result.bits).exponentField
        expect(stepById(result, 'bias').values.biasedExponent).toBe(exponentField)
        expect(stepById(result, 'assemble').values.biasedExponent).toBe(exponentField)
        expect(stepById(result, 'bias').values.exponentBits).toBe(
          exponentField.toString(2).padStart(8, '0'),
        )
      })
    })
    describe('When: the integer and fraction tables are put back together', () => {
      it('Then: they rebuild the binary string of the normalization step', () => {
        const result = convertFully(text)
        expect(rebuildBinaryString(result)).toBe(
          stepById(result, 'normalization').values.binaryString,
        )
      })
    })
  })
})

describe('Test 11 - tables rebuild the known binary string [Positive]', () => {
  const exactCases: [string, string][] = [
    ['12.375', '1100.011'],
    ['100.0625', '1100100.0001'],
    ['0.375', '0.011'],
    ['255.5', '11111111.1'],
    ['1', '1.0'],
  ]
  describe.each(exactCases)('Given: the exact value "%s"', (text, expected) => {
    describe('When: the tables are rebuilt and compared with the stored bits', () => {
      it(`Then: the binary string is ${expected} and its digits are the stored significand`, () => {
        const result = convertFully(text)
        expect(rebuildBinaryString(result)).toBe(expected)
        const fractionBits = result.spacedBinary.split(' ')[2]
        const storedDigits = `1${fractionBits}`.replace(/0+$/, '')
        const tableDigits = expected.replace('.', '').replace(/^0+/, '').replace(/0+$/, '')
        expect(storedDigits).toBe(tableDigits)
      })
    })
  })
})

describe('Test 12 - invalid input [Negative]', () => {
  const invalid = ['', 'abc', '1e5001', '1.2.3', '0x41460000']
  describe.each(invalid)('Given: "%s"', (text) => {
    describe('When: it is converted', () => {
      it('Then: it returns an error result and does not throw', () => {
        expect(errorOf(convertDecimal(text)).length).toBeGreaterThan(0)
      })
    })
  })
  describe('Given: an unknown rounding mode', () => {
    describe('When: it is converted', () => {
      it('Then: it throws because that is a bug, not user input', () => {
        expect(() => convertDecimal('1', 'sideways' as 'up')).toThrow(/Unknown rounding mode/)
      })
    })
  })
})

function convertRandomDoubles(seed: number, count: number, mode: RoundingMode) {
  const random = createRandom(seed)
  return Array.from({ length: count }, () => {
    const value = randomDouble(random)
    return { value, result: convertFully(exactDecimalOfDouble(value), mode) }
  })
}

describe('Test 13 - random doubles against the host float [Positive]', () => {
  describe('Given: 1500 random doubles written as exact decimal text', () => {
    const conversions = convertRandomDoubles(424242, 1500, 'nearest')
    describe('When: each is converted to nearest', () => {
      it('Then: the bits equal Float32Array', () => {
        const mismatches = conversions.filter(
          ({ value, result }) => result.bits !== hostNearestBits(value),
        )
        expect(mismatches.slice(0, 5)).toEqual([])
      })
      it('Then: the sample includes subnormal and overflow results', () => {
        const subnormalCount = conversions.filter(
          ({ result }) => result.kind === 'subnormal',
        ).length
        const overflowCount = conversions.filter(({ result }) => result.flags.overflow).length
        expect(subnormalCount).toBeGreaterThan(10)
        expect(overflowCount).toBeGreaterThan(10)
      })
    })
  })
})

describe('Test 14 - directed modes against the oracle [Positive]', () => {
  const directedModes = roundingModes.filter((mode) => mode !== 'nearest')
  describe.each(directedModes)('Given: mode %s and 1200 random doubles', (mode) => {
    describe('When: each is converted', () => {
      it('Then: the bits equal the oracle built from the nearest float and its neighbors', () => {
        const mismatches = convertRandomDoubles(777, 1200, mode).filter(
          ({ value, result }) => result.bits !== oracleBits(value, mode),
        )
        expect(mismatches.slice(0, 5)).toEqual([])
      })
    })
  })
})

describe('Test 15 - grouped binary output from the lectures [Positive]', () => {
  const cases: [string, string, string, string][] = [
    [
      '39',
      '0x421C0000',
      '0 1000 0100 001 1100 0000 0000 0000 0000',
      '0100 0010 0001 1100 0000 0000 0000 0000',
    ],
    [
      '-2496',
      '0xC51C0000',
      '1 1000 1010 001 1100 0000 0000 0000 0000',
      '1100 0101 0001 1100 0000 0000 0000 0000',
    ],
    [
      '-0.0380859375',
      '0xBD1C0000',
      '1 0111 1010 001 1100 0000 0000 0000 0000',
      '1011 1101 0001 1100 0000 0000 0000 0000',
    ],
    [
      '4',
      '0x40800000',
      '0 1000 0001 000 0000 0000 0000 0000 0000',
      '0100 0000 1000 0000 0000 0000 0000 0000',
    ],
    [
      '2.5',
      '0x40200000',
      '0 1000 0000 010 0000 0000 0000 0000 0000',
      '0100 0000 0010 0000 0000 0000 0000 0000',
    ],
    [
      '-128',
      '0xC3000000',
      '1 1000 0110 000 0000 0000 0000 0000 0000',
      '1100 0011 0000 0000 0000 0000 0000 0000',
    ],
  ]
  describe.each(cases)(
    'Given: "%s" (an example from lecture NLec 9)',
    (text, hex, grouped, nibble) => {
      describe('When: it is converted', () => {
        it(`Then: the hex is ${hex} and the grouped forms match the lecture`, () => {
          const result = unwrapResult(convertDecimal(text, 'nearest'))
          expect(result.hex).toBe(hex)
          expect(result.groupedBinary).toBe(grouped)
          expect(result.nibbleBinary).toBe(nibble)
        })
      })
    },
  )
})
