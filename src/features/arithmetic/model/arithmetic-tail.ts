// Steps shared by addition and multiplication after the exact result is known:
// normal rounding, subnormal shift, overflow, then storing the exponent and fraction.
import {
  type ArithmeticResult,
  decodeBits,
  type EncodeResult,
  type RoundingMode,
  toBinaryField,
} from '../../../entities/ieee754'
import {
  addChooseByModeMoves,
  addCountRoundMoves,
  addRoundMoves,
  addSubnormalFractionMoves,
  buildFieldExponentStep,
  buildZeroLikeExponentStep,
  buildZeroLikeFractionStep,
  countRoundOf,
  largestNormalText,
  type PatternContext,
  roundInfoOf,
  specialCopy,
  type SubnormalFractionVariant,
} from '../../../entities/lesson'
import {
  addExponentTests,
  addFractionMoves,
  addResultMoves,
  type Board,
  createLog,
  draftFrom,
  exponentBlocks,
  fieldRowFor,
  fractionFieldWidth,
  gapRow,
  type Move,
  type NamedChips,
  row,
  signBlocks,
  type StepDraft,
} from '../../../shared/lib/lesson'
import { superscript } from '../../../shared/lib/text'
import { addCopy, fillAdd } from './add-copy'
import { addChipList, addChips } from './add-steps'

const minimumExponent = -126
const maximumExponent = 127
const maximumShiftMoves = 6

export type TailKind = 'normal' | 'subnormal' | 'overflow'

export type TailContext = {
  mode: RoundingMode
  noun: 'sum' | 'product'
  result: ArithmeticResult
  encoding: EncodeResult
  negative: boolean
  exponent: number
  leadingColumn: number
  columns: number
  significant: string
  normalizedBoard: Board
  names: { exponent: string; fraction: string }
  chipExponent?: (exponent: number) => string
}

// Decides how the result ends: a normal number, a subnormal or an overflow to Infinity/largest finite.
export const tailKindOf = (encoding: EncodeResult): TailKind => {
  if (encoding.flags.overflow) return 'overflow'
  if (encoding.unbiasedExponent < minimumExponent) return 'subnormal'
  return 'normal'
}

const finalOf = (tc: TailContext) => {
  const decoded = decodeBits(tc.result.bits)
  return { biased: decoded.exponentField, exponent: decoded.exponentField - 127, decoded }
}

const chipExp = (tc: TailContext, exponent: number): string =>
  tc.chipExponent ? tc.chipExponent(exponent) : String(exponent)

const chipsOf = (tc: TailContext, changes: Parameters<typeof addChips>[1] = {}): NamedChips =>
  addChips({ result: tc.result }, changes)

const newLog = (_tc: TailContext, placed: number, chips: NamedChips) =>
  createLog(placed, chips, addChipList)

const fillFor = (tc: TailContext, extra: Partial<{ e: number; biased: number }> = {}) => {
  const final = finalOf(tc)
  return (template: string): string =>
    fillAdd(template, {
      low: '',
      high: '',
      shift: 0,
      mode: tc.mode,
      e: extra.e ?? final.exponent,
      biased: extra.biased ?? final.biased,
      noun: tc.noun,
    })
}

const draftOf = (
  name: string,
  copy: { title: string; paragraphs: readonly [string, string]; why: string },
  tc: TailContext,
  moves: Move[],
): StepDraft => draftFrom(name, copy, fillFor(tc), moves)

export const patternOf = (tc: TailContext): PatternContext => {
  const final = finalOf(tc)
  return {
    input: tc.result.hex,
    absoluteText: tc.result.hex,
    mode: tc.mode,
    sign: final.decoded.sign,
    negative: final.decoded.sign === 1,
    exponentField: final.decoded.exponentField,
    fractionBits: toBinaryField(final.decoded.fraction, fractionFieldWidth),
    bits: tc.result.bits.toString(2).padStart(32, '0'),
    hex: tc.result.hex,
    spaced: tc.result.spacedBinary,
    layout: {
      base: chipsOf(tc),
      toList: addChipList,
      names: { exponent: tc.names.exponent, fraction: tc.names.fraction, result: 'Result' },
    },
  }
}

const withResultRow = (
  board: Board,
  change: { bits: string; offset: number; exponent: number },
): Board => (board.result === null ? board : { ...board, result: { ...board.result, ...change } })

const attachBoards = (moves: Move[], boards: (Board | undefined)[]): void => {
  moves.forEach((move, index) => {
    const board = boards[Math.min(index, boards.length - 1)]
    if (board) move.board = board
  })
}

const shiftStepsOf = (places: number): (number | 'jump')[] => {
  const singles = Array.from({ length: places }, (_, index) => index + 1)
  if (1 + places <= maximumShiftMoves) return singles
  return [1, 2, 3, 'jump', places]
}

const shiftedBoard = (tc: TailContext, placesTotal: number, done: number): Board => ({
  columns: tc.columns + placesTotal,
  rows: [],
  result: {
    label: 'Result',
    sign: tc.negative ? '−' : '+',
    exponent: tc.exponent + done,
    bits: tc.significant,
    offset: tc.leadingColumn + done,
  },
  carry: null,
  sweep: tc.columns + placesTotal,
  point: tc.leadingColumn,
  gridPoint: null,
  windowStart: tc.leadingColumn,
})

export const buildSubnormalShiftStep = (tc: TailContext): StepDraft => {
  const places = minimumExponent - tc.exponent
  const log = newLog(tc, 0, chipsOf(tc, { exponent: chipExp(tc, tc.exponent) }))
  const boards: Board[] = []
  const exponentChip = (value: number) => chipsOf(tc, { exponent: chipExp(tc, value) })
  log.add(
    `The exponent is ${tc.exponent}. That is below ${minimumExponent}. Shift right ${places} places.`,
    [
      row(`${tc.exponent} < ${minimumExponent}`),
      row(`shift = ${minimumExponent} − (${tc.exponent}) = ${places}`),
    ],
  )
  boards.push(shiftedBoard(tc, places, 0))
  for (const step of shiftStepsOf(places)) {
    if (step === 'jump') {
      const skipped = places - 4
      log.add(`Shift right ${skipped} more places at once.`, [gapRow(skipped, 'places')], {
        chips: exponentChip(tc.exponent + places - 1),
      })
      boards.push(shiftedBoard(tc, places, places - 1))
      continue
    }
    const isFinal = step === places
    const caption = isFinal
      ? `The exponent is ${minimumExponent} now. Every bit that fell off is kept.`
      : `Shift right one place. The exponent is now ${tc.exponent + step}.`
    log.add(caption, [row(`× 2${superscript(tc.exponent + step)}`, { result: isFinal })], {
      chips: exponentChip(tc.exponent + step),
    })
    boards.push(shiftedBoard(tc, places, step))
  }
  attachBoards(log.moves, boards)
  return draftOf('Subnormal', addCopy.subnormalRange, tc, log.moves)
}

export const buildNormalRoundStep = (tc: TailContext): StepDraft => {
  const info = roundInfoOf(tc.encoding)
  const log = newLog(tc, 0, chipsOf(tc, { exponent: chipExp(tc, tc.exponent) }))
  addRoundMoves(log, info)
  const last = log.moves.length - 1
  const rounded = withResultRow(tc.normalizedBoard, {
    bits: info.roundedSignificand,
    offset: tc.leadingColumn,
    exponent: info.finalExponent,
  })
  attachBoards(
    log.moves,
    log.moves.map((_, index) => (index === last ? rounded : tc.normalizedBoard)),
  )
  if (info.carried) {
    const move = log.moves[last]
    move.chips = addChipList(chipsOf(tc, { exponent: chipExp(tc, info.finalExponent) }))
  }
  return draftOf('Round', addCopy.round, tc, log.moves)
}

export const buildSubnormalRoundStep = (tc: TailContext): StepDraft => {
  const count = countRoundOf(tc.encoding)
  const places = minimumExponent - tc.exponent
  const log = newLog(tc, 0, chipsOf(tc, { exponent: chipExp(tc, minimumExponent) }))
  addCountRoundMoves(log, count)
  const settled = shiftedBoard(tc, places, places)
  const roundedBits = toBinaryField(count.chosen, 24)
  const roundedBoard = withResultRow(settled, {
    bits: roundedBits,
    offset: tc.leadingColumn,
    exponent: minimumExponent,
  })
  const last = log.moves.length - 1
  attachBoards(
    log.moves,
    log.moves.map((_, index) => (index === last ? roundedBoard : settled)),
  )
  return draftOf('Round', addCopy.roundSubnormal, tc, log.moves)
}

export const buildTooBigStep = (tc: TailContext): StepDraft => {
  const info = roundInfoOf(tc.encoding)
  const exponent = tc.encoding.unbiasedExponent + (info.carried ? 1 : 0)
  const log = newLog(tc, 0, chipsOf(tc, { exponent: chipExp(tc, exponent) }))
  log.add(`The exponent is ${exponent}. The largest normal exponent is ${maximumExponent}.`, [
    row(`${exponent} > ${maximumExponent}`),
  ])
  log.add(`The largest normal number is about ${largestNormalText}. The ${tc.noun} is larger.`, [
    row(`${tc.noun} > ${largestNormalText}`),
  ])
  return draftFrom(
    'Too big',
    specialCopy.tooBig,
    (t) => fillFor(tc)(t.replace('{value}', `The ${tc.noun}`)),
    log.moves,
  )
}

export const buildChooseStep = (tc: TailContext): StepDraft => {
  const log = newLog(tc, 0, chipsOf(tc))
  addChooseByModeMoves(log, {
    mode: tc.mode,
    negative: tc.negative,
    toInfinity: decodeBits(tc.result.bits).kind === 'inf',
  })
  return draftFrom('By mode', specialCopy.chooseByMode, fillFor(tc), log.moves)
}

const subnormalVariant = (tc: TailContext): SubnormalFractionVariant => {
  const count = countRoundOf(tc.encoding)
  if (count.carried) return 'subnormalCarry'
  if (count.chosen === 0n) return 'subnormalZero'
  return 'subnormal'
}

const exponentVariants = {
  subnormal: 'subnormal',
  subnormalCarry: 'subnormalCarry',
  subnormalZero: 'subnormalZero',
} as const

export const buildStoreExponentStep = (tc: TailContext, kind: TailKind): StepDraft => {
  const pattern = patternOf(tc)
  const row_ = fieldRowFor(pattern.exponentField, Number.parseInt(pattern.fractionBits, 2))
  if (kind === 'overflow' && row_ === 'infinity') {
    return buildZeroLikeExponentStep(pattern, 'infinity')
  }
  if (kind === 'subnormal') {
    const variant = subnormalVariant(tc)
    const intros = {
      subnormal: 'A subnormal number has exponent field 0. Find the subnormal row in the table.',
      subnormalCarry: 'The carry makes the exponent field 1. Find the normal row in the table.',
      subnormalZero: 'The result is zero, so the exponent field is 0. Find the zero row.',
    }
    const exponent = buildFieldExponentStep(
      pattern,
      specialCopy.exponentField[exponentVariants[variant]],
      intros[variant],
    )
    return exponent
  }
  const final = finalOf(tc)
  const log = newLog(tc, signBlocks, chipsOf(tc, { exponent: chipExp(tc, final.exponent) }))
  const sign = pattern.sign
  log.add(
    `The ${tc.noun} is ${sign === 1 ? 'negative' : 'positive'}, so the sign bit is ${sign}. Place it.`,
    [row(`sign bit = ${sign}`), row(`${final.exponent} + 127 = ${final.biased}`)],
  )
  addExponentTests(log, final.biased, (litSum) => chipsOf(tc, { exponent: litSum }))
  return draftFrom(tc.names.exponent, addCopy.exponent, fillFor(tc), log.moves)
}

export const buildStoreFractionStep = (tc: TailContext, kind: TailKind): StepDraft => {
  const pattern = patternOf(tc)
  const row_ = fieldRowFor(pattern.exponentField, Number.parseInt(pattern.fractionBits, 2))
  if (kind === 'overflow' && row_ === 'infinity') {
    return buildZeroLikeFractionStep(pattern, 'infinity')
  }
  const final = finalOf(tc)
  const base = signBlocks + exponentBlocks
  const chips = chipsOf(tc, { exponent: String(final.biased) })
  const log = newLog(tc, base, chips)
  if (kind === 'subnormal') {
    const variant = addSubnormalFractionMoves(log, countRoundOf(tc.encoding), pattern.fractionBits)
    const last = log.moves.at(-1)
    if (last) last.placed = base + fractionFieldWidth
    return draftFrom(tc.names.fraction, specialCopy.fractionField[variant], fillFor(tc), log.moves)
  }
  const copied = pattern.fractionBits.replace(/0+$/, '')
  addFractionMoves(log, {
    bits: pattern.fractionBits,
    base,
    intro: {
      caption: `The ${tc.noun} starts with 1. We hide it, because it is always there.`,
      rows: [
        row(`significand = ${copied === '' ? '1' : `1.${copied}`}`),
        row(`hide the 1 → ${copied === '' ? '(no digits)' : copied}`),
      ],
    },
    chipsFor: () => chips,
  })
  return draftFrom(tc.names.fraction, addCopy.fraction, fillFor(tc), log.moves)
}

export const buildResultStepFor = (tc: TailContext, assemble: boolean): StepDraft => {
  const final = finalOf(tc)
  const chips = chipsOf(tc, { exponent: String(final.biased) })
  const log = newLog(tc, assemble ? signBlocks + exponentBlocks : 32, chips)
  const { hex, spacedBinary, shortestDecimal, exactDecimal } = tc.result
  if (assemble) {
    log.add('Place all the bits next to each other.', [row(spacedBinary)], { placed: 32, chips })
  }
  addResultMoves(log, {
    bits: tc.result.bits.toString(2).padStart(32, '0'),
    hex,
    chips,
    placed: 32,
  })
  const forms = [
    row(`binary = ${spacedBinary}`),
    row(`hex = ${hex}`),
    row(`decimal = ${shortestDecimal}`, { result: true }),
  ]
  if (exactDecimal !== shortestDecimal) forms.push(row(`exactly ${exactDecimal}`, { muted: true }))
  log.add('The result in three forms: binary, hex and decimal.', forms, {
    chips: { ...chips, hex },
    placed: 32,
  })
  return draftFrom('Result', addCopy.result, fillFor(tc), log.moves)
}

export const buildTailSteps = (tc: TailContext): StepDraft[] => {
  const kind = tailKindOf(tc.encoding)
  const inexact = tc.encoding.remainderClass !== 'exact'
  const steps: StepDraft[] = []
  if (kind === 'subnormal') {
    steps.push(buildSubnormalShiftStep(tc))
    if (inexact) steps.push(buildSubnormalRoundStep(tc))
  } else {
    if (inexact) steps.push(buildNormalRoundStep(tc))
    if (kind === 'overflow') steps.push(buildTooBigStep(tc), buildChooseStep(tc))
  }
  steps.push(
    buildStoreExponentStep(tc, kind),
    buildStoreFractionStep(tc, kind),
    buildResultStepFor(tc, false),
  )
  return steps
}
