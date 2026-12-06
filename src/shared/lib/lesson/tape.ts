// Models the halving and doubling tapes: rows, repeating cycles and what is revealed so far.
import type { DoublingResult, DoublingRow, HalvingRow } from './binary-tape-data'

export const tapeWindowRows = 6
export const tapeRowHeight = 28

export type TapeKind = 'halving' | 'doubling'
export type TapeRow = { cells: string[]; digit: '0' | '1' }
export type TapeCycle = { start: number; length: number; digits: string }

export type Tape = {
  kind: TapeKind
  columns: string[]
  rows: TapeRow[]
  digitOrder: 'newest-left' | 'newest-right'
  stopReason: string
  stopDetail: string
  cycle: TapeCycle | null
}

export type TapeRef = { tape: Tape; index: number; gap?: number }

// Finds a repeating run in the doubling rows, which means the fraction never ends in binary.
export const detectCycle = (rows: DoublingRow[]): TapeCycle | null => {
  const firstSeen = new Map<string, number>()
  for (let index = 0; index < rows.length; index += 1) {
    const earlier = firstSeen.get(rows[index].before)
    if (earlier !== undefined) {
      const digits = rows
        .slice(earlier, index)
        .map((row) => row.digit)
        .join('')
      return { start: earlier, length: index - earlier, digits }
    }
    firstSeen.set(rows[index].before, index)
  }
  return null
}

export const halvingTape = (rows: HalvingRow[]): Tape => ({
  kind: 'halving',
  columns: ['number', 'step', 'quotient', 'remainder'],
  rows: rows.map((row) => ({
    cells: [`${row.number}`, '÷ 2', `${row.quotient}`, `remainder ${row.remainder}`],
    digit: String(row.remainder) as '0' | '1',
  })),
  digitOrder: 'newest-left',
  stopReason: 'The number reached 0, so these remainders are all the bits.',
  stopDetail: 'The number reached 0, so these remainders are all the bits.',
  cycle: null,
})

const enoughBits = '24 bits are enough, the rest decides rounding.'
const exactEnd = 'The fraction reached 0, so the digits end exactly.'

const doublingStopReason = (result: DoublingResult, cycle: TapeCycle | null): string => {
  if (result.endedExactly) return exactEnd
  return cycle ? `${cycle.digits} repeats forever. ${enoughBits}` : enoughBits
}

export const doublingTape = (result: DoublingResult): Tape => {
  const cycle = result.endedExactly ? null : detectCycle(result.rows)
  return {
    kind: 'doubling',
    columns: ['fraction', 'step', 'product', 'digit'],
    rows: result.rows.map((row) => ({
      cells: [row.before, '× 2', row.product, `digit ${row.digit}`],
      digit: String(row.digit) as '0' | '1',
    })),
    digitOrder: 'newest-right',
    stopReason: doublingStopReason(result, cycle),
    stopDetail: result.endedExactly ? exactEnd : enoughBits,
    cycle,
  }
}

export const headRowsFor = (cycle: TapeCycle | null): number =>
  cycle ? Math.max(3, cycle.start + cycle.length + 1) : 3

export const revealedOf = (ref: TapeRef): number => ref.index + 1

export const trayDigits = (tape: Tape, revealed: number): string[] => {
  const shown = tape.rows.slice(0, Math.max(0, Math.min(revealed, tape.rows.length)))
  const digits = shown.map((row) => row.digit)
  return tape.digitOrder === 'newest-left' ? digits.reverse() : digits
}

export const counterText = (tape: Tape, revealed: number): string =>
  `row ${Math.min(revealed, tape.rows.length)} of ${tape.rows.length}`

export const cycleVisible = (tape: Tape, revealed: number): boolean =>
  tape.cycle !== null && revealed > tape.cycle.start + tape.cycle.length

export const inCycle = (tape: Tape, index: number): boolean =>
  tape.cycle !== null && index >= tape.cycle.start && index < tape.cycle.start + tape.cycle.length

export const stopVisible = (tape: Tape, revealed: number): boolean => revealed >= tape.rows.length

export const rowsAsText = (tape: Tape): string =>
  [tape.columns.join('\t'), ...tape.rows.map((row) => row.cells.join('\t'))].join('\n')
