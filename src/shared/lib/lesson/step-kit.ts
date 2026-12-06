// Building blocks for lesson steps: working rows, a move log that records each animation, and the exponent, fraction and result moves.
import { exponentTests } from './binary-tape-data'
import type { Move, RowItem, Step, WorkItem } from './lesson-types'
import type { TapeRef } from './tape'

export type StepDraft = Omit<Step, 'tag'>
export type NamedChips = { sign: string; exponent: string; fraction: string; hex: string }
export type MoveLog = ReturnType<typeof createLog>

export const signBlocks = 1
export const exponentBlocks = 8
export const fractionFieldWidth = 23

export const row = (
  text: string,
  options: { result?: boolean; muted?: boolean; tape?: TapeRef } = {},
): RowItem => ({ kind: 'row', text, ...options })

export const gapRow = (gap: number, noun: string): RowItem =>
  row(`… ${gap} more ${noun}`, { muted: true })

export const chipListOf = (chips: NamedChips): string[] => [
  chips.sign,
  chips.exponent,
  chips.fraction,
  chips.hex,
]

// Creates a move log: each call records one animation move with its rows, chips and boards.
export const createLog = (
  placed: number,
  chips: NamedChips,
  toList: (chips: NamedChips) => string[] = chipListOf,
) => {
  const items: WorkItem[] = []
  const moves: Move[] = []
  return {
    items,
    moves,
    add(
      caption: string,
      added: WorkItem[],
      overrides: { placed?: number; chips?: NamedChips } = {},
    ) {
      items.push(...added)
      moves.push({
        caption,
        items: [...items],
        placed: overrides.placed ?? placed,
        chips: toList(overrides.chips ?? chips),
      })
    },
  }
}

export const draftFrom = (
  name: string,
  copy: { title: string; paragraphs: readonly [string, string]; why: string },
  fill: (template: string) => string,
  moves: Move[],
  secondParagraph?: string,
): StepDraft => ({
  name,
  title: fill(copy.title),
  paragraphs: [fill(copy.paragraphs[0]), fill(secondParagraph ?? copy.paragraphs[1])],
  why: fill(copy.why),
  moves,
})

const placeCells = (tests: ReturnType<typeof exponentTests>, tested: number) =>
  tests.map((test, index): Extract<WorkItem, { kind: 'places' }>['cells'][number] => {
    if (index > tested) return { weight: test.place, bit: '', state: 'idle' }
    const bit = String(test.bit) as '0' | '1'
    if (index === tested) return { weight: test.place, bit, state: 'hot' }
    return { weight: test.place, bit, state: test.bit === 1 ? 'on' : 'off' }
  })

// Moves that test powers of two one by one to build the exponent bits.
export const addExponentTests = (
  log: MoveLog,
  stored: number,
  chipsFor: (litSum: string) => NamedChips,
): void => {
  const tests = exponentTests(stored)
  const bits = tests.map((test) => test.bit).join('')
  const placesIndex = log.items.length
  let litSum = 0
  tests.forEach((test, index) => {
    litSum += test.bit === 1 ? test.place : 0
    const caption =
      test.bit === 1
        ? `${test.before} is at least ${test.place}, so write 1. Left over: ${test.after}.`
        : `${test.before} is less than ${test.place}, so write 0. Nothing is subtracted.`
    const added: WorkItem[] = []
    const cells: WorkItem = { kind: 'places', cells: placeCells(tests, index) }
    if (index === 0) log.items.push(cells)
    else log.items[placesIndex] = cells
    if (index === tests.length - 1) added.push(row(`${stored} = ${bits}`, { result: true }))
    log.add(caption, added, {
      placed: signBlocks + index + 1,
      chips: chipsFor(String(litSum)),
    })
  })
  if (litSum !== stored) throw new Error('Internal error: exponent tests do not add up.')
}

// Moves that copy the fraction bits into the register, 23 in all.
export const addFractionMoves = (
  log: MoveLog,
  options: {
    bits: string
    base: number
    intro: { caption: string; rows: WorkItem[] }
    chipsFor: (filled: number) => NamedChips
  },
): void => {
  const { bits, base, intro, chipsFor } = options
  const count = bits.replace(/0+$/, '').length
  const minisIndex = log.items.length + intro.rows.length
  const minis = (filled: number, fresh: number): WorkItem => ({
    kind: 'minis',
    digits: bits,
    filled,
    fresh,
  })
  log.add(intro.caption, [...intro.rows, minis(0, 0)], { chips: chipsFor(0) })
  log.items[minisIndex] = minis(count, 0)
  const noun = count === 1 ? 'digit' : 'digits'
  log.add(
    count === 0
      ? 'There are no 1 digits to copy.'
      : `Copy the ${count} ${noun} into the fraction field.`,
    [],
    { placed: base + count, chips: chipsFor(count) },
  )
  log.items[minisIndex] = minis(fractionFieldWidth, count)
  const padding = fractionFieldWidth - count
  log.add(
    padding === 0
      ? 'No zeros are needed. The field is full.'
      : `Fill the other ${padding} places with zeros.`,
    [row(`padded ${padding} zeros`)],
    { placed: base + fractionFieldWidth, chips: chipsFor(fractionFieldWidth) },
  )
}

const nibbleWeights = [8, 4, 2, 1]

const nibblesOf = (bits: string, revealed: boolean): WorkItem => ({
  kind: 'nibbles',
  nibbles: Array.from({ length: 8 }, (_, index) => {
    const group = bits.slice(index * 4, index * 4 + 4)
    const lit = nibbleWeights.filter((_weight, position) => group[position] === '1')
    const base = { bits: group, startBit: index * 4, fresh: true }
    if (!revealed) return base
    return {
      ...base,
      equation: lit.length === 0 ? '0' : lit.join('+'),
      digit: Number.parseInt(group, 2).toString(16).toUpperCase(),
    }
  }),
})

// Moves that group the finished bits into nibbles and read them as hexadecimal.
export const addResultMoves = (
  log: MoveLog,
  options: { bits: string; hex: string; chips: NamedChips; placed?: number },
): void => {
  const { bits, hex, chips, placed } = options
  const nibblesIndex = log.items.length
  log.add('Cut the 32 bits into groups of four.', [nibblesOf(bits, false)], { chips, placed })
  log.items[nibblesIndex] = nibblesOf(bits, true)
  log.add(
    'Add the place values 8, 4, 2, 1 that have a 1. That gives one hex digit.',
    [row(hex, { result: true })],
    { chips: { ...chips, hex }, placed },
  )
}
