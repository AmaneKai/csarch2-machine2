import type { WorkItem } from './lesson-types'
import type { Tape } from './tape'

export type TapeBlockEntry = { index: number; gap?: number; isNew: boolean }

export type WorkBlock =
  | { type: 'item'; item: WorkItem; index: number }
  | {
      type: 'tape'
      tape: Tape
      entries: TapeBlockEntry[]
      revealed: number
    }

/** Groups consecutive row items sharing a tape into unified WorkTape blocks. */
export const groupWorkBlocks = (items: WorkItem[], firstNewItem: number): WorkBlock[] => {
  const blocks: WorkBlock[] = []
  items.forEach((item, index) => {
    const reference = item.kind === 'row' ? item.tape : undefined
    if (!reference) {
      blocks.push({ type: 'item', item, index })
      return
    }
    const entry: TapeBlockEntry = {
      index: reference.index,
      gap: reference.gap,
      isNew: index >= firstNewItem,
    }
    const previous = blocks[blocks.length - 1]
    if (previous?.type === 'tape' && previous.tape === reference.tape) {
      previous.entries.push(entry)
      previous.revealed = Math.max(previous.revealed, reference.index + 1)
      return
    }
    blocks.push({
      type: 'tape',
      tape: reference.tape,
      entries: [entry],
      revealed: reference.index + 1,
    })
  })
  return blocks
}
