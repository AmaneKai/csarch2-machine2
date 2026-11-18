import { describe, expect, it } from 'vitest'
import { convertDecimal } from '../../../entities/ieee754'
import {
  counterText,
  cycleVisible,
  detectCycle,
  doublingRows,
  doublingTape,
  halvingRows,
  halvingTape,
  headRowsFor,
  type Lesson,
  rowsAsText,
  type Tape,
  type TapeRef,
  type TapeRow,
  trayDigits,
} from '../../../shared/lib/lesson'
import { prepareConvertPageLesson } from '../index'

const tapesOf = (lesson: Lesson): { tape: Tape; refs: TapeRef[] }[] => {
  const found = new Map<Tape, TapeRef[]>()
  for (const step of lesson.steps) {
    const lastMove = step.moves.at(-1)
    for (const item of lastMove?.items ?? []) {
      if (item.kind !== 'row' || !item.tape) continue
      found.set(item.tape.tape, [...(found.get(item.tape.tape) ?? []), item.tape])
    }
  }
  return [...found].map(([tape, refs]) => ({ tape, refs }))
}

const lessonFor = (input: string): Lesson => {
  const preparation = prepareConvertPageLesson(input, 'nearest')
  if (preparation.kind !== 'lesson') throw new Error(`No lesson for ${input}`)
  return preparation.lesson
}

const scaled = (text: string, places: number): bigint => {
  const [whole, fraction = ''] = text.split('.')
  return BigInt(whole + fraction.padEnd(places, '0'))
}

const placesOf = (text: string): number => (text.split('.')[1] ?? '').length

const assertDoublingRow = (row: TapeRow, previous: TapeRow | undefined): void => {
  const [before, , product] = row.cells
  const places = Math.max(placesOf(before), placesOf(product))
  expect(scaled(product, places)).toBe(scaled(before, places) * 2n)
  const one = 10n ** BigInt(places)
  expect(row.digit).toBe(scaled(product, places) >= one ? '1' : '0')
  if (!previous) return
  const carried = scaled(previous.cells[2], places) - (previous.digit === '1' ? one : 0n)
  expect(scaled(before, places)).toBe(carried)
}

describe('Test 1 - the pure tape helpers [Positive]', () => {
  describe('Given: the rows of 12 and 0.375', () => {
    describe('When: the tapes are built', () => {
      it('Then: halving reads 1100 from the last remainder first', () => {
        const tape = halvingTape(halvingRows(12n))
        expect(tape.rows).toHaveLength(4)
        expect(tape.rows[0].cells).toEqual(['12', '÷ 2', '6', 'remainder 0'])
        expect(trayDigits(tape, 4).join('')).toBe('1100')
        expect(trayDigits(tape, 3).join('')).toBe('100')
        expect(counterText(tape, 3)).toBe('row 3 of 4')
      })
      it('Then: doubling ends exactly and has no cycle', () => {
        const result = doublingRows(375n, 1000n, 4)
        const tape = doublingTape(result)
        expect(tape.rows.map((row) => row.digit).join('')).toBe('011')
        expect(tape.cycle).toBeNull()
        expect(tape.stopReason).toBe('The fraction reached 0, so the digits end exactly.')
        expect(trayDigits(tape, 3).join('')).toBe('011')
      })
    })
  })
  describe('Given: 0.1', () => {
    describe('When: the doubling tape is built', () => {
      it('Then: the cycle 0011 is found and named', () => {
        const tape = doublingTape(doublingRows(1n, 10n, 0))
        expect(tape.cycle).toEqual({ start: 1, length: 4, digits: '0011' })
        expect(tape.stopReason).toContain('0011 repeats forever')
        expect(cycleVisible(tape, 5)).toBe(false)
        expect(cycleVisible(tape, 6)).toBe(true)
      })
    })
  })
  describe('Given: rows with no repeated state', () => {
    describe('When: detectCycle runs', () => {
      it('Then: it returns null', () => {
        expect(detectCycle([])).toBeNull()
      })
    })
  })
  describe('Given: a tape', () => {
    describe('When: it is copied', () => {
      it('Then: a header and one tab-separated line per row come out', () => {
        const lines = rowsAsText(halvingTape(halvingRows(5n))).split('\n')
        expect(lines[0]).toBe('number\tstep\tquotient\tremainder')
        expect(lines).toHaveLength(4)
      })
    })
  })
})

const inputs = ['0.1', '1e-45', '16777215.5', '10000000000', '1e39', '-5.5', '12.375']

describe.each(inputs)('Test 2 - the tape matches the engine for %s [Positive]', (input) => {
  describe('Given: the lesson built from the real core', () => {
    const lesson = lessonFor(input)
    const tapes = tapesOf(lesson)

    describe('When: its tapes are read', () => {
      it('Then: every halving row is real arithmetic and the tray is the whole part in binary', () => {
        const halving = tapes.filter((entry) => entry.tape.kind === 'halving')
        for (const { tape } of halving) {
          tape.rows.forEach((row, index) => {
            const number = BigInt(row.cells[0])
            expect(BigInt(row.cells[2])).toBe(number / 2n)
            expect(row.digit).toBe(String(number % 2n))
            if (index > 0) expect(row.cells[0]).toBe(tape.rows[index - 1].cells[2])
          })
          expect(tape.rows.at(-1)?.cells[2]).toBe('0')
          const whole = BigInt(tape.rows[0].cells[0])
          expect(trayDigits(tape, tape.rows.length).join('')).toBe(whole.toString(2))
        }
      })
      it('Then: every doubling row is real arithmetic and its digits match the core fraction', () => {
        const doubling = tapes.filter((entry) => entry.tape.kind === 'doubling')
        for (const { tape } of doubling) {
          tape.rows.forEach((row, index) => {
            assertDoublingRow(row, index > 0 ? tape.rows[index - 1] : undefined)
          })
        }
      })
      it('Then: the displayed rows are collapsed to head + gap + 3, keeping a whole cycle visible', () => {
        for (const { tape, refs } of tapes) {
          const shown = refs.length
          const head = headRowsFor(tape.cycle)
          if (tape.rows.length <= 8 || tape.rows.length <= head + 4) {
            expect(shown).toBe(tape.rows.length)
          } else expect(shown).toBe(head + 1 + 3)
        }
      })
    })
  })
})

type EngineStep = { id: string; table?: { rows: string[][] } }
type EngineResult = { value: { steps: EngineStep[]; bits: number } }

const engineOf = (input: string): EngineResult =>
  convertDecimal(input, 'nearest') as unknown as EngineResult

describe.each(inputs)(
  'Test 3 - the tape agrees with the engine tables for %s [Positive]',
  (input) => {
    describe('Given: the core integer-division and fraction-multiplication tables', () => {
      const tapes = tapesOf(lessonFor(input))
      const engine = engineOf(input).value
      const integerTable = engine.steps.find((step) => step.id === 'integer-division')?.table?.rows
      const fractionTable = engine.steps.find((step) => step.id === 'fraction-multiplication')
        ?.table?.rows

      describe('When: the whole part tape is compared row by row', () => {
        it('Then: every row equals the engine row', () => {
          const halving = tapes.find((entry) => entry.tape.kind === 'halving')
          if (!integerTable || integerTable.length === 0) return
          expect(halving?.tape.rows).toHaveLength(integerTable.length)
          halving?.tape.rows.forEach((row, index) => {
            expect([row.cells[0], row.cells[2], row.digit]).toEqual(integerTable[index])
          })
        })
      })
      describe('When: the fraction tape is compared row by row', () => {
        it('Then: every row equals the engine row', () => {
          const doubling = tapes.find((entry) => entry.tape.kind === 'doubling')
          if (!fractionTable || !doubling) return
          expect(doubling.tape.rows.length).toBeGreaterThan(0)
          expect(doubling.tape.rows.length).toBeLessThanOrEqual(fractionTable.length)
          doubling.tape.rows.forEach((row, index) => {
            expect([row.cells[0], row.cells[2], row.digit]).toEqual(fractionTable[index])
          })
        })
      })
      describe('When: the input has no engine tables (special values)', () => {
        it('Then: the count tape equals the stored fraction bits, or there is no tape', () => {
          if (integerTable || fractionTable) return
          const halving = tapes.find((entry) => entry.tape.kind === 'halving')
          if (!halving) {
            expect(tapes).toHaveLength(0)
            return
          }
          const stored = engine.bits.toString(2).padStart(32, '0').slice(9).replace(/^0+/, '')
          expect(trayDigits(halving.tape, halving.tape.rows.length).join('')).toBe(stored)
        })
      })
    })
  },
)

describe('Test 4 - the teaching moments [Positive]', () => {
  describe('Given: 0.1', () => {
    describe('When: the lesson tape is read', () => {
      it('Then: the cycle is 0011 and the reason says so', () => {
        const fraction = tapesOf(lessonFor('0.1')).find((entry) => entry.tape.kind === 'doubling')
        expect(fraction?.tape.cycle?.digits).toBe('0011')
        expect(fraction?.tape.stopReason).toContain('0011 repeats forever')
      })
    })
  })
  describe('Given: 10000000000 and 16777215.5', () => {
    describe('When: the whole part tape is read', () => {
      it('Then: the long integer part is collapsed to 3 + gap + 3', () => {
        for (const input of ['10000000000', '16777215.5']) {
          const halving = tapesOf(lessonFor(input)).find((entry) => entry.tape.kind === 'halving')
          expect(halving?.tape.rows.length).toBeGreaterThan(8)
          expect(halving?.refs).toHaveLength(7)
          expect(halving?.refs[3].gap).toBe((halving?.tape.rows.length ?? 0) - 6)
        }
      })
    })
  })
  describe('Given: 1e-45 and 1e39', () => {
    describe('When: the tapes are read', () => {
      it('Then: no cycle is ever claimed', () => {
        for (const input of ['1e-45', '1e39']) {
          for (const { tape } of tapesOf(lessonFor(input))) expect(tape.cycle).toBeNull()
        }
      })
    })
  })
})
