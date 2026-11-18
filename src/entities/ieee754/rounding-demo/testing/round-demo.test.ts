import { describe, expect, it } from 'vitest'
import { roundingModes } from '../../shared'
import { createRandom } from '../../testing/float32-oracle.testing'
import { errorOf, unwrapResult } from '../../../../shared/testing/unwrap-result.testing'
import { type DigitCountMode, type NumberFormat, type RoundDemo, roundDemo } from '../round-demo'

function demoOf(
  text: string,
  format: NumberFormat,
  digits: number,
  countMode: DigitCountMode = 'frac',
): RoundDemo {
  return unwrapResult(roundDemo(text, format, digits, countMode))
}

interface Rational {
  numerator: bigint
  denominator: bigint
}

function rationalOf(text: string, base: 2 | 10): Rational {
  const negative = text.startsWith('-')
  const [integerDigits, fractionDigits = ''] = text.replace('-', '').split('.')
  const digits = `${integerDigits}${fractionDigits}`
  const magnitude = base === 2 ? BigInt(`0b${digits}`) : BigInt(digits)
  return {
    numerator: negative ? -magnitude : magnitude,
    denominator: BigInt(base) ** BigInt(fractionDigits.length),
  }
}

function compareRationals(left: Rational, right: Rational): number {
  const difference = left.numerator * right.denominator - right.numerator * left.denominator
  if (difference === 0n) return 0
  return difference < 0n ? -1 : 1
}

function absoluteDistance(left: Rational, right: Rational): Rational {
  const numerator = left.numerator * right.denominator - right.numerator * left.denominator
  return {
    numerator: numerator < 0n ? -numerator : numerator,
    denominator: left.denominator * right.denominator,
  }
}

describe('Test 1 - listed rounding cases [Positive]', () => {
  type Expected = { chop: string; up: string; down: string; nearest: string }
  const cases: [string, NumberFormat, number, DigitCountMode, Expected][] = [
    [
      '1.0101',
      'binary',
      3,
      'frac',
      { chop: '1.010', up: '1.011', down: '1.010', nearest: '1.010' },
    ],
    [
      '1.0111',
      'binary',
      3,
      'frac',
      { chop: '1.011', up: '1.100', down: '1.011', nearest: '1.100' },
    ],
    [
      '-1.0111',
      'binary',
      3,
      'frac',
      { chop: '-1.011', up: '-1.011', down: '-1.100', nearest: '-1.100' },
    ],
    [
      '1.0110101',
      'binary',
      4,
      'frac',
      { chop: '1.0110', up: '1.0111', down: '1.0110', nearest: '1.0111' },
    ],
    ['2.345', 'decimal', 2, 'frac', { chop: '2.34', up: '2.35', down: '2.34', nearest: '2.34' }],
    ['2.355', 'decimal', 2, 'frac', { chop: '2.35', up: '2.36', down: '2.35', nearest: '2.36' }],
    ['-7.8', 'decimal', 0, 'frac', { chop: '-7', up: '-7', down: '-8', nearest: '-8' }],
    ['12345', 'decimal', 2, 'sig', { chop: '12000', up: '13000', down: '12000', nearest: '12000' }],
    [
      '0.0012345',
      'decimal',
      2,
      'sig',
      { chop: '0.0012', up: '0.0013', down: '0.0012', nearest: '0.0012' },
    ],
    [
      '1.1',
      'binary',
      5,
      'frac',
      { chop: '1.10000', up: '1.10000', down: '1.10000', nearest: '1.10000' },
    ],
    ['0', 'decimal', 3, 'frac', { chop: '0.000', up: '0.000', down: '0.000', nearest: '0.000' }],
  ]
  describe.each(cases)(
    'Given: %s as %s, %i digits (%s)',
    (text, format, digits, countMode, expected) => {
      describe('When: all four methods are applied', () => {
        it('Then: the results are chop, up, down and nearest as listed', () => {
          const demo = demoOf(text, format, digits, countMode)
          expect(demo.results.chop.result).toBe(expected.chop)
          expect(demo.results.up.result).toBe(expected.up)
          expect(demo.results.down.result).toBe(expected.down)
          expect(demo.results.nearest.result).toBe(expected.nearest)
        })
      })
    },
  )
})

describe('Test 2 - ties go to the even last digit [Positive]', () => {
  const cases: [string, NumberFormat, number, string, string, boolean][] = [
    ['2.345', 'decimal', 2, '2.34', '4', false],
    ['2.355', 'decimal', 2, '2.36', '5', true],
    ['-2.345', 'decimal', 2, '-2.34', '4', false],
    ['-2.355', 'decimal', 2, '-2.36', '5', true],
    ['1.0101', 'binary', 3, '1.010', '0', false],
    ['1.0111', 'binary', 3, '1.100', '1', true],
  ]
  describe.each(cases)(
    'Given: the tie %s (%s, %i digits)',
    (text, format, digits, nearest, lastDigit, goesUp) => {
      describe('When: it is rounded to nearest', () => {
        it(`Then: the last kept digit is ${lastDigit} and the result is ${nearest}`, () => {
          const demo = demoOf(text, format, digits)
          expect(demo.relationToHalf).toBe('half')
          expect(demo.lastKeptDigit).toBe(lastDigit)
          expect(demo.results.nearest.result).toBe(nearest)
          expect(demo.results.nearest.incremented).toBe(goesUp)
          expect(demo.results.nearest.reason).toContain('tie')
        })
      })
    },
  )
})

describe('Test 3 - kept part, dropped part and relation to half [Positive]', () => {
  describe('Given: 1.0101 binary, 3 bits', () => {
    describe('When: the split is read', () => {
      it('Then: the kept part is 1.010, the dropped part is 0.1 and it is exactly half', () => {
        const demo = demoOf('1.0101', 'binary', 3)
        expect(demo.parsedInput).toBe('1.0101')
        expect(demo.kept).toBe('1.010')
        expect(demo.dropped).toBe('0.1')
        expect(demo.droppedDigits).toBe('1')
        expect(demo.relationToHalf).toBe('half')
        expect(demo.lowerNeighbor).toBe('1.010')
        expect(demo.upperNeighbor).toBe('1.011')
      })
    })
  })
  describe('Given: 12345 decimal, 2 significant digits', () => {
    describe('When: the split is read', () => {
      it('Then: the dropped digits are left of the point and below half', () => {
        const demo = demoOf('12345', 'decimal', 2, 'sig')
        expect(demo.kept).toBe('12000')
        expect(demo.droppedDigits).toBe('345')
        expect(demo.dropped).toBe('0.345')
        expect(demo.relationToHalf).toBe('below-half')
      })
    })
  })
  const relations: [string, string, number, string][] = [
    ['2.341', 'decimal', 2, 'below-half'],
    ['2.346', 'decimal', 2, 'above-half'],
    ['2.34', 'decimal', 2, 'exact'],
    ['2.3', 'decimal', 5, 'exact'],
  ]
  describe.each(relations)('Given: %s (%s, %i digits)', (text, format, digits, relation) => {
    describe('When: compared with half', () => {
      it(`Then: it is ${relation}`, () => {
        expect(demoOf(text, format as NumberFormat, digits).relationToHalf).toBe(relation)
      })
    })
  })
})

describe('Test 4 - exact values [Positive]', () => {
  describe('Given: a value with nothing to drop', () => {
    describe('When: 2.50 is rounded to 2 digits', () => {
      it('Then: all four methods agree and say nothing is dropped', () => {
        const demo = demoOf('2.50', 'decimal', 2)
        for (const mode of roundingModes) {
          expect(demo.results[mode].result).toBe('2.50')
          expect(demo.results[mode].neighbor).toBe('exact')
          expect(demo.results[mode].reason).toContain('Nothing is dropped')
        }
        expect(demo.dropped).toBe('0')
      })
    })
  })
  describe('Given: more digits requested than the input has', () => {
    describe('When: 1.5 is rounded to 4 digits', () => {
      it('Then: trailing zeros are added and every method agrees', () => {
        const demo = demoOf('1.5', 'decimal', 4)
        expect(roundingModes.map((mode) => demo.results[mode].result)).toEqual([
          '1.5000',
          '1.5000',
          '1.5000',
          '1.5000',
        ])
      })
    })
  })
})

describe('Test 5 - carry into a new leading digit [Positive]', () => {
  describe('Given: 1.1111 binary, 3 bits', () => {
    describe('When: it is rounded up', () => {
      it('Then: it carries to 10.000, which is 2 in decimal', () => {
        const demo = demoOf('1.1111', 'binary', 3)
        expect(demo.results.up.result).toBe('10.000')
        expect(demo.results.up.carried).toBe(true)
        expect(demo.results.up.exactDecimal).toBe('2')
        expect(demo.results.chop.result).toBe('1.111')
        expect(demo.results.chop.carried).toBe(false)
      })
    })
  })
  describe('Given: 9.99 decimal', () => {
    describe('When: it is rounded up to 1 digit after the point or 2 significant digits', () => {
      it('Then: the fractional form keeps its digits and the significant form is renormalized', () => {
        expect(demoOf('9.99', 'decimal', 1).results.up.result).toBe('10.0')
        expect(demoOf('9.99', 'decimal', 2, 'sig').results.up.result).toBe('10')
      })
    })
  })
})

describe('Test 6 - zero and zero results [Positive]', () => {
  const cases: [string, NumberFormat, number, DigitCountMode, string][] = [
    ['0', 'decimal', 0, 'frac', '0'],
    ['0', 'binary', 4, 'frac', '0.0000'],
    ['-0', 'decimal', 2, 'frac', '0.00'],
    ['0', 'decimal', 3, 'sig', '0.00'],
    ['-0.001', 'decimal', 2, 'frac', '0.00'],
  ]
  describe.each(cases)(
    'Given: %s as %s, %i digits (%s)',
    (text, format, digits, countMode, chop) => {
      describe('When: it is rounded with chop', () => {
        it(`Then: the result is ${chop} with no negative zero`, () => {
          expect(demoOf(text, format, digits, countMode).results.chop.result).toBe(chop)
        })
      })
    },
  )
})

describe('Test 7 - input forms [Positive]', () => {
  describe('Given: 1.2e3 decimal', () => {
    describe('When: it is rounded to 1 digit after the point', () => {
      it('Then: the exponent form is read exactly as 1200', () => {
        const demo = demoOf('1.2e3', 'decimal', 1)
        expect(demo.parsedInput).toBe('1200')
        expect(demo.results.chop.result).toBe('1200.0')
      })
    })
  })
  describe('Given: 1.101x2^3 binary', () => {
    describe('When: it is rounded to 2 bits after the point', () => {
      it('Then: it means 1101 and the decimal value is 13', () => {
        const demo = demoOf('1.101x2^3', 'binary', 2)
        expect(demo.parsedInput).toBe('1101')
        expect(demo.inputDecimal).toBe('13')
        expect(demo.results.chop.result).toBe('1101.00')
      })
    })
  })
  describe('Given: 1.101 x 2^-2 binary with spaces', () => {
    describe('When: it is rounded to 3 bits after the point', () => {
      it('Then: it means 0.01101, below half, so up goes to 0.100 and nearest stays 0.011', () => {
        const demo = demoOf('1.101 x 2^-2', 'binary', 3)
        expect(demo.parsedInput).toBe('0.01101')
        expect(demo.results.chop.result).toBe('0.011')
        expect(demo.results.up.result).toBe('0.100')
        expect(demo.results.nearest.result).toBe('0.011')
      })
    })
  })
})

describe('Test 8 - exact decimal value of binary results [Positive]', () => {
  describe('Given: 1.0101 binary, 3 bits', () => {
    describe('When: the decimal values are read', () => {
      it('Then: each result has its exact decimal and the input has one too', () => {
        const demo = demoOf('1.0101', 'binary', 3)
        expect(demo.inputDecimal).toBe('1.3125')
        expect(demo.results.up.exactDecimal).toBe('1.375')
        expect(demo.results.nearest.exactDecimal).toBe('1.25')
      })
    })
  })
  describe('Given: -1.0111 binary, 3 bits', () => {
    describe('When: the decimal values are read', () => {
      it('Then: the negative values keep their sign', () => {
        const demo = demoOf('-1.0111', 'binary', 3)
        expect(demo.results.down.exactDecimal).toBe('-1.5')
        expect(demo.results.up.exactDecimal).toBe('-1.375')
      })
    })
  })
  describe('Given: a decimal input', () => {
    describe('When: the decimal values are read', () => {
      it('Then: there are none, because the value is already decimal', () => {
        const demo = demoOf('2.345', 'decimal', 2)
        expect(demo.inputDecimal).toBeNull()
        expect(demo.results.up.exactDecimal).toBeNull()
      })
    })
  })
})

describe('Test 9 - steps and machine-readable values [Positive]', () => {
  describe('Given: 1.0101 binary, 3 bits', () => {
    describe('When: the steps are read', () => {
      it('Then: they explain the split, the half comparison and each rule in order', () => {
        const demo = demoOf('1.0101', 'binary', 3)
        expect(demo.steps.map((step) => step.id)).toEqual([
          'parse-input',
          'split',
          'compare-half',
          'chop',
          'up',
          'down',
          'nearest',
        ])
        expect(demo.steps[1].values).toMatchObject({
          kept: '1.010',
          droppedDigits: '1',
          lastKeptDigit: '0',
          lowerNeighbor: '1.010',
          upperNeighbor: '1.011',
        })
        expect(demo.steps[2].values).toMatchObject({ relationToHalf: 'half', tie: true })
        expect(demo.steps[4].values).toMatchObject({
          mode: 'up',
          result: '1.011',
          chosenNeighbor: 'away-from-zero',
          incremented: true,
        })
        expect(demo.steps[6].values).toMatchObject({
          mode: 'nearest',
          chosenNeighbor: 'toward-zero',
        })
      })
    })
  })
})

describe('Test 10 - bad input gives clear errors [Negative]', () => {
  const badText: [string, string, NumberFormat, RegExp][] = [
    ['letters', 'abc', 'decimal', /not a valid decimal/],
    ['two points', '1.2.3', 'decimal', /not a valid decimal/],
    ['empty text', '', 'decimal', /empty/],
    ['blank text', '   ', 'binary', /empty/],
    ['NaN', 'NaN', 'decimal', /cannot be rounded/],
    ['Infinity', '-Infinity', 'decimal', /cannot be rounded/],
    ['a 2 in a binary number', '1.012', 'binary', /only binary digits are 0 and 1/],
    ['a 9 in a binary number', '109', 'binary', /only binary digits are 0 and 1/],
    ['letters in binary', 'abc', 'binary', /not a valid binary/],
    ['two points in binary', '1.0.1', 'binary', /not a valid binary/],
    ['a bare point in binary', '.', 'binary', /no digits/],
    ['an out of range binary exponent', '1x2^9999', 'binary', /out of range/],
  ]
  describe.each(badText)('Given: %s ("%s" as %s)', (_name, text, format, message) => {
    describe('When: it is rounded', () => {
      it('Then: an error result with a clear message comes back', () => {
        expect(errorOf(roundDemo(text, format, 2, 'frac'))).toMatch(message)
      })
    })
  })
  const badDigits: [string, number, DigitCountMode][] = [
    ['negative digits', -1, 'frac'],
    ['fractional digits', 1.5, 'frac'],
    ['not a number', Number.NaN, 'frac'],
    ['too many digits', 1001, 'frac'],
    ['zero significant digits', 0, 'sig'],
  ]
  describe.each(badDigits)('Given: %s', (_name, digits, countMode) => {
    describe('When: it is rounded', () => {
      it('Then: the digit count is rejected with a range message', () => {
        expect(errorOf(roundDemo('1.5', 'decimal', digits, countMode))).toMatch(/whole number from/)
      })
    })
  })
  describe('Given: an unknown format or count mode', () => {
    describe('When: it is rounded', () => {
      it('Then: it throws because that is a programming error', () => {
        expect(() => roundDemo('1', 'octal' as 'binary', 1, 'frac')).toThrow(
          /Unknown number format/,
        )
        expect(() => roundDemo('1', 'binary', 1, 'all' as 'sig')).toThrow(/Unknown count mode/)
      })
    })
  })
})

interface GeneratedInput {
  text: string
  format: NumberFormat
  base: 2 | 10
  digits: number
  countMode: DigitCountMode
  value: Rational
}

function generateInput(random: () => number): GeneratedInput {
  const format: NumberFormat = random() < 0.5 ? 'decimal' : 'binary'
  const base = format === 'decimal' ? 10 : 2
  const randomDigits = (count: number) =>
    Array.from({ length: count }, () => Math.floor(random() * base)).join('')
  const integerDigits = randomDigits(Math.floor(random() * 6)) || '0'
  const fractionDigits = randomDigits(Math.floor(random() * 9))
  const negative = random() < 0.4
  const sign = negative ? '-' : ''
  const text = `${sign}${integerDigits}${fractionDigits === '' ? '' : `.${fractionDigits}`}`
  const countMode: DigitCountMode = random() < 0.7 ? 'frac' : 'sig'
  const digits = countMode === 'frac' ? Math.floor(random() * 11) : 1 + Math.floor(random() * 8)
  return { text, format, base, digits, countMode, value: rationalOf(text, base) }
}

describe('Test 11 - properties over random inputs in both formats [Positive]', () => {
  describe('Given: 3000 random decimal and binary inputs', () => {
    const random = createRandom(31337)
    const inputs = Array.from({ length: 3000 }, () => generateInput(random))
    const demos = inputs.map((input) => ({
      input,
      demo: demoOf(input.text, input.format, input.digits, input.countMode),
    }))
    const rationalResult = (
      demo: RoundDemo,
      mode: 'chop' | 'up' | 'down' | 'nearest',
      base: 2 | 10,
    ) => rationalOf(demo.results[mode].result, base)

    describe('When: down and up are compared with the value', () => {
      it('Then: down <= value <= up', () => {
        const violations = demos.filter(({ input, demo }) => {
          const down = rationalResult(demo, 'down', input.base)
          const up = rationalResult(demo, 'up', input.base)
          return compareRationals(down, input.value) > 0 || compareRationals(input.value, up) > 0
        })
        expect(violations.map(({ input }) => input.text).slice(0, 5)).toEqual([])
      })
    })
    describe('When: chop is compared with down and up', () => {
      it('Then: chop is whichever of down or up is closer to zero', () => {
        const violations = demos.filter(({ input, demo }) => {
          const expectedMode = input.value.numerator < 0n ? 'up' : 'down'
          return demo.results.chop.result !== demo.results[expectedMode].result
        })
        expect(violations.map(({ input }) => input.text).slice(0, 5)).toEqual([])
      })
    })
    describe('When: nearest is compared with down and up', () => {
      it('Then: nearest is one of them and no farther from the value than the other', () => {
        const violations = demos.filter(({ input, demo }) => {
          const nearest = rationalResult(demo, 'nearest', input.base)
          const down = rationalResult(demo, 'down', input.base)
          const up = rationalResult(demo, 'up', input.base)
          const other = compareRationals(nearest, down) === 0 ? up : down
          const isNeighbor =
            compareRationals(nearest, down) === 0 || compareRationals(nearest, up) === 0
          const closer = compareRationals(
            absoluteDistance(nearest, input.value),
            absoluteDistance(other, input.value),
          )
          return !isNeighbor || closer > 0
        })
        expect(violations.map(({ input }) => input.text).slice(0, 5)).toEqual([])
      })
    })
    describe('When: the value is already exact at the kept digits', () => {
      it('Then: all four methods give the value and agree', () => {
        const exact = demos.filter(({ demo }) => demo.relationToHalf === 'exact')
        const violations = exact.filter(({ input, demo }) => {
          const results = roundingModes.map((mode) => demo.results[mode].result)
          const sameText = new Set(results).size === 1
          return (
            !sameText || compareRationals(rationalOf(results[0], input.base), input.value) !== 0
          )
        })
        expect(exact.length).toBeGreaterThan(100)
        expect(violations.map(({ input }) => input.text).slice(0, 5)).toEqual([])
      })
    })
    describe('When: the sample is inspected', () => {
      it('Then: it includes ties, carries and both formats', () => {
        expect(demos.filter(({ demo }) => demo.relationToHalf === 'half').length).toBeGreaterThan(
          20,
        )
        expect(demos.filter(({ demo }) => demo.results.up.carried).length).toBeGreaterThan(5)
        expect(demos.filter(({ input }) => input.format === 'binary').length).toBeGreaterThan(1000)
      })
    })
  })
})
