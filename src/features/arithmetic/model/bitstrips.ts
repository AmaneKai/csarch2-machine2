// Layout helpers for bit-strip boards: long runs of zero columns are collapsed into gaps so wide values fit.
import type { Board, CarryRow, StripRow } from '../../../shared/lib/lesson'

export type { Board, CarryRow, StripRow }

export const maximumColumns = 56
export const collapseRunLimit = 26

export type GapRun = { start: number; length: number }
export type Slot = { kind: 'cell'; column: number } | { kind: 'gap'; start: number; length: number }

export const bitAt = (row: StripRow, column: number): '0' | '1' | null => {
  const index = column - row.offset
  if (index < 0 || index >= row.bits.length) return null
  return row.bits[index] === '1' ? '1' : '0'
}

export const zeroColumns = (board: Board): boolean[] =>
  Array.from({ length: board.columns }, (_, column) => {
    const rows = board.result === null ? board.rows : [...board.rows, board.result]
    const quiet = rows.every((row) => bitAt(row, column) !== '1')
    const carried = board.carry?.digits[column] === '1'
    return quiet && !carried
  })

const runsOf = (zero: boolean[], protectedColumns: ReadonlySet<number>): GapRun[] => {
  const runs: GapRun[] = []
  let start = -1
  for (let column = 0; column <= zero.length; column += 1) {
    const collapsible = column < zero.length && zero[column] && !protectedColumns.has(column)
    if (collapsible && start === -1) start = column
    if (!collapsible && start !== -1) {
      runs.push({ start, length: column - start })
      start = -1
    }
  }
  return runs
}

// Chooses which runs of zero columns to collapse: all very long runs, then the longest of the rest until the board fits.
export const collapsePlan = (
  zero: boolean[],
  protectedColumns: ReadonlySet<number> = new Set(),
  limits: { maximum?: number; runLimit?: number } = {},
): GapRun[] => {
  const maximum = limits.maximum ?? maximumColumns
  const runLimit = limits.runLimit ?? collapseRunLimit
  const runs = runsOf(zero, protectedColumns)
  const chosen = runs.filter((run) => run.length > runLimit)
  let width = zero.length - chosen.reduce((total, run) => total + run.length - 1, 0)
  const rest = runs
    .filter((run) => run.length <= runLimit && run.length >= 2)
    .sort((first, second) => second.length - first.length)
  for (const run of rest) {
    if (width <= maximum) break
    chosen.push(run)
    width -= run.length - 1
  }
  return chosen.sort((first, second) => first.start - second.start)
}

export const layoutSlots = (columns: number, gaps: GapRun[]): Slot[] => {
  const slots: Slot[] = []
  let column = 0
  for (const gap of gaps) {
    while (column < gap.start) slots.push({ kind: 'cell', column: column++ })
    slots.push({ kind: 'gap', start: gap.start, length: gap.length })
    column = gap.start + gap.length
  }
  while (column < columns) slots.push({ kind: 'cell', column: column++ })
  return slots
}

export const protectedColumnsOf = (board: Board): Set<number> => {
  const grid = board.gridPoint === undefined ? 1 : board.gridPoint
  const columns = [board.point, board.point + 1]
  if (grid !== null) columns.push(grid, grid + 1)
  return new Set(columns)
}

export const boardSlots = (board: Board): Slot[] =>
  layoutSlots(board.columns, collapsePlan(zeroColumns(board), protectedColumnsOf(board)))

export const slotWidths = (slots: Slot[]): number[] =>
  slots.map((slot) => (slot.kind === 'gap' ? gapWidthInCells : 1))

export const gapWidthInCells = 7

export const slotIndexOfColumn = (slots: Slot[], column: number): number => {
  const index = slots.findIndex((slot) =>
    slot.kind === 'cell'
      ? slot.column === column
      : column >= slot.start && column < slot.start + slot.length,
  )
  if (index === -1) throw new RangeError(`Column ${column} is outside the board.`)
  return index
}

export const slotStarts = (slots: Slot[]): number[] => {
  let total = 0
  return slotWidths(slots).map((width) => {
    const start = total
    total += width
    return start
  })
}

export const slotPosition = (slots: Slot[], column: number): number | null => {
  const whole = Math.floor(column)
  const fraction = column - whole
  const index = slots.findIndex((slot) => slot.kind === 'cell' && slot.column === whole)
  if (index === -1) return null
  const before = slotWidths(slots)
    .slice(0, index)
    .reduce((total, width) => total + width, 0)
  return before + fraction
}

export const totalWidthInCells = (slots: Slot[]): number =>
  slotWidths(slots).reduce((total, width) => total + width, 0)

export const layoutKey = (slots: Slot[]): string =>
  slots.map((slot) => (slot.kind === 'gap' ? `g${slot.start}:${slot.length}` : 'c')).join('')

export const rowLabelOf = (row: StripRow): string => `${row.sign}${row.label}`
