import { describe, expect, it } from 'vitest'
import { arithmetic, decodeBits, type RoundingMode, roundingModes } from '../../../entities/ieee754'
import type { Lesson, RulesItem } from '../../../shared/lib/lesson'
import { countSentenceWords, splitSentences } from '../../../shared/lib/text'
import {
  addCopy,
  addRules,
  arithmeticExamplesFor,
  boardSlots,
  classifyMultiply,
  multiplyCopy,
  multiplyOperandsBoard,
  multiplyRules,
  operandOf,
  parseArithmeticQuery,
  prepareArithLesson,
  ruleIndexFor,
  specialRuleCopy,
} from '../index'

type Operation = 'add' | 'mul'

const formatOf = (text: string): 'hex' | 'decimal' => (text.startsWith('0x') ? 'hex' : 'decimal')

const coreResult = (first: string, second: string, op: Operation, mode: RoundingMode) => {
  const result = arithmetic(
    { format: formatOf(first), text: first },
    { format: formatOf(second), text: second },
    op,
    mode,
    'no-grs',
  )
  if (!result.ok) throw new Error(result.error)
  return result.value
}

const lessonFor = (
  first: string,
  second: string,
  op: Operation,
  mode: RoundingMode = 'nearest',
) => {
  const prepared = prepareArithLesson(first, second, op, mode)
  if (prepared.kind !== 'lesson') throw new Error(prepared.error)
  return prepared.lesson
}

const names = (lesson: Lesson): string[] => lesson.steps.map((step) => step.name)
const text = (value: unknown): string => JSON.stringify(value)
const stepNamed = (lesson: Lesson, name: string) => lesson.steps.find((step) => step.name === name)

const addCases = arithmeticExamplesFor('add').map(
  (entry) => [entry.first, entry.second, entry.mode, entry.expected, entry.variant] as const,
)

const multiplyCases = arithmeticExamplesFor('mul').map(
  (entry) => [entry.first, entry.second, entry.mode, entry.expected, entry.variant] as const,
)

describe.each(addCases)(
  'Test 1 - add %s + %s (%s) [Positive]',
  (first, second, mode, hex, variant) => {
    describe('Given: the operands and mode', () => {
      describe('When: the lesson is built', () => {
        it('Then: the result and variant match the core', () => {
          const lesson = lessonFor(first, second, 'add', mode)
          expect(lesson.hex).toBe(hex)
          expect(coreResult(first, second, 'add', mode).hex).toBe(hex)
          expect(lesson.variant).toBe(variant)
          const moves = lesson.steps.flatMap((step) => step.moves)
          expect(moves.at(-1)?.placed).toBe(32)
        })
      })
    })
  },
)

describe.each(multiplyCases)(
  'Test 2 - multiply %s × %s (%s) [Positive]',
  (first, second, mode, hex, variant) => {
    describe('Given: the operands and mode', () => {
      describe('When: the lesson is built', () => {
        it('Then: the result and variant match the core', () => {
          const lesson = lessonFor(first, second, 'mul', mode)
          expect(lesson.hex).toBe(hex)
          expect(coreResult(first, second, 'mul', mode).hex).toBe(hex)
          expect(lesson.variant).toBe(variant)
          const moves = lesson.steps.flatMap((step) => step.moves)
          expect(moves.at(-1)?.placed).toBe(32)
        })
      })
    })
  },
)

describe('Test 3 - multiply details [Positive]', () => {
  describe('Given: 12.375 × 2', () => {
    describe('When: the Exponents step is read', () => {
      it('Then: it adds 130 + 128 and subtracts 127 once to reach 131', () => {
        const lesson = lessonFor('12.375', '2', 'mul')
        const step = stepNamed(lesson, 'Exponents')
        expect(text(step?.moves[0].items)).toContain('130 + 128 = 258')
        expect(text(step?.moves[1].items)).toContain('258 − 127 = 131')
        expect(step?.moves).toHaveLength(2)
        expect(names(lesson)).toEqual([
          'Operands',
          'Sign',
          'Exponents',
          'Multiply',
          'Normalize',
          'Store exp',
          'Store frac',
          'Result',
        ])
      })
    })
  })
  describe('Given: 1.5 × 1.5', () => {
    describe('When: the Normalize step is read', () => {
      it('Then: it shifts right 1', () => {
        const normalize = stepNamed(lessonFor('1.5', '1.5', 'mul'), 'Normalize')
        expect(text(normalize?.moves)).toContain('Shift right 1')
      })
    })
  })
  describe('Given: 0.1 × 0.1', () => {
    describe('When: the Round step is read', () => {
      it('Then: the dropped bits are above half', () => {
        const round = stepNamed(lessonFor('0.1', '0.1', 'mul'), 'Round')
        expect(round).toBeDefined()
        expect(text(round?.moves)).toContain('more than half')
      })
    })
  })
  describe('Given: -3 × 4', () => {
    describe('When: the Sign step is read', () => {
      it('Then: it shows the XOR and the plus rule', () => {
        const sign = stepNamed(lessonFor('-3', '4', 'mul'), 'Sign')
        expect(text(sign?.moves)).toContain('1 XOR 0 = 1')
        expect(text(sign?.moves)).toContain('same signs give plus: no')
      })
    })
  })
  describe('Given: a multiplier with many 1 bits', () => {
    describe('When: the Multiply step is read', () => {
      it('Then: it has at most 5 moves and collapses the rows', () => {
        const lesson = lessonFor('1.5', '0x3FFFFFFF', 'mul')
        const multiply = stepNamed(lesson, 'Multiply')
        expect(multiply?.moves.length).toBeLessThanOrEqual(5)
        expect(text(multiply?.moves)).toContain('more rows')
      })
      it('Then: a multiplier of 2 skips the zero bits and says so', () => {
        const multiply = stepNamed(lessonFor('12.375', '2', 'mul'), 'Multiply')
        expect(text(multiply?.moves)).toContain('so skip them')
      })
    })
  })
})

describe('Test 4 - range steps appear only when needed and in order [Positive]', () => {
  describe('Given: 1e-20 × 1e-20', () => {
    describe('When: the lesson is built', () => {
      it('Then: Subnormal comes after Normalize and before Round', () => {
        const order = names(lessonFor('1e-20', '1e-20', 'mul'))
        expect(order).toContain('Subnormal')
        expect(order.indexOf('Normalize')).toBeLessThan(order.indexOf('Subnormal'))
        expect(order.indexOf('Subnormal')).toBeLessThan(order.indexOf('Round'))
        expect(order.indexOf('Round')).toBeLessThan(order.indexOf('Store exp'))
      })
    })
  })
  describe('Given: 1e20 × 1e20 and 3.4028235e38 + 3.4028235e38', () => {
    describe('When: the lessons are built', () => {
      it('Then: Too big and By mode follow Round', () => {
        for (const lesson of [
          lessonFor('1e20', '1e20', 'mul'),
          lessonFor('3.4028235e38', '3.4028235e38', 'add'),
        ]) {
          const order = names(lesson)
          expect(order.indexOf('Too big')).toBe(order.indexOf('By mode') - 1)
          expect(order.indexOf('Too big')).toBeGreaterThan(order.indexOf('Normalize'))
          expect(order.indexOf('By mode')).toBeLessThan(order.indexOf('Store exp'))
          expect(order).not.toContain('Subnormal')
        }
      })
    })
  })
  describe('Given: 1.5 + -1.5', () => {
    describe('When: the lesson is built', () => {
      it('Then: Zero comes right after Add, then Result', () => {
        const order = names(lessonFor('1.5', '-1.5', 'add'))
        expect(order).toEqual(['Operands', 'Align', 'Add', 'Zero', 'Result'])
      })
    })
  })
  describe('Given: ordinary numbers', () => {
    describe('When: the lessons are built', () => {
      it('Then: none of the range steps appear', () => {
        for (const [first, second, op] of [
          ['12.375', '0.1', 'add'],
          ['12.375', '2', 'mul'],
          ['1.5', '2.25', 'add'],
        ] as const) {
          const order = names(lessonFor(first, second, op))
          for (const name of ['Subnormal', 'Too big', 'By mode', 'Zero'])
            expect(order).not.toContain(name)
        }
      })
    })
  })
})

describe('Test 5 - subnormal operands [Positive]', () => {
  describe('Given: 1e-45 + 1e-45', () => {
    describe('When: the Operands step is read', () => {
      it('Then: it explains the missing hidden 1 and shows the subnormal table row', () => {
        const lesson = lessonFor('1e-45', '1e-45', 'add')
        const operands = stepNamed(lesson, 'Operands')
        expect(operands?.paragraphs[1]).toContain(
          'A stored exponent of 0 means no hidden 1. The true exponent is -126.',
        )
        const items = operands?.moves[0].items ?? []
        expect(items.some((item) => item.kind === 'fields' && item.active === 'subnormal')).toBe(
          true,
        )
        expect(text(items)).toContain('true exponent is −126')
      })
      it('Then: the traces use a zero hidden bit and exponent -126', () => {
        const core = coreResult('1e-45', '1', 'add', 'nearest')
        const magnitude = operandOf('A', core.operands[0].decoded)
        expect(magnitude.hidden).toBe(0)
        expect(magnitude.exponent).toBe(-126)
        expect(decodeBits(1).kind).toBe('subnormal')
      })
    })
  })
  describe('Given: 1e-45 × 2', () => {
    describe('When: the Exponents step is read', () => {
      it('Then: a subnormal stored exponent counts as 1', () => {
        const exponents = stepNamed(lessonFor('1e-45', '2', 'mul'), 'Exponents')
        expect(text(exponents?.moves[0].items)).toContain('counts as 1')
      })
    })
  })
})

describe('Test 6 - commutativity [Positive]', () => {
  const pairs: [string, string][] = [
    ['12.375', '0.1'],
    ['1.5', '-1.25'],
    ['1e-45', '1e-45'],
    ['0.1', '0.3'],
    ['3', '4'],
  ]
  describe.each(pairs)('Given: %s and %s', (first, second) => {
    describe('When: the operands are swapped', () => {
      it('Then: add and multiply give the same bits', () => {
        for (const op of ['add', 'mul'] as const) {
          expect(lessonFor(second, first, op).bits).toBe(lessonFor(first, second, op).bits)
        }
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

const randomHex = (random: () => number, low: number, span: number): string => {
  const sign = random() < 0.5 ? 0 : 1
  const exponentField = low + Math.floor(random() * span)
  const fraction = Math.floor(random() * 2 ** 23)
  const bits = sign * 2 ** 31 + exponentField * 2 ** 23 + fraction
  return `0x${bits.toString(16).toUpperCase().padStart(8, '0')}`
}

const checkPair = (first: string, second: string, op: Operation, mode: RoundingMode): boolean => {
  const prepared = prepareArithLesson(first, second, op, mode)
  if (prepared.kind !== 'lesson') return false
  const core = coreResult(first, second, op, mode)
  if (decodeBits(core.bits).kind !== 'normal') return false
  expect(prepared.lesson.hex).toBe(core.hex)
  return true
}

const checkRandomPairs = (op: Operation, seed: number, low: number, span: number): number => {
  const random = seededGenerator(seed)
  let checked = 0
  for (let index = 0; index < 200; index += 1) {
    const first = randomHex(random, low, span)
    const second = randomHex(random, low, span)
    const mode = roundingModes[Math.floor(random() * 4)]
    if (checkPair(first, second, op, mode)) checked += 1
  }
  return checked
}

describe('Test 7 - 200 seeded random pairs per operation [Positive]', () => {
  describe('Given: random normal operands', () => {
    describe('When: the lessons are built', () => {
      it('Then: every add lesson result equals the core result', () => {
        expect(checkRandomPairs('add', 7001, 60, 140)).toBeGreaterThan(150)
      })
      it('Then: every multiply lesson result equals the core result', () => {
        expect(checkRandomPairs('mul', 9001, 100, 60)).toBeGreaterThan(150)
      })
    })
  })
})

describe('Test 8 - the OperandRules table picks the right row [Positive]', () => {
  const rows: [string, string, Operation, number][] = [
    ['NaN', '1', 'add', 0],
    ['Infinity', '1', 'add', 3],
    ['Infinity', 'Infinity', 'add', 1],
    ['Infinity', '-Infinity', 'add', 2],
    ['0', '5', 'add', 4],
    ['0', '-0', 'add', 5],
    ['-0', '-0', 'add', 6],
    ['NaN', '1', 'mul', 0],
    ['Infinity', '0', 'mul', 1],
    ['Infinity', '-2', 'mul', 2],
    ['0', '-5', 'mul', 3],
    ['Infinity', 'Infinity', 'mul', 4],
  ]
  describe.each(rows)('Given: %s and %s (%s)', (first, second, op, expected) => {
    describe('When: the rule is looked up', () => {
      it(`Then: row ${expected} is the hot row`, () => {
        const core = coreResult(first, second, op, 'nearest')
        const [left, right] = core.operands
        expect(ruleIndexFor(op, left.decoded, right.decoded)).toBe(expected)
        const lesson = lessonFor(first, second, op)
        const table = stepNamed(lesson, 'Special')?.moves[1].items[0] as RulesItem
        expect(table.kind).toBe('rules')
        expect(table.active).toBe(expected)
        expect(table.rows).toEqual(op === 'add' ? addRules : multiplyRules)
      })
    })
  })
  describe('Given: ordinary operands', () => {
    describe('When: the rule is looked up', () => {
      it('Then: there is no special rule', () => {
        const core = coreResult('1.5', '2.25', 'add', 'nearest')
        const [left, right] = core.operands
        expect(ruleIndexFor('add', left.decoded, right.decoded)).toBe(-1)
        expect(ruleIndexFor('mul', left.decoded, right.decoded)).toBe(-1)
      })
    })
  })
  describe('Given: a special-rule lesson', () => {
    describe('When: the steps are listed', () => {
      it('Then: they are Operands, Special, Store exp, Store frac, Result', () => {
        expect(names(lessonFor('Infinity', '1', 'add'))).toEqual([
          'Operands',
          'Special',
          'Store exp',
          'Store frac',
          'Result',
        ])
      })
    })
  })
})

describe('Test 9 - boards and query defaults [Positive]', () => {
  describe('Given: the multiply boards', () => {
    describe('When: partial rows are built', () => {
      it('Then: each partial row is offset by its bit position', () => {
        const classification = classifyMultiply('1.5', '1.5', 'nearest')
        if (classification.kind !== 'multiply') throw new Error('expected multiply')
        const lesson = lessonFor('1.5', '1.5', 'mul')
        const board = stepNamed(lesson, 'Multiply')?.moves.at(-1)?.board
        const partials = board?.rows.filter((row) => row.label.startsWith('row ')) ?? []
        const positions = classification.context.trace.addedRows.map((partial) => partial.position)
        expect(partials).toHaveLength(positions.length)
        for (const [index, row] of partials.entries())
          expect(row.offset).toBe(24 - positions[index])
        expect(
          boardSlots(multiplyOperandsBoard(classification.context, true)).every(
            (slot) => slot.kind === 'cell',
          ),
        ).toBe(true)
      })
    })
  })
  describe('Given: arithmetic query params', () => {
    describe('When: parseArithmeticQuery reads empty params', () => {
      it('Then: defaults match the default operands and mode', () => {
        expect(parseArithmeticQuery(new URLSearchParams())).toEqual({
          a: '12.375',
          b: '0.1',
          mode: 'nearest',
          method: 'no-grs',
        })
      })
    })
  })
})

describe('Test 10 - the new copy uses plain short sentences [Positive]', () => {
  const lessons = [
    lessonFor('12.375', '2', 'mul'),
    lessonFor('0.1', '0.1', 'mul'),
    lessonFor('1e-20', '1e-20', 'mul'),
    lessonFor('1e20', '1e20', 'mul', 'chop'),
    lessonFor('1e-45', '1e-45', 'add'),
    lessonFor('1.5', '-1.5', 'add', 'down'),
    lessonFor('3.4028235e38', '3.4028235e38', 'add'),
    lessonFor('0', '-0', 'add', 'down'),
    lessonFor('Infinity', '0', 'mul'),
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
  describe('Given: the new templates and the generated lessons', () => {
    describe('When: every sentence is counted', () => {
      it('Then: none has more than 20 words', () => {
        const templates = [
          ...templatesOf(multiplyCopy),
          ...templatesOf(specialRuleCopy),
          ...templatesOf(addCopy),
        ]
        const sentences = [...templates.flatMap(splitSentences), ...lessons.flatMap(sentencesOf)]
        expect(sentences.filter((sentence) => countSentenceWords(sentence) > 20)).toEqual([])
      })
    })
  })
})
