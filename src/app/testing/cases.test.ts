import { describe, expect, it } from 'vitest'
import { arithmetic, convertDecimal, encodeDecimalText, formatHex } from '../../entities/ieee754'
import { prepareArithLesson } from '../../features/arithmetic'
import { prepareConvertPageLesson } from '../../features/conversion'
import { buildRoundingLesson } from '../../features/rounding'
import {
  arithCasesOf,
  caseGroups,
  caseLabelOf,
  convertCases,
  lessonCases,
  parseShellRoute,
  roundingCases,
  shellHrefForCase,
} from '../model'

const formatOf = (text: string): 'hex' | 'decimal' => (text.startsWith('0x') ? 'hex' : 'decimal')

describe('Test 1 - the data file is well formed [Positive]', () => {
  describe('Given: every case', () => {
    describe('When: the groups and labels are read', () => {
      it('Then: every group is used and no two cases are the same', () => {
        const used = new Set(lessonCases.map((entry) => entry.group))
        for (const group of caseGroups) expect(used.has(group)).toBe(true)
        const keys = lessonCases.map((entry) => `${entry.function}|${caseLabelOf(entry)}`)
        expect(new Set(keys).size).toBe(keys.length)
      })
    })
  })
})

describe.each(convertCases())('Test 2 - convert $value [$mode] [Positive]', (entry) => {
  describe('Given: the convert case', () => {
    describe('When: the core and the lesson run', () => {
      it('Then: both give the expected hex', () => {
        const core = convertDecimal(entry.value, entry.mode)
        if (!core.ok) throw new Error(core.error)
        expect(core.value.hex).toBe(entry.expected)
        const prepared = prepareConvertPageLesson(entry.value, entry.mode)
        expect(prepared.kind === 'lesson' && prepared.lesson.hex).toBe(entry.expected)
      })
    })
  })
})

describe.each(roundingCases())(
  'Test 3 - rounding $value with $digits digits [Positive]',
  (entry) => {
    describe('Given: the rounding case', () => {
      describe('When: the four methods run', () => {
        it('Then: the lesson gives the expected patterns', () => {
          expect(buildRoundingLesson(entry.value, entry.digits).hexes).toEqual(entry.expected)
        })
        it('Then: at 23 digits the core encoder gives the same patterns', () => {
          if (entry.digits !== 23) return
          for (const mode of ['chop', 'up', 'down', 'nearest'] as const) {
            const core = encodeDecimalText(entry.value, mode)
            if (!core.ok) throw new Error(core.error)
            expect(formatHex(core.value.bits)).toBe(entry.expected[mode])
          }
        })
      })
    })
  },
)

const arithCases = [...arithCasesOf('add'), ...arithCasesOf('mul')]

describe.each(arithCases)('Test 4 - $function $a and $b [$mode] [Positive]', (entry) => {
  describe('Given: the arithmetic case', () => {
    describe('When: the core and the lesson run', () => {
      it('Then: both give the expected hex and the lesson variant', () => {
        const core = arithmetic(
          { format: formatOf(entry.a), text: entry.a },
          { format: formatOf(entry.b), text: entry.b },
          entry.function,
          entry.mode,
          'exact',
        )
        if (!core.ok) throw new Error(core.error)
        expect(core.value.hex).toBe(entry.expected)
        const prepared = prepareArithLesson(entry.a, entry.b, entry.function, entry.mode)
        expect(prepared.kind).toBe('lesson')
        if (prepared.kind === 'lesson') {
          expect(prepared.lesson.hex).toBe(entry.expected)
          expect(prepared.lesson.variant).toBe(entry.variant)
        }
      })
    })
  })
})

describe('Test 5 - every case opens a shell lesson route [Positive]', () => {
  describe('Given: the shell link of each case', () => {
    describe('When: the link is parsed by parseShellRoute', () => {
      it('Then: every case resolves to a lesson route', () => {
        for (const entry of lessonCases) {
          const parsed = parseShellRoute(shellHrefForCase(entry))
          expect(parsed.kind).toBe('lesson')
        }
      })
    })
  })
})
