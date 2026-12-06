import { describe, expect, it } from 'vitest'
import { arithmetic, decodeBits, type RoundingMode, roundingModes } from '../../../entities/ieee754'
import type { Lesson, NibblesItem } from '../../../shared/lib/lesson'
import { countSentenceWords, splitSentences } from '../../../shared/lib/text'
import {
  addCopy,
  addTrace,
  alignTrace,
  boardSlots,
  buildAddLesson,
  collapsePlan,
  layoutSlots,
  normalizeTrace,
  operandOf,
  operandValueOf,
  parseArithmeticQuery,
  prepareAddLesson,
  signedValueOf,
  slotStarts,
  zeroColumns,
} from '../index'

const coreHex = (first: string, second: string, mode: RoundingMode): string => {
  const result = arithmetic(
    { format: first.startsWith('0x') ? 'hex' : 'decimal', text: first },
    { format: second.startsWith('0x') ? 'hex' : 'decimal', text: second },
    'add',
    mode,
    'no-grs',
  )
  if (!result.ok) throw new Error(result.error)
  return result.value.hex
}

const lastNibbleDigits = (lesson: Lesson): string => {
  const items = lesson.steps.at(-1)?.moves.at(-1)?.items ?? []
  const nibbles = items.find((item): item is NibblesItem => item.kind === 'nibbles')
  return `0x${nibbles?.nibbles.map((nibble) => nibble.digit).join('')}`
}

const names = (lesson: Lesson): string[] => lesson.steps.map((step) => step.name)
const text = (value: unknown): string => JSON.stringify(value)

const cases: [string, string, string][] = [
  ['12.375', '0.1', '0x4147999A'],
  ['1.5', '1.5', '0x40400000'],
  ['1.5', '-1.25', '0x3E800000'],
  ['1.5', '2.25', '0x40700000'],
  ['10000000000', '1', '0x501502F9'],
]

describe.each(cases)('Test 1 - %s + %s matches the core [Positive]', (first, second, hex) => {
  describe('Given: the operands', () => {
    describe('When: the lesson is built', () => {
      it('Then: the result equals the core result and the nibble digits', () => {
        const lesson = buildAddLesson(first, second, 'nearest')
        expect(lesson.hex).toBe(hex)
        expect(coreHex(first, second, 'nearest')).toBe(hex)
        expect(lastNibbleDigits(lesson)).toBe(hex)
        expect(lesson.bits).toBe(Number.parseInt(hex.slice(2), 16).toString(2).padStart(32, '0'))
      })
      it('Then: the steps use the short timeline names and blocks reach 32', () => {
        const lesson = buildAddLesson(first, second, 'nearest')
        const expected = [
          'Operands',
          'Align',
          'Round A',
          'Round B',
          'Add',
          'Normalize',
          'Round',
          'Store exp',
          'Store frac',
          'Result',
        ]
        expect(names(lesson).every((name) => expected.includes(name))).toBe(true)
        const moves = lesson.steps.flatMap((step) => step.moves)
        expect(moves.at(-1)?.placed).toBe(32)
        expect(
          moves.every((move, index) => index === 0 || move.placed >= moves[index - 1].placed),
        ).toBe(true)
        expect(lesson.steps[0].moves).toHaveLength(3)
        expect(moves.at(-1)?.chips[3]).toBe(hex)
      })
    })
  })
})

describe('Test 2 - no guard bits: the shifted operand is rounded before the add [Positive]', () => {
  describe('Given: 12.375 + 0.1', () => {
    describe('When: the lesson is built', () => {
      it('Then: Round B drops 7 digits above half and the 24-bit sum needs no final Round', () => {
        const lesson = buildAddLesson('12.375', '0.1')
        expect(names(lesson)).toContain('Round B')
        expect(names(lesson)).not.toContain('Round')
        const round = lesson.steps.find((step) => step.name === 'Round B')
        expect(text(round?.moves)).toContain('more than half')
        expect(text(round?.moves)).toContain('dropped digits: 1001101')
        expect(text(round?.moves)).toContain('B = 000000011001100110011010')
      })
    })
  })
  describe('Given: 1 + -0.99999994 (nearest)', () => {
    describe('When: the lesson is built', () => {
      it('Then: B rounds up to 1, the sum cancels to +0 and the result equals the core', () => {
        const lesson = buildAddLesson('1', '-0.99999994', 'nearest')
        expect(names(lesson)).toEqual(['Operands', 'Align', 'Round B', 'Add', 'Zero', 'Result'])
        expect(lesson.hex).toBe('0x00000000')
        expect(lesson.hex).toBe(coreHex('1', '-0.99999994', 'nearest'))
        expect(lesson.exact).toBe(false)
      })
    })
  })
  describe('Given: equal exponents, 1.5 + -1.5', () => {
    describe('When: the extended lesson is built', () => {
      it('Then: nothing is shifted, so there is no operand Round step', () => {
        expect(names(buildAddLesson('1.5', '-1.5'))).not.toContain('Round B')
      })
    })
  })
  describe('Given: 1.5 + 2.25', () => {
    describe('When: the lesson is built', () => {
      it('Then: it is exact and has no Round step', () => {
        expect(names(buildAddLesson('1.5', '2.25'))).not.toContain('Round')
      })
    })
  })
  describe('Given: 10000000000 + 1', () => {
    describe('When: the lesson is built', () => {
      it('Then: the shift is 33, the dropped bits are below half and BitStrips collapses the zeros', () => {
        const lesson = buildAddLesson('10000000000', '1')
        expect(text(lesson.steps[1].moves[0].items)).toContain('= 33')
        const round = lesson.steps.find((step) => step.name === 'Round B')
        expect(text(round?.moves)).toContain('less than half')
        const board = lesson.steps[1].moves.at(-1)?.board
        expect(board).toBeDefined()
        if (board) expect(boardSlots(board).some((slot) => slot.kind === 'gap')).toBe(true)
      })
    })
  })
})

describe('Test 3 - normalize shifts [Positive]', () => {
  describe('Given: 1.5 + 1.5', () => {
    describe('When: the Normalize step is read', () => {
      it('Then: it shifts right 1 and the exponent goes up by 1', () => {
        const normalize = buildAddLesson('1.5', '1.5').steps.find(
          (step) => step.name === 'Normalize',
        )
        expect(normalize?.moves).toHaveLength(1)
        expect(normalize?.moves[0].caption).toContain('Shift right 1')
        expect(normalize?.moves[0].chips[2]).toBe('1')
      })
    })
  })
  describe('Given: 1.5 + -1.25', () => {
    describe('When: the Normalize step is read', () => {
      it('Then: it shifts left 2 and the exponent drops to -2', () => {
        const normalize = buildAddLesson('1.5', '-1.25').steps.find(
          (step) => step.name === 'Normalize',
        )
        expect(normalize?.moves).toHaveLength(2)
        expect(normalize?.moves.at(-1)?.chips[2]).toBe('-2')
        expect(normalize?.moves[0].caption).toContain('Cancellation')
      })
    })
  })
  describe('Given: 12.375 + 0.1', () => {
    describe('When: the Normalize step is read', () => {
      it('Then: it says already normal', () => {
        const normalize = buildAddLesson('12.375', '0.1').steps.find(
          (step) => step.name === 'Normalize',
        )
        expect(normalize?.moves[0].caption).toBe('Already normal. No shift.')
      })
    })
  })
})

describe('Test 4 - A + B and B + A agree [Positive]', () => {
  describe.each(cases)('Given: %s and %s', (first, second) => {
    describe('When: the operands are swapped', () => {
      it('Then: the result bits are the same', () => {
        const forward = buildAddLesson(first, second, 'nearest')
        const backward = buildAddLesson(second, first, 'nearest')
        expect(backward.bits).toBe(forward.bits)
        expect(backward.hex).toBe(forward.hex)
      })
    })
  })
})

const operandPair = (first: string, second: string) => {
  const result = arithmetic(
    { format: 'decimal', text: first },
    { format: 'decimal', text: second },
    'add',
    'nearest',
    'exact',
  )
  if (!result.ok) throw new Error(result.error)
  const [left, right] = result.value.operands
  return alignTrace(operandOf('A', left.decoded), operandOf('B', right.decoded))
}

describe('Test 5 - after Align the exponents are equal and the wide sum is exact [Positive]', () => {
  const pairs: [string, string][] = [
    ['12.375', '0.1'],
    ['1.5', '-1.25'],
    ['10000000000', '1'],
    ['0.1', '100'],
  ]
  describe.each(pairs)('Given: %s and %s', (first, second) => {
    describe('When: the traces are built', () => {
      it('Then: both exponents match after the shift and the aligned sum is the exact sum', () => {
        const align = alignTrace(
          ...(() => {
            const result = arithmetic(
              { format: 'decimal', text: first },
              { format: 'decimal', text: second },
              'add',
              'nearest',
              'exact',
            )
            if (!result.ok) throw new Error(result.error)
            const [left, right] = result.value.operands
            return [operandOf('A', left.decoded), operandOf('B', right.decoded)] as const
          })(),
        )
        expect(align.low.exponent + align.shift).toBe(align.high.exponent)
        const add = addTrace(align)
        const signed = signedValueOf(add, align)
        const valueA = operandValueOf(align.high.label === 'A' ? align.high : align.low)
        const valueB = operandValueOf(align.high.label === 'B' ? align.high : align.low)
        const exponent = Math.min(valueA.exponent, valueB.exponent)
        const exactSum =
          (valueA.numerator << BigInt(valueA.exponent - exponent)) +
          (valueB.numerator << BigInt(valueB.exponent - exponent))
        expect(signed.exponent).toBe(exponent)
        expect(signed.numerator).toBe(exactSum)
        const normalize = normalizeTrace(align, add)
        expect(normalize.exponent).toBe(add.sum.toString(2).length - 1 + align.gridExponent)
      })
    })
  })
  describe('Given: one operand pair', () => {
    describe('When: operandPair is used', () => {
      it('Then: the helper works for equal exponents too', () => {
        expect(operandPair('1.5', '1.5').shift).toBe(0)
      })
    })
  })
})

const seededGenerator = (seed: number) => {
  let state = seed
  return (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

const expectSmallSteps = (lesson: Lesson): void => {
  const sized = lesson.steps.filter((step) => step.name === 'Align' || step.name === 'Normalize')
  for (const step of sized) expect(step.moves.length).toBeLessThanOrEqual(6)
}

const randomHex = (random: () => number): string => {
  const sign = random() < 0.5 ? 0 : 1
  const exponentField = 60 + Math.floor(random() * 140)
  const fraction = Math.floor(random() * 2 ** 23)
  const bits = sign * 2 ** 31 + exponentField * 2 ** 23 + fraction
  return `0x${bits.toString(16).toUpperCase().padStart(8, '0')}`
}

const checkRandomPair = (first: string, second: string, mode: RoundingMode): boolean => {
  const prepared = prepareAddLesson(first, second, mode)
  if (prepared.kind !== 'lesson') return false
  expect(prepared.lesson.hex).toBe(coreHex(first, second, mode))
  expect(decodeBits(Number.parseInt(prepared.lesson.hex.slice(2), 16)).kind).toBe('normal')
  expectSmallSteps(prepared.lesson)
  return true
}

describe('Test 6 - 200 seeded random pairs match the core [Positive]', () => {
  describe('Given: random normal operands', () => {
    describe('When: the lessons are built', () => {
      it('Then: every lesson result equals the core result and the step sizes stay small', () => {
        const random = seededGenerator(20260518)
        let checked = 0
        for (let index = 0; index < 200; index += 1) {
          const first = randomHex(random)
          const second = random() < 0.4 ? first.replace(/^0x[0-9A-F]/, '0x3') : randomHex(random)
          const mode = roundingModes[Math.floor(random() * 4)]
          if (checkRandomPair(first, second, mode)) checked += 1
        }
        expect(checked).toBeGreaterThan(150)
      })
    })
  })
  describe('Given: extreme shifts and heavy cancellation', () => {
    describe('When: the lessons are built', () => {
      it('Then: Align and Normalize never exceed 6 moves', () => {
        const extremes: [string, string][] = [
          ['1e30', '1'],
          ['1', '1e30'],
          ['1.0000001', '-1'],
          ['16777216', '-16777215'],
          ['0x7F000000', '0x00800000'],
        ]
        for (const [first, second] of extremes) checkRandomPair(first, second, 'nearest')
      })
    })
  })
})

describe('Test 7 - the collapse helper [Boundary]', () => {
  const zeros = (length: number, width: number): boolean[] =>
    Array.from({ length: width }, (_, index) => index >= 3 && index < 3 + length)
  describe('Given: a run of 26 zero columns on a board of 40 columns', () => {
    describe('When: collapsePlan is called', () => {
      it('Then: nothing is collapsed', () => {
        expect(collapsePlan(zeros(26, 40))).toEqual([])
      })
    })
  })
  describe('Given: a run of 27 zero columns', () => {
    describe('When: collapsePlan is called', () => {
      it('Then: the run is collapsed', () => {
        expect(collapsePlan(zeros(27, 40))).toEqual([{ start: 3, length: 27 }])
      })
    })
  })
  describe('Given: a board wider than 56 columns with a short run', () => {
    describe('When: collapsePlan is called', () => {
      it('Then: the longest run is collapsed so the board fits', () => {
        const plan = collapsePlan(zeros(9, 57))
        expect(plan).toEqual([{ start: 3, length: 9 }])
        expect(57 - plan.reduce((total, run) => total + run.length - 1, 0)).toBeLessThanOrEqual(56)
      })
    })
  })
  describe('Given: protected columns inside a run', () => {
    describe('When: collapsePlan is called', () => {
      it('Then: they are never collapsed', () => {
        const plan = collapsePlan(zeros(30, 40), new Set([10]))
        expect(plan.every((run) => 10 < run.start || 10 >= run.start + run.length)).toBe(true)
      })
    })
  })
  describe('Given: a board and its slots', () => {
    describe('When: the layout is read', () => {
      it('Then: a collapsed gap takes one slot and the starts add up', () => {
        const slots = layoutSlots(40, [{ start: 3, length: 27 }])
        expect(slots).toHaveLength(14)
        expect(slotStarts(slots).at(-1)).toBeGreaterThan(0)
        const board = buildAddLesson('10000000000', '1').steps[1].moves[0].board
        if (board) expect(zeroColumns(board)).toHaveLength(board.columns)
      })
    })
  })
})

describe('Test 8 - cases with their own lesson [Negative]', () => {
  const own: [string, string][] = [
    ['0', '1'],
    ['1', '0'],
    ['Infinity', '1'],
    ['NaN', '1'],
    ['1e-45', '1'],
    ['1.5', '-1.5'],
    ['3e38', '3e38'],
    ['0x00800001', '0x80800000'],
  ]
  describe.each(own)('Given: %s + %s', (first, second) => {
    describe('When: it is prepared', () => {
      it('Then: it has its own lesson', () => {
        expect(prepareAddLesson(first, second, 'nearest').kind).toBe('own')
      })
    })
  })
  describe('Given: bad text', () => {
    describe('When: it is prepared', () => {
      it('Then: it is invalid with the core message', () => {
        const prepared = prepareAddLesson('abc', '1', 'nearest')
        expect(prepared.kind).toBe('invalid')
        expect(() => buildAddLesson('abc', '1')).toThrow()
      })
    })
  })
})

describe('Test 9 - hex operands and the arithmetic query parser [Positive]', () => {
  describe('Given: hex operands', () => {
    describe('When: the lesson is built', () => {
      it('Then: it matches the decimal lesson and shows the conversion row for decimals', () => {
        const hexLesson = buildAddLesson('0x41460000', '0x3DCCCCCD')
        expect(hexLesson.hex).toBe('0x4147999A')
        const decimalLesson = buildAddLesson('12.375', '0.1')
        expect(text(decimalLesson.steps[0].moves)).toContain(
          '0.1 → 0x3DCCCCCD (rounded by the mode)',
        )
        expect(text(decimalLesson.steps[0].moves)).toContain('12.375 → 0x41460000 (exact)')
      })
    })
  })
  describe('Given: URL search params for arithmetic', () => {
    describe('When: parseArithmeticQuery reads them', () => {
      it('Then: the operands, operation and mode are parsed with safe fallbacks', () => {
        expect(parseArithmeticQuery(new URLSearchParams('a=12.375&b=-0.1&mode=up'))).toEqual({
          a: '12.375',
          b: '-0.1',
          mode: 'up',
          method: 'no-grs',
        })
        expect(parseArithmeticQuery(new URLSearchParams('a=1&b=2&mode=bogus'))).toEqual({
          a: '1',
          b: '2',
          mode: 'nearest',
          method: 'no-grs',
        })
      })
    })
  })
})

describe('Test 10 - the copy uses plain short sentences [Positive]', () => {
  const lessons = [
    buildAddLesson('12.375', '0.1'),
    buildAddLesson('1.5', '-1.25'),
    buildAddLesson('10000000000', '1', 'up'),
    buildAddLesson('1.5', '1.5'),
    buildAddLesson('-0.1', '0.3', 'chop'),
  ]
  const sentencesOf = (lesson: Lesson): string[] =>
    lesson.steps.flatMap((step) => [
      ...splitSentences(step.title),
      ...step.paragraphs.flatMap(splitSentences),
      ...splitSentences(step.why),
      ...step.moves.flatMap((move) => splitSentences(move.caption)),
    ])
  const templatesOf = (value: unknown): string[] => {
    if (typeof value === 'string') return [value]
    if (Array.isArray(value)) return value.flatMap(templatesOf)
    if (typeof value === 'object' && value !== null)
      return Object.values(value).flatMap(templatesOf)
    return []
  }
  describe('Given: the add copy and the generated lessons', () => {
    describe('When: every sentence is counted', () => {
      it('Then: none has more than 20 words', () => {
        const sentences = [
          ...templatesOf(addCopy).flatMap(splitSentences),
          ...lessons.flatMap(sentencesOf),
        ]
        expect(sentences.filter((sentence) => countSentenceWords(sentence) > 20)).toEqual([])
      })
    })
  })
})
