import { collapseRows, type DoublingRow, type HalvingRow, isGap } from './binary-tape-data'
import { type MoveLog, row } from './step-kit'
import { halvingTape, headRowsFor, type Tape } from './tape'

export const addHalvingRows = (log: MoveLog, rows: HalvingRow[]): void => {
  const tape = halvingTape(rows)
  let position = 0
  for (const entry of collapseRows(rows)) {
    if (isGap(entry)) {
      position += entry.gap
      log.add(`${entry.gap} more rows follow the same pattern.`, [
        row(`… ${entry.gap} more rows`, {
          muted: true,
          tape: { tape, index: position - 1, gap: entry.gap },
        }),
      ])
      continue
    }
    const text = `${entry.number} ÷ 2 = ${entry.quotient}, remainder ${entry.remainder}`
    log.add(`${text}.`, [row(text, { tape: { tape, index: position } })])
    position += 1
  }
}

export const addDoublingRows = (
  log: MoveLog,
  rows: DoublingRow[],
  tape: Tape,
  closing: ReturnType<typeof row>,
): void => {
  const entries = collapseRows(rows, headRowsFor(tape.cycle))
  let position = 0
  entries.forEach((entry, index) => {
    const isLast = index === entries.length - 1
    if (isGap(entry)) {
      position += entry.gap
      log.add(`${entry.gap} more rows follow the same pattern.`, [
        row(`… ${entry.gap} more rows`, {
          muted: true,
          tape: { tape, index: position - 1, gap: entry.gap },
        }),
        ...(isLast ? [closing] : []),
      ])
      return
    }
    const text = `${entry.before} × 2 = ${entry.product} → digit ${entry.digit}`
    const caption = `Double ${entry.before}. The digit before the point is ${entry.digit}.`
    log.add(caption, [row(text, { tape: { tape, index: position } }), ...(isLast ? [closing] : [])])
    position += 1
  })
}
