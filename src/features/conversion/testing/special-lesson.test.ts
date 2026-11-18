import { describe, expect, it } from 'vitest'
import {
  convertDecimal,
  formatExactDecimal,
  type RoundingMode,
  roundingModes,
} from '../../../entities/ieee754'
import { specialCopy } from '../../../entities/lesson'
import {
  exponentTests,
  fieldRowFor,
  fieldRows,
  type Lesson,
  type NibblesItem,
} from '../../../shared/lib/lesson'
import { countSentenceWords, splitSentences } from '../../../shared/lib/text'
import { buildSpecialLesson, classifyInput, prepareConvertPageLesson } from '../index'

const lastNibbleDigits = (lesson: Lesson): string => {
  const items = lesson.steps.at(-1)?.moves.at(-1)?.items ?? []
  const nibbles = items.find((item): item is NibblesItem => item.kind === 'nibbles')
  return `0x${nibbles?.nibbles.map((nibble) => nibble.digit).join('')}`
}

const coreHex = (input: string, mode: RoundingMode): string => {
  const result = convertDecimal(input, mode)
  if (!result.ok) throw new Error(result.error)
  return result.value.hex
}

const cases: [string, RoundingMode, string, string][] = [
  ['0', 'nearest', 'zero', '0x00000000'],
  ['-0', 'nearest', 'zero', '0x80000000'],
  ['Infinity', 'nearest', 'infinity', '0x7F800000'],
  ['-Infinity', 'nearest', 'infinity', '0xFF800000'],
  ['NaN', 'nearest', 'nan', '0x7FC00000'],
  ['1e-45', 'nearest', 'subnormal', '0x00000001'],
  ['1.17549435e-38', 'nearest', 'subnormal', '0x00800000'],
  ['1e39', 'nearest', 'overflow', '0x7F800000'],
  ['1e39', 'chop', 'overflow', '0x7F7FFFFF'],
  ['1e-50', 'nearest', 'underflowToZero', '0x00000000'],
  ['1e-50', 'up', 'underflowToZero', '0x00000001'],
]

describe.each(cases)('Test 1 - %s (%s) is %s [Positive]', (input, mode, kind, hex) => {
  describe('Given: the input and mode', () => {
    describe('When: it is classified and the lesson is built', () => {
      it('Then: the kind, bits and hex equal the core output', () => {
        expect(classifyInput(input, mode)).toEqual({ kind })
        const lesson = buildSpecialLesson(input, mode)
        expect(lesson.kind).toBe(kind)
        expect(lesson.hex).toBe(hex)
        expect(coreHex(input, mode)).toBe(hex)
        const core = convertDecimal(input, mode)
        if (!core.ok) throw new Error(core.error)
        expect(lesson.bits).toBe(core.value.bits.toString(2).padStart(32, '0'))
        expect(lastNibbleDigits(lesson)).toBe(hex)
      })
      it('Then: the sign chip is set from the first move and blocks never decrease', () => {
        const lesson = buildSpecialLesson(input, mode)
        const moves = lesson.steps.flatMap((step) => step.moves)
        expect(moves[0].chips[0]).toBe(lesson.bits[0])
        expect(moves[0].placed).toBe(1)
        expect(moves.at(-1)?.placed).toBe(32)
        expect(
          moves.every((move, index) => index === 0 || move.placed >= moves[index - 1].placed),
        ).toBe(true)
        expect(moves.at(-1)?.chips[3]).toBe(hex)
      })
    })
  })
})

describe('Test 2 - the dispatcher sends every kind to a lesson [Positive]', () => {
  describe('Given: a normal number, a special number and bad text', () => {
    describe('When: the page lesson is prepared', () => {
      it('Then: normal and special inputs open lessons and bad text is invalid', () => {
        const normal = prepareConvertPageLesson('12.375', 'nearest')
        expect(normal.kind === 'lesson' && normal.lesson.kind).toBe('normal')
        for (const [input, mode, kind] of cases) {
          const prepared = prepareConvertPageLesson(input, mode)
          expect(prepared.kind === 'lesson' && prepared.lesson.kind).toBe(kind)
        }
        expect(prepareConvertPageLesson('abc', 'nearest').kind).toBe('invalid')
      })
      it('Then: the core spelling inf also opens an infinity lesson', () => {
        expect(classifyInput('inf', 'nearest')).toEqual({ kind: 'infinity' })
        expect(classifyInput('-inf', 'nearest')).toEqual({ kind: 'infinity' })
      })
      it('Then: a value just below the smallest normal number does not throw', () => {
        expect(() => prepareConvertPageLesson('1.17549435e-38', 'nearest')).not.toThrow()
      })
    })
  })
})

describe('Test 3 - FieldTable picks the right row [Positive]', () => {
  const rows: [string, RoundingMode, string][] = [
    ['0', 'nearest', 'zero'],
    ['-0', 'nearest', 'zero'],
    ['1e-45', 'nearest', 'subnormal'],
    ['12.375', 'nearest', 'normal'],
    ['Infinity', 'nearest', 'infinity'],
    ['NaN', 'nearest', 'nan'],
  ]
  describe.each(rows)('Given: %s', (input, mode, expected) => {
    describe('When: the fields of the core result are read', () => {
      it(`Then: the ${expected} row matches`, () => {
        const core = convertDecimal(input, mode)
        if (!core.ok) throw new Error(core.error)
        const { exponentField, fraction } = core.value.encoding
        expect(fieldRowFor(exponentField, fraction)).toBe(expected)
      })
    })
  })
  describe('Given: the lesson for each special kind', () => {
    describe('When: the Exponent step opens', () => {
      it('Then: the table highlights the matching row', () => {
        const expectations: [string, string][] = [
          ['0', 'zero'],
          ['Infinity', 'infinity'],
          ['NaN', 'nan'],
          ['1e-45', 'subnormal'],
          ['1.17549435e-38', 'normal'],
        ]
        for (const [input, active] of expectations) {
          const lesson = buildSpecialLesson(input)
          const exponent = lesson.steps.find((step) => step.name === 'Store exp')
          expect(exponent?.moves[0].items[0]).toEqual({ kind: 'fields', active })
        }
      })
    })
  })
  describe('Given: the table rows and bad fields', () => {
    describe('When: they are checked', () => {
      it('Then: there are five rows and out-of-range fields throw', () => {
        expect(fieldRows.map((row) => row.id)).toEqual([
          'zero',
          'subnormal',
          'normal',
          'infinity',
          'nan',
        ])
        expect(() => fieldRowFor(256, 0)).toThrow(RangeError)
        expect(() => fieldRowFor(0, 2 ** 23)).toThrow(RangeError)
      })
    })
  })
})

describe('Test 4 - the exponent test works for 0 and 255 [Positive]', () => {
  describe('Given: the stored exponent 0', () => {
    describe('When: exponentTests is called', () => {
      it('Then: all eight answers are No and nothing is left', () => {
        const tests = exponentTests(0)
        expect(tests.map((test) => test.bit).join('')).toBe('00000000')
        expect(tests.every((test) => test.after === 0)).toBe(true)
      })
    })
  })
  describe('Given: the stored exponent 255', () => {
    describe('When: exponentTests is called', () => {
      it('Then: all eight answers are Yes and the amounts left are 127 down to 0', () => {
        const tests = exponentTests(255)
        expect(tests.map((test) => test.bit).join('')).toBe('11111111')
        expect(tests.map((test) => test.after)).toEqual([127, 63, 31, 15, 7, 3, 1, 0])
      })
    })
  })
  describe('Given: a stored exponent outside 0 to 255', () => {
    describe('When: exponentTests is called', () => {
      it('Then: it throws', () => {
        expect(() => exponentTests(256)).toThrow(RangeError)
        expect(() => exponentTests(-1)).toThrow(RangeError)
      })
    })
  })
})

describe('Test 5 - every mode and sign agrees with the core [Positive]', () => {
  const inputs: [string, string][] = [
    ['1e39', 'overflow'],
    ['-1e39', 'overflow'],
    ['1e-50', 'underflowToZero'],
    ['-1e-50', 'underflowToZero'],
    ['1e-40', 'subnormal'],
    ['-1e-40', 'subnormal'],
    ['1.17549435e-38', 'subnormal'],
  ]
  describe.each(inputs)('Given: %s', (input, kind) => {
    describe('When: each mode is used', () => {
      it(`Then: the ${kind} lesson matches the core in every mode`, () => {
        for (const mode of roundingModes) {
          const lesson = buildSpecialLesson(input, mode)
          expect(lesson.kind).toBe(kind)
          expect(lesson.hex).toBe(coreHex(input, mode))
          expect(lastNibbleDigits(lesson)).toBe(lesson.hex)
        }
      })
    })
  })
  describe('Given: the overflow input 1e39', () => {
    describe('When: the modes are compared', () => {
      it('Then: nearest and up give infinity, chop and down give the largest number', () => {
        expect(buildSpecialLesson('1e39', 'up').hex).toBe('0x7F800000')
        expect(buildSpecialLesson('1e39', 'down').hex).toBe('0x7F7FFFFF')
        expect(buildSpecialLesson('-1e39', 'down').hex).toBe('0xFF800000')
        expect(buildSpecialLesson('-1e39', 'up').hex).toBe('0xFF7FFFFF')
      })
    })
  })
})

describe('Test 6 - the subnormal lesson shows the carry [Positive]', () => {
  describe('Given: 1.17549435e-38', () => {
    describe('When: the lesson is built', () => {
      it('Then: it has a Round step with a carry and the exponent field becomes 1', () => {
        const lesson = buildSpecialLesson('1.17549435e-38')
        const names = lesson.steps.map((step) => step.name)
        expect(names).toEqual([
          'Sign',
          'Too small',
          'Scale',
          'Round',
          'Store frac',
          'Store exp',
          'Result',
        ])
        const text = JSON.stringify(lesson.steps[3].moves)
        expect(text).toContain('rounded count = 8388608')
        expect(text).toContain('exponent field = 00000001, fraction = all 0')
        const exponent = lesson.steps[5].moves.at(-1)
        expect(exponent?.chips[1]).toBe('1')
      })
    })
  })
  describe('Given: an exact subnormal number', () => {
    describe('When: the lesson is built', () => {
      it('Then: the Round step is skipped', () => {
        const lesson = buildSpecialLesson(formatExactDecimal(1))
        expect(lesson.steps.map((step) => step.name)).not.toContain('Round')
        expect(lesson.hex).toBe('0x00000001')
      })
    })
  })
})

describe('Test 7 - the copy uses plain short sentences [Positive]', () => {
  const lessons = [
    ...cases.map(([input, mode]) => buildSpecialLesson(input, mode)),
    buildSpecialLesson('-1e39', 'up'),
    buildSpecialLesson('-1e-50', 'down'),
    buildSpecialLesson('1e-40', 'chop'),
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
  describe('Given: the new copy and the generated lessons', () => {
    describe('When: every sentence is counted', () => {
      it('Then: none has more than 20 words', () => {
        const sentences = [
          ...templatesOf(specialCopy).flatMap(splitSentences),
          ...lessons.flatMap(sentencesOf),
        ]
        expect(sentences.filter((sentence) => countSentenceWords(sentence) > 20)).toEqual([])
      })
    })
  })
})
