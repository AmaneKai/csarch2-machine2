import { describe, expect, it } from 'vitest'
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
  roundingExampleCases,
} from '../index'

const binary = { format: 'binary' } as const

const stepNames = (lesson: Lesson): string[] => lesson.steps.map((step) => step.name)

describe.each(roundingExampleCases)(
  'Test 1 - $value as $format with $digits digits [Positive]',
  ({ value, digits, format, countMode, expected }) => {
    describe('Given: the input, format and digit rule', () => {
      describe('When: the lesson is built', () => {
        it('Then: the four results match the acceptance criteria', () => {
          expect(buildRoundingLesson(value, digits, { format, countMode }).results).toEqual(
            expected,
          )
        })
        it('Then: any drawing data agrees on which neighbor each method picks', () => {
          const data = buildRoundingData(value, digits, { format, countMode })
          if (!data) return
          for (const decision of Object.values(data.decisions)) {
            expect([data.lo, data.hi]).toContain(decision.tv)
          }
        })
      })
    })
  },
)

describe('Test 2 - the format changes how the same text is read [Positive]', () => {
  describe('Given: 1.0111 with 3 digits', () => {
    describe('When: it is read as binary and as decimal', () => {
      it('Then: the answers differ', () => {
        expect(buildRoundingLesson('1.0111', 3, binary).results.up).toBe('1.100')
        expect(buildRoundingLesson('1.0111', 3).results.up).toBe('1.012')
      })
    })
  })
  describe('Given: exponent forms', () => {
    describe('When: the lessons are built', () => {
      it('Then: both are accepted', () => {
        expect(buildRoundingLesson('1.2e3', 1, { countMode: 'sig' }).results.chop).toBe('1000')
        expect(buildRoundingLesson('1.101x2^3', 0, binary).results.nearest).toBe('1101')
      })
    })
  })
})

describe('Test 3 - the steps follow the value [Positive]', () => {
  describe('Given: an inexact binary value', () => {
    const lesson = buildRoundingLesson('1.0111', 3, binary)
    describe('When: the steps are read', () => {
      it('Then: all eight steps are present', () => {
        expect(stepNames(lesson)).toEqual([
          'Digits',
          'Neighbors',
          'Middle',
          'Chop',
          'Round up',
          'Round down',
          'Nearest',
          'Compare',
        ])
      })
      it('Then: the tie goes up to the even neighbor R', () => {
        expect(lesson.steps[2].moves.at(-1)?.chips[2]).toBe('exactly half')
        expect(lesson.steps[6].moves.at(-1)?.line?.selected).toBe('R')
        expect(lesson.steps[3].moves.at(-1)?.line?.selected).toBe('L')
      })
    })
  })
  describe('Given: a negative value', () => {
    const lesson = buildRoundingLesson('-1.0111', 3, binary)
    describe('When: the line is read', () => {
      it('Then: chop picks R, round down picks L and the ticks run upward', () => {
        expect(lesson.steps[3].moves.at(-1)?.line?.selected).toBe('R')
        expect(lesson.steps[5].moves.at(-1)?.line?.selected).toBe('L')
        const values = lesson.ticks.map((tick) => tick.value)
        expect([...values].sort((first, second) => first - second)).toEqual(values)
      })
    })
  })
})

describe('Test 4 - ties focus and drawing data [Positive]', () => {
  describe('Given: a tie, a non-tie and an exact value', () => {
    describe('When: prepared with ties focus', () => {
      it('Then: only the tie has a Near miss step', () => {
        const tie = prepareRoundingLesson('2.5', 0, 'ties')
        const nonTie = prepareRoundingLesson('2.345', 2, 'ties', binary)
        const nonTieDecimal = prepareRoundingLesson('2.347', 2, 'ties')
        const exact = prepareRoundingLesson('2.5', 1, 'ties')
        if (tie.kind !== 'lesson' || nonTieDecimal.kind !== 'lesson' || exact.kind !== 'lesson') {
          throw new Error('Expected lessons')
        }
        expect(nonTie.kind).toBe('invalid')
        expect(stepNames(tie.lesson).at(-1)).toBe('Near miss')
        expect(stepNames(nonTieDecimal.lesson).at(-1)).toBe('Nearest')
        expect(stepNames(exact.lesson)).toEqual(['Digits', 'Exact'])
      })
      it('Then: the drawing data flags ties and exact values', () => {
        expect(buildRoundingData('2.5', 0)?.tie).toBe(true)
        expect(buildRoundingData('-2.5', 1)?.exact).toBe(true)
        expect(buildRoundingData('-2.5', 1)?.decisions.down.tv).toBe(0)
      })
      it('Then: values too long to draw fall back to the number line', () => {
        expect(buildRoundingData('1234567.5', 0)).toBeNull()
      })
    })
  })
})

describe('Test 5 - zero, huge and tiny values never crash [Edge]', () => {
  describe.each(['0', '-0', '1e-45', '3.5e38', '1e400'])('Given: %s', (input) => {
    describe('When: the lesson and drawing data are built', () => {
      it('Then: a lesson is produced', () => {
        expect(prepareRoundingLesson(input, 2).kind).toBe('lesson')
        expect(() => buildRoundingData(input, 2)).not.toThrow()
      })
    })
  })
})

describe('Test 6 - the layout helper spans the line [Positive]', () => {
  describe('Given: the ticks of 1.0111 with 3 bits', () => {
    const ticks = buildRoundingLesson('1.0111', 3, binary).ticks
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
        const dotX = dotPosition(0.5, ticks)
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

describe('Test 7 - bad input [Negative]', () => {
  describe.each(['abc', '', '1.2.3', 'NaN', '-Infinity'])('Given: the text "%s"', (input) => {
    describe('When: it is prepared', () => {
      it('Then: it is invalid', () => {
        expect(prepareRoundingLesson(input, 2).kind).toBe('invalid')
        expect(() => buildRoundingLesson(input, 2)).toThrow()
      })
    })
  })
  describe.each([-1, 1.5, Number.NaN, 100000])('Given: the digits %s', (digits) => {
    describe('When: it is prepared', () => {
      it('Then: it is invalid', () => {
        expect(prepareRoundingLesson('0.1', digits).kind).toBe('invalid')
      })
    })
  })
  describe('Given: a decimal digit in a binary number', () => {
    describe('When: it is prepared', () => {
      it('Then: it is invalid', () => {
        expect(prepareRoundingLesson('1.2', 1, 'methods', binary).kind).toBe('invalid')
      })
    })
  })
})

describe('Test 8 - the copy uses plain short sentences [Positive]', () => {
  const lessons = roundingExampleCases.map(({ value, digits, format, countMode }) =>
    buildRoundingLesson(value, digits, { format, countMode }),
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
        const templates = Object.values(roundingCopy).flatMap((copy) => [
          copy.title,
          ...copy.paragraphs,
          copy.why,
        ])
        const sentences = [...templates.flatMap(splitSentences), ...lessons.flatMap(sentencesOf)]
        expect(sentences.filter((sentence) => countSentenceWords(sentence) > 20)).toEqual([])
      })
    })
  })
  describe('Given: a template with an unknown placeholder', () => {
    describe('When: it is filled', () => {
      it('Then: it throws', () => {
        expect(() => fillTemplate('{missing}', {})).toThrow()
      })
    })
  })
})

describe('Test 9 - the rounding query keeps valid inputs and defaults safely [Positive]', () => {
  describe('Given: URL query parameters', () => {
    describe('When: parsed with parseRoundingQuery', () => {
      it('Then: valid values survive and bad choices fall back', () => {
        expect(
          parseRoundingQuery(new URLSearchParams('value=1.01&digits=3&format=binary&count=sig')),
        ).toEqual({ value: '1.01', digits: 3, format: 'binary', countMode: 'sig' })
        expect(parseRoundingQuery(new URLSearchParams('value=0.1&format=hex&count=x'))).toEqual({
          value: '0.1',
          digits: 2,
          format: 'decimal',
          countMode: 'frac',
        })
        expect(Number.isNaN(parseRoundingQuery(new URLSearchParams('digits=abc')).digits)).toBe(
          true,
        )
      })
    })
  })
})

describe('Test 10 - drawing labels count upward through every tick [Positive]', () => {
  describe.each([
    ['0.0012345', ['0.0008', '0.0009', '0.0010', '0.0011', '0.0012', '0.0013']],
    ['-0.0012345', ['-0.0017', '-0.0016', '-0.0015', '-0.0014', '-0.0013', '-0.0012']],
  ])('Given: %s to 4 places', (input, labels) => {
    describe('When: each tick of the drawing is labelled', () => {
      it('Then: the labels run in order along the line', () => {
        const data = buildRoundingData(input, 4)
        expect(data?.ticks.slice(0, 6).map((tick) => data.labelOf(tick))).toEqual(labels)
      })
    })
  })
})
