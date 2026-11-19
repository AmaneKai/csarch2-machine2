import { describe, expect, it } from 'vitest'
import { encodeDecimalText, roundingModes } from '../../../entities/ieee754'
import { fillTemplate, type Lesson } from '../../../shared/lib/lesson'
import { countSentenceWords, splitSentences } from '../../../shared/lib/text'
import {
  buildRoundingData,
  buildRoundingLesson,
  dotPosition,
  layoutTicks,
  lineLeft,
  lineRight,
  parseRoundingQuery,
  positionOf,
  prepareRoundingLesson,
  roundingCopy,
  spacingBetween,
} from '../index'

type Hexes = { chop: string; up: string; down: string; nearest: string }

const cases: [string, number, Hexes][] = [
  ['0.1', 23, { chop: '0x3DCCCCCC', up: '0x3DCCCCCD', down: '0x3DCCCCCC', nearest: '0x3DCCCCCD' }],
  ['-0.1', 23, { chop: '0xBDCCCCCC', up: '0xBDCCCCCC', down: '0xBDCCCCCD', nearest: '0xBDCCCCCD' }],
  [
    '16777217',
    23,
    { chop: '0x4B800000', up: '0x4B800001', down: '0x4B800000', nearest: '0x4B800000' },
  ],
  [
    '16777219',
    23,
    { chop: '0x4B800001', up: '0x4B800002', down: '0x4B800001', nearest: '0x4B800002' },
  ],
  [
    '12.375',
    23,
    { chop: '0x41460000', up: '0x41460000', down: '0x41460000', nearest: '0x41460000' },
  ],
  [
    '16777215.5',
    23,
    { chop: '0x4B7FFFFF', up: '0x4B800000', down: '0x4B7FFFFF', nearest: '0x4B800000' },
  ],
]

const stepNames = (lesson: Lesson): string[] => lesson.steps.map((step) => step.name)

describe.each(cases)(
  'Test 1 - %s with %i digits matches the core [Positive]',
  (input, digits, hexes) => {
    describe('Given: the input and digits', () => {
      const lesson = buildRoundingLesson(input, digits)
      describe('When: the lesson is built', () => {
        it('Then: the four results are the expected patterns', () => {
          expect(lesson.hexes).toEqual(hexes)
        })
        it('Then: at 23 digits every result equals the core encoder output', () => {
          for (const mode of roundingModes) {
            const core = encodeDecimalText(input, mode)
            if (!core.ok) throw new Error(core.error)
            const hex = `0x${core.value.bits.toString(16).toUpperCase().padStart(8, '0')}`
            expect(lesson.hexes[mode]).toBe(hex)
          }
        })
      })
    })
  },
)

describe('Test 2 - an exact value has a Nothing to round step [Positive]', () => {
  describe('Given: 12.375 with 23 digits', () => {
    describe('When: the lesson is built', () => {
      it('Then: it is exact, all four agree and the step is present', () => {
        const lesson = buildRoundingLesson('12.375', 23)
        expect(lesson.exact).toBe(true)
        expect(new Set(Object.values(lesson.hexes)).size).toBe(1)
        expect(stepNames(lesson)).toContain('Exact')
      })
    })
  })
  describe('Given: an inexact value', () => {
    describe('When: the lesson is built', () => {
      it('Then: it has the eight full steps and no Nothing to round step', () => {
        const lesson = buildRoundingLesson('0.1', 23)
        expect(stepNames(lesson)).toEqual([
          'Binary',
          'Neighbors',
          'Middle',
          'Chop',
          'Round up',
          'Round down',
          'Nearest',
          'Compare',
        ])
      })
    })
  })
})

describe('Test 3 - 0.1 with 3 digits [Positive]', () => {
  describe('Given: 0.1 and 3 digits', () => {
    const lesson = buildRoundingLesson('0.1', 3)
    describe('When: the neighbors are read', () => {
      it('Then: L is 0.09375 and R is 0.1015625', () => {
        const lower = lesson.ticks.find((tick) => tick.role === 'L')
        const upper = lesson.ticks.find((tick) => tick.role === 'R')
        expect(lower?.value).toBe(0.09375)
        expect(upper?.value).toBe(0.1015625)
        const text = JSON.stringify(lesson.steps[1].moves)
        expect(text).toContain('1.100 × 2⁻⁴ = 0.09375')
        expect(text).toContain('1.101 × 2⁻⁴ = 0.1015625')
      })
      it('Then: the dropped digits are above half, nearest gives R and chopping gives L', () => {
        const middle = lesson.steps[2].moves.at(-1)
        expect(middle?.chips[2]).toBe('above half')
        expect(lesson.hexes.nearest).toBe('0x3DD00000')
        expect(lesson.hexes.chop).toBe('0x3DC00000')
        const nearestMove = lesson.steps[6].moves.at(-1)
        const chopMove = lesson.steps[3].moves.at(-1)
        expect(nearestMove?.line?.selected).toBe('R')
        expect(chopMove?.line?.selected).toBe('L')
      })
    })
  })
})

describe('Test 4 - ties go to the even neighbor [Positive]', () => {
  describe('Given: 16777217 and 16777219', () => {
    describe('When: nearest is read', () => {
      it('Then: the neighbor whose last bit is 0 wins', () => {
        const low = buildRoundingLesson('16777217', 23)
        const high = buildRoundingLesson('16777219', 23)
        expect(low.steps[6].moves.at(-1)?.line?.selected).toBe('L')
        expect(high.steps[6].moves.at(-1)?.line?.selected).toBe('R')
        expect(low.steps[6].moves).toHaveLength(3)
      })
    })
  })
  describe('Given: 16777215.5', () => {
    describe('When: the neighbors are read', () => {
      it('Then: the carry and the exponent going up by 1 are shown', () => {
        const lesson = buildRoundingLesson('16777215.5', 23)
        expect(JSON.stringify(lesson.steps[1].moves)).toContain(
          'The exponent goes up by 1: 23 → 24',
        )
      })
    })
  })
})

describe('Test 5 - negative values use the sign [Positive]', () => {
  describe('Given: -0.1', () => {
    const lesson = buildRoundingLesson('-0.1', 23)
    describe('When: the line is read', () => {
      it('Then: chopping picks the higher neighbor R and round down picks L', () => {
        expect(lesson.steps[3].moves.at(-1)?.line?.selected).toBe('R')
        expect(lesson.steps[5].moves.at(-1)?.line?.selected).toBe('L')
      })
      it('Then: the ticks run upward and L is below R', () => {
        const values = lesson.ticks.map((tick) => tick.value)
        expect([...values].sort((a, b) => a - b)).toEqual(values)
        const lower = lesson.ticks.find((tick) => tick.role === 'L')
        const upper = lesson.ticks.find((tick) => tick.role === 'R')
        expect((lower?.value ?? 0) < (upper?.value ?? 0)).toBe(true)
      })
    })
  })
})

describe('Test 6 - ticks are consecutive representable numbers [Positive]', () => {
  describe('Given: 0.1 with 23 digits', () => {
    describe('When: the ticks are read', () => {
      it('Then: consecutive tick patterns differ by 1', () => {
        const lesson = buildRoundingLesson('0.1', 23)
        const gaps = lesson.ticks
          .slice(1)
          .map((tick, index) => tick.bits - lesson.ticks[index].bits)
        expect(new Set(gaps)).toEqual(new Set([1]))
        expect(lesson.ticks).toHaveLength(10)
      })
    })
  })
  describe('Given: 16777217 with 23 digits', () => {
    describe('When: the spacing is measured', () => {
      it('Then: the spacing doubles across the power of 2', () => {
        const spacing = spacingBetween(buildRoundingLesson('16777217', 23).ticks)
        expect(spacing.slice(0, 4)).toEqual([1, 1, 1, 1])
        expect(spacing.slice(4)).toEqual([2, 2, 2, 2, 2])
      })
    })
  })
})

describe('Test 7 - the layout helper spans the line [Positive]', () => {
  describe('Given: the ticks of 0.1 with 3 digits', () => {
    const ticks = buildRoundingLesson('0.1', 3).ticks
    describe('When: they are laid out', () => {
      it('Then: the lowest tick is at the left edge and the highest at the right edge', () => {
        const positions = layoutTicks(ticks)
        expect(positions[0]).toBe(lineLeft)
        expect(positions.at(-1)).toBe(lineRight)
        expect([...positions].sort((a, b) => a - b)).toEqual(positions)
      })
      it('Then: the value dot sits between its two neighbors', () => {
        const positions = layoutTicks(ticks)
        const lowerIndex = ticks.findIndex((tick) => tick.role === 'L')
        const dotX = dotPosition(0.1, ticks)
        expect(dotX).toBeGreaterThan(positions[lowerIndex])
        expect(dotX).toBeLessThan(positions[lowerIndex + 1])
      })
    })
  })
  describe('Given: bad numbers', () => {
    describe('When: positionOf is called', () => {
      it('Then: it throws or centers sensibly', () => {
        expect(() => positionOf(Number.NaN, 0, 1, 0, 10)).toThrow(RangeError)
        expect(() => positionOf(0, 2, 1, 0, 10)).toThrow(RangeError)
        expect(positionOf(5, 5, 5, 0, 10)).toBe(5)
        expect(positionOf(0.5, 0, 1, 0, 10)).toBe(5)
      })
    })
  })
})

describe('Test 8 - special cases and bad input [Negative]', () => {
  describe.each(['0', 'NaN', '-Infinity', '1e-45', '3.5e38'])('Given: %s', (input) => {
    describe('When: it is prepared', () => {
      it('Then: it is a special case', () => {
        expect(prepareRoundingLesson(input, 23).kind).toBe('special')
      })
    })
  })
  describe.each([0, 24, 1.5, Number.NaN])('Given: the digits %s', (digits) => {
    describe('When: it is prepared', () => {
      it('Then: it is invalid', () => {
        expect(prepareRoundingLesson('0.1', digits).kind).toBe('invalid')
      })
    })
  })
  describe('Given: text that is not a number', () => {
    describe('When: it is prepared', () => {
      it('Then: it is invalid', () => {
        expect(prepareRoundingLesson('abc', 23).kind).toBe('invalid')
        expect(() => buildRoundingLesson('abc', 23)).toThrow()
      })
    })
  })
})

describe('Test 9 - the copy uses plain short sentences [Positive]', () => {
  const lessons = cases.map(([input, digits]) => buildRoundingLesson(input, digits))
  lessons.push(buildRoundingLesson('0.1', 3))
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
        const templates = Object.values(roundingCopy).flatMap((copy) => [
          copy.title,
          ...copy.paragraphs,
          copy.why,
        ])
        const sentences = [...templates.flatMap(splitSentences), ...lessons.flatMap(sentencesOf)]
        expect(sentences.filter((sentence) => countSentenceWords(sentence) > 20)).toEqual([])
      })
      it('Then: the magnet idea is used once', () => {
        const text = JSON.stringify(roundingCopy)
        expect(text.match(/pulled to/g)).toHaveLength(1)
      })
    })
  })
  describe('Given: a template with an unknown placeholder', () => {
    describe('When: it is filled', () => {
      it('Then: it throws and exponents become superscripts', () => {
        expect(() => fillTemplate('{missing}', {})).toThrow()
        expect(fillTemplate('step 2^{q}', { q: '-7' })).toBe('step 2⁻⁷')
      })
    })
  })
})

describe('Test 10 - the rounding query schema keeps valid inputs and defaults safely [Positive]', () => {
  describe('Given: URL query parameters for value and digits', () => {
    describe('When: parsed with parseRoundingQuery', () => {
      it('Then: valid values survive and missing or non-numeric digits behave predictably', () => {
        expect(parseRoundingQuery(new URLSearchParams('value=-0.1&digits=3'))).toEqual({
          value: '-0.1',
          digits: 3,
        })
        expect(parseRoundingQuery(new URLSearchParams('value=0.1'), { digits: '23' })).toEqual({
          value: '0.1',
          digits: 23,
        })
        expect(
          Number.isNaN(parseRoundingQuery(new URLSearchParams('value=0.1&digits=abc')).digits),
        ).toBe(true)
      })
    })
  })
})

describe('Test 11 - Ties to even steps and scene data [Positive]', () => {
  describe('Given: exact tie 2.5 (1 digit), non-tie 2.345 (2 digits), and exact 0.0625 (3 digits)', () => {
    describe('When: prepared with ties focus', () => {
      it('Then: ties include Near miss, non-ties stop at Nearest, and exact values stop at Exact', () => {
        const tie = prepareRoundingLesson('2.5', 1, 'ties')
        const nonTie = prepareRoundingLesson('2.345', 2, 'ties')
        const exact = prepareRoundingLesson('0.0625', 3, 'ties')
        if (tie.kind !== 'lesson' || nonTie.kind !== 'lesson' || exact.kind !== 'lesson') {
          throw new Error('Expected lessons')
        }
        expect(stepNames(tie.lesson)).toEqual([
          'Binary',
          'Neighbors',
          'Middle',
          'Nearest',
          'Near miss',
        ])
        expect(stepNames(nonTie.lesson)).toEqual(['Binary', 'Neighbors', 'Middle', 'Nearest'])
        expect(stepNames(exact.lesson)).toEqual(['Binary', 'Exact'])
      })

      it('Then: buildRoundingData flags ties and exact values accurately (including negative exact)', () => {
        const tieData = buildRoundingData('2.5', 1)
        const carryTie = buildRoundingData('3.5', 1)
        const exactNeg = buildRoundingData('-2.5', 2)
        expect(tieData?.tie).toBe(true)
        expect(tieData?.exact).toBe(false)
        expect(carryTie?.tie).toBe(true)
        expect(exactNeg?.exact).toBe(true)
        expect(exactNeg?.tie).toBe(false)
        // All four methods must agree on an exact negative value.
        expect(exactNeg?.decisions.chop.tv).toBe(exactNeg?.sv)
        expect(exactNeg?.decisions.up.tv).toBe(exactNeg?.sv)
        expect(exactNeg?.decisions.down.tv).toBe(exactNeg?.sv)
        expect(exactNeg?.decisions.nearest.tv).toBe(exactNeg?.sv)
      })
    })
  })
})
