import { describe, expect, it } from 'vitest'
import { convertDecimal } from '../../../entities/ieee754'
import {
  collapseRows,
  doublingRows,
  exponentTests,
  halvingRows,
  isGap,
  type Lesson,
  type NibblesItem,
} from '../../../shared/lib/lesson'
import { countSentenceWords, splitSentences } from '../../../shared/lib/text'
import { buildConvertLesson, convertCopy, fillCopy, prepareConvertLesson } from '../index'

const moveCounts = (lesson: Lesson): number[] => lesson.steps.map((step) => step.moves.length)
const stepNames = (lesson: Lesson): string[] => lesson.steps.map((step) => step.name)

const lastNibbleDigits = (lesson: Lesson): string => {
  const lastMove = lesson.steps.at(-1)?.moves.at(-1)
  const nibbles = lastMove?.items.find((item): item is NibblesItem => item.kind === 'nibbles')
  return `0x${nibbles?.nibbles.map((nibble) => nibble.digit).join('')}`
}

const cases: [string, string, string[]][] = [
  ['12.375', '0x41460000', ['Sign', 'To binary', 'Normalize', 'Store exp', 'Store frac', 'Result']],
  ['0.375', '0x3EC00000', ['Sign', 'To binary', 'Normalize', 'Store exp', 'Store frac', 'Result']],
  ['-5.5', '0xC0B00000', ['Sign', 'To binary', 'Normalize', 'Store exp', 'Store frac', 'Result']],
  [
    '0.1',
    '0x3DCCCCCD',
    ['Sign', 'To binary', 'Normalize', 'Round', 'Store exp', 'Store frac', 'Result'],
  ],
  [
    '16777215.5',
    '0x4B800000',
    ['Sign', 'To binary', 'Normalize', 'Round', 'Store exp', 'Store frac', 'Result'],
  ],
  [
    '10000000000',
    '0x501502F9',
    ['Sign', 'To binary', 'Normalize', 'Store exp', 'Store frac', 'Result'],
  ],
]

describe.each(cases)(
  'Test 1 - the lesson for %s matches the core [Positive]',
  (input, hex, names) => {
    describe('Given: the decimal input', () => {
      const lesson = buildConvertLesson(input, 'nearest')
      const core = convertDecimal(input, 'nearest')
      describe('When: the lesson is built', () => {
        it('Then: its bits and hex equal the core output', () => {
          if (!core.ok) throw new Error(core.error)
          expect(lesson.hex).toBe(hex)
          expect(core.value.hex).toBe(hex)
          expect(lesson.bits).toBe(core.value.bits.toString(2).padStart(32, '0'))
          expect(lastNibbleDigits(lesson)).toBe(hex)
        })
        it('Then: the steps run in the expected order', () => {
          expect(stepNames(lesson)).toEqual(names)
        })
        it('Then: the blocks placed never decrease and end at 32', () => {
          const placed = lesson.steps.flatMap((step) => step.moves.map((move) => move.placed))
          expect(placed[0]).toBe(1)
          expect(placed.at(-1)).toBe(32)
          expect(placed.every((value, index) => index === 0 || value >= placed[index - 1])).toBe(
            true,
          )
        })
      })
    })
  },
)

describe('Test 2 - the 12.375 lesson has the moves from the spec [Positive]', () => {
  describe('Given: 12.375', () => {
    describe('When: the lesson is built', () => {
      it('Then: the moves are 1, 11, 4, 9, 3, 2', () => {
        expect(moveCounts(buildConvertLesson('12.375'))).toEqual([1, 11, 4, 9, 3, 2])
      })
      it('Then: the chips follow section 9', () => {
        const lesson = buildConvertLesson('12.375')
        const chips = lesson.steps.flatMap((step) => step.moves.map((move) => move.chips))
        expect(chips[0]).toEqual(['0', '', '', ''])
        const exponentMoves = lesson.steps[3].moves
        expect(exponentMoves[0].chips[1]).toBe('3')
        expect(exponentMoves[1].chips[1]).toBe('128')
        expect(exponentMoves[8].chips[1]).toBe('130')
        expect(lesson.steps[4].moves.map((move) => move.chips[2])).toEqual([
          '0 / 23',
          '6 / 23',
          '23 / 23',
        ])
        expect(lesson.steps[4].moves.map((move) => move.placed)).toEqual([9, 15, 32])
        expect(lesson.steps[5].moves.map((move) => move.chips[3])).toEqual(['', '0x41460000'])
      })
    })
  })
})

describe('Test 3 - the pure rows are correct [Positive]', () => {
  describe('Given: the whole part 12', () => {
    describe('When: halvingRows is called', () => {
      it('Then: the rows are [12,6,0], [6,3,0], [3,1,1], [1,0,1]', () => {
        const rows = halvingRows(12n).map((row) => [
          Number(row.number),
          Number(row.quotient),
          row.remainder,
        ])
        expect(rows).toEqual([
          [12, 6, 0],
          [6, 3, 0],
          [3, 1, 1],
          [1, 0, 1],
        ])
      })
    })
  })
  describe('Given: the fraction 0.375', () => {
    describe('When: doublingRows is called', () => {
      it('Then: the digits are 0, 1, 1 and the fraction ends', () => {
        const result = doublingRows(375n, 1000n, 4)
        expect(result.rows.map((row) => row.digit)).toEqual([0, 1, 1])
        expect(result.endedExactly).toBe(true)
      })
    })
  })
  describe('Given: the stored exponent 130', () => {
    describe('When: exponentTests is called', () => {
      it('Then: the bits are 10000010 and the amounts left are right', () => {
        const tests = exponentTests(130)
        expect(tests.map((test) => test.bit).join('')).toBe('10000010')
        expect(tests.map((test) => test.after)).toEqual([2, 2, 2, 2, 2, 2, 0, 0])
      })
    })
  })
  describe('Given: more than 8 rows', () => {
    describe('When: collapseRows is called', () => {
      it('Then: it keeps 3, one gap row and 3', () => {
        const rows = Array.from({ length: 34 }, (_, index) => index)
        const collapsed = collapseRows(rows)
        expect(collapsed).toHaveLength(7)
        expect(collapsed.slice(0, 3)).toEqual([0, 1, 2])
        expect(collapsed[3]).toEqual({ gap: 28 })
        expect(collapsed.slice(4)).toEqual([31, 32, 33])
        expect(isGap(collapsed[3] as object)).toBe(true)
      })
      it('Then: 8 rows or fewer stay whole', () => {
        const rows = Array.from({ length: 8 }, (_, index) => index)
        expect(collapseRows(rows)).toEqual(rows)
      })
    })
  })
})

describe('Test 4 - the lesson adapts to the input [Positive]', () => {
  describe('Given: 0.375', () => {
    describe('When: the lesson is built', () => {
      it('Then: the point moves right and the stored exponent is 125', () => {
        const lesson = buildConvertLesson('0.375')
        const normalize = lesson.steps[2]
        expect(normalize.moves.at(-1)?.items.at(-1)).toMatchObject({ text: '1.1 × 2⁻²' })
        const exponentRows = lesson.steps[3].moves[0].items
        expect(exponentRows[0]).toMatchObject({ text: '-2 + 127 = 125' })
      })
    })
  })
  describe('Given: 16777215.5', () => {
    describe('When: the lesson is built', () => {
      it('Then: the Round step shows the carry and the exponent goes up by 1', () => {
        const lesson = buildConvertLesson('16777215.5')
        const round = lesson.steps[3]
        expect(round.moves).toHaveLength(3)
        const text = JSON.stringify(round.moves[2].items)
        expect(text).toContain('count 23 → 24')
      })
    })
  })
  describe('Given: 10000000000', () => {
    describe('When: the lesson is built', () => {
      it('Then: the long whole part uses collapsed rows and Normalize has 6 moves', () => {
        const lesson = buildConvertLesson('10000000000')
        expect(lesson.steps[1].moves.length).toBeLessThan(20)
        expect(JSON.stringify(lesson.steps[1].moves)).toContain('more rows')
        expect(lesson.steps[2].moves).toHaveLength(6)
      })
    })
  })
  describe('Given: every sample input', () => {
    describe('When: the lessons are built', () => {
      it('Then: no Normalize step has more than 6 moves', () => {
        for (const input of ['1', '1.5', '3', '1e-30', '1e30', '123456789', '0.000001', '3.4e38']) {
          expect(buildConvertLesson(input).steps[2].moves.length).toBeLessThanOrEqual(6)
        }
      })
    })
  })
})

describe('Test 5 - special cases and bad input are not lessons [Negative]', () => {
  const specials = ['0', '-0', '1e-45', '3.5e38', 'NaN', 'Infinity', '-inf']
  describe.each(specials)('Given: the special input %s', (input) => {
    describe('When: it is prepared', () => {
      it('Then: it is reported as special', () => {
        expect(prepareConvertLesson(input, 'nearest').kind).toBe('special')
      })
    })
  })
  describe('Given: text that is not a number', () => {
    describe('When: it is prepared', () => {
      it('Then: it is reported as invalid with the core message', () => {
        const result = prepareConvertLesson('abc', 'nearest')
        expect(result.kind).toBe('invalid')
        expect(buildConvertLesson.bind(null, 'abc')).toThrow()
      })
    })
  })
})

describe('Test 6 - the copy uses plain short sentences [Positive]', () => {
  const lessons = ['12.375', '-5.5', '0.1', '16777215.5', '10000000000', '1e-30'].map((input) =>
    buildConvertLesson(input),
  )
  const sentencesOf = (lesson: Lesson): string[] =>
    lesson.steps.flatMap((step) => [
      ...splitSentences(step.title),
      ...step.paragraphs.flatMap(splitSentences),
      ...splitSentences(step.why),
      ...step.moves.flatMap((move) => splitSentences(move.caption)),
    ])
  describe('Given: the templates and the generated lessons', () => {
    describe('When: every sentence is counted', () => {
      it('Then: none has more than 20 words', () => {
        const templates = Object.values(convertCopy).flatMap((copy) => [
          copy.title,
          ...copy.paragraphs,
          copy.why,
        ])
        const sentences = [...templates.flatMap(splitSentences), ...lessons.flatMap(sentencesOf)]
        const tooLong = sentences.filter((sentence) => countSentenceWords(sentence) > 20)
        expect(tooLong).toEqual([])
      })
    })
  })
  describe('Given: a template with an unknown placeholder', () => {
    describe('When: it is filled', () => {
      it('Then: it throws', () => {
        const values = { value: '1', abs: '1', e: 0, biased: 127, n: 0, mode: 'nearest' as const }
        expect(() => fillCopy('{nothing}', values)).toThrow()
        expect(fillCopy('x 2^{e} and 2^-3', values)).toBe('x 2⁰ and 2⁻³')
      })
    })
  })
})
