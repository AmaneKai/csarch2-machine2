/**
 * A real binary32 significand has 24 digits (48 for a product), far too many for one row of cubes.
 * We collapse long runs of the same digit into one labelled group cube so the row stays readable.
 * The group keeps the full digits so a hover title and the calculation list can show everything.
 */
export type DigitCell =
  | { kind: 'digit'; digit: string }
  | { kind: 'point' }
  | { kind: 'group'; digit: string; count: number; full: string; mixed?: boolean }

const minimumRun = 3

type Run = { start: number; length: number }

const runsOf = (text: string): Run[] => {
  const runs: Run[] = []
  let start = 0
  for (let position = 1; position <= text.length; position += 1) {
    if (position < text.length && text[position] === text[start] && text[start] !== '.') continue
    if (text[start] !== '.') runs.push({ start, length: position - start })
    start = position
  }
  return runs
}

/**
 * Turns "1.0000000000000000000011" into at most `maximumCells` cells. The longest runs collapse
 * first, because they hold the least information per cube. The point is never merged.
 */
export const collapseDigits = (text: string, maximumCells: number): DigitCell[] => {
  if (!/^[01]*\.?[01]*$/.test(text)) throw new RangeError(`Not a binary string: ${text}`)
  if (maximumCells < 3) throw new RangeError('Need room for at least 3 cells.')
  const collapsed = new Set<number>()
  const candidates = runsOf(text)
    .filter((run) => run.length >= minimumRun)
    .sort((first, second) => second.length - first.length || first.start - second.start)
  const cellCount = (): number => {
    let total = text.length
    for (const index of collapsed) total -= candidates[index].length - 1
    return total
  }
  for (let index = 0; index < candidates.length && cellCount() > maximumCells; index += 1) {
    collapsed.add(index)
  }
  const byStart = new Map(
    candidates.flatMap((run, index) => (collapsed.has(index) ? [[run.start, run] as const] : [])),
  )
  const cells: DigitCell[] = []
  for (let position = 0; position < text.length; ) {
    const run = byStart.get(position)
    if (run) {
      cells.push({
        kind: 'group',
        digit: text[position],
        count: run.length,
        full: text.slice(position, position + run.length),
      })
      position += run.length
      continue
    }
    cells.push(
      text[position] === '.' ? { kind: 'point' } : { kind: 'digit', digit: text[position] },
    )
    position += 1
  }
  return squeezeMixedDigits(cells, maximumCells)
}

/**
 * Real digits are not always runs, so run-collapsing alone can leave a row too long. As a last
 * resort the plain digits just after the point are merged into one mixed group, keeping the leading
 * digits and the tail visible. The group keeps the full digits for the hover title.
 */
const squeezeMixedDigits = (cells: DigitCell[], maximumCells: number): DigitCell[] => {
  const excess = cells.length - maximumCells
  if (excess <= 0) return cells
  const pointIndex = cells.findIndex((cell) => cell.kind === 'point')
  const start = Math.max(pointIndex + 3, 3)
  const end = start + excess + 1
  const span = cells.slice(start, end)
  if (span.length < 2 || span.some((cell) => cell.kind === 'point')) return cells
  const full = fullTextOf(span)
  const merged: DigitCell = { kind: 'group', digit: '…', count: full.length, full, mixed: true }
  return [...cells.slice(0, start), merged, ...cells.slice(end)]
}

export const fullTextOf = (cells: DigitCell[]): string =>
  cells
    .map((cell) => (cell.kind === 'point' ? '.' : cell.kind === 'digit' ? cell.digit : cell.full))
    .join('')
