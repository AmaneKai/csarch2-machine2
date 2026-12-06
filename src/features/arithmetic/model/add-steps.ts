// Builds each step of the addition lesson: operands, align, round operand, add, normalize.
// Each step is a list of moves that the UI plays back as an animation.
import { type ArithmeticResult, toBinaryField } from '../../../entities/ieee754'
import { comparisonText, decisionText, modeLabels } from '../../../entities/lesson'
import {
  type Board,
  createLog,
  draftFrom,
  gapRow,
  type Move,
  type NamedChips,
  row,
  type StepDraft,
  type WorkItem,
} from '../../../shared/lib/lesson'
import { superscript } from '../../../shared/lib/text'
import { addBoard, gridOperandsBoard, normalizeBoard, operandsBoard } from './add-board'
import type { AddBase, AddContext } from './add-context'
import { addCopy, fillAdd } from './add-copy'
import type { OperandRounding } from './arithmetic-values'
import { decodeRows, summaryRow } from './operand-rows'

const maximumAlignMoves = 6
const maximumNormalizeMoves = 6
const shownFractionDigits = 30

export const addChipList = (chips: NamedChips): string[] => [
  chips.sign,
  chips.fraction,
  chips.exponent,
  chips.hex,
]

export const addChips = (
  context: { result: ArithmeticResult },
  changes: { a?: boolean; b?: boolean; exponent?: string; hex?: string } = {},
): NamedChips => ({
  sign: changes.a === false ? '' : context.result.operands[0].hex,
  fraction: changes.b === false ? '' : context.result.operands[1].hex,
  exponent: changes.exponent ?? '',
  hex: changes.hex ?? '',
})

export const copyValuesFor = (context: AddBase & { finalExponent?: number; biased?: number }) => ({
  low: context.align.low.label,
  high: context.align.high.label,
  shift: context.align.shift,
  mode: context.mode,
  e: context.finalExponent ?? 0,
  biased: context.biased ?? 0,
  noun: 'sum' as const,
})

export const draftOfAdd = (
  name: string,
  copy: { title: string; paragraphs: readonly [string, string]; why: string },
  context: AddBase & { finalExponent?: number; biased?: number },
  moves: Move[],
): StepDraft =>
  draftFrom(name, copy, (template) => fillAdd(template, copyValuesFor(context)), moves)

type AddLog = ReturnType<typeof createLog>

export const newLog = (context: AddBase, placed = 0, chips = addChips(context)): AddLog =>
  createLog(placed, chips, addChipList)

const addBoards = (log: AddLog, boards: Board[]): void => {
  log.moves.forEach((move, index) => {
    move.board = boards[Math.min(index, boards.length - 1)]
  })
}

const subnormalNote = 'A stored exponent of 0 means no hidden 1. The true exponent is -126.'

export type OperandsSource = {
  result: ArithmeticResult
}

export const buildOperandsStepFor = (
  context: OperandsSource,
  boardFor: (showB: boolean) => Board | undefined,
): StepDraft => {
  const [a, b] = context.result.operands
  const log = createLog(0, addChips(context, {}), addChipList)
  const anySubnormal = a.kind === 'subnormal' || b.kind === 'subnormal'
  const fieldsFor = (operand: typeof a): WorkItem[] =>
    operand.kind === 'subnormal' ? [{ kind: 'fields', active: 'subnormal' }] : []
  log.add(`Read A. It is ${a.hex}.`, [...decodeRows(a), ...fieldsFor(a)], {
    chips: addChips(context, { b: false }),
  })
  log.add(`Read B. It is ${b.hex}.`, [
    ...decodeRows(b),
    ...(a.kind === 'subnormal' ? [] : fieldsFor(b)),
  ])
  log.add('Now we know the true size of both numbers.', [
    row(summaryRow(a)),
    row(summaryRow(b), { result: true }),
  ])
  addBoards(
    log,
    [boardFor(false), boardFor(true), boardFor(true)].filter(
      (board): board is Board => board !== undefined,
    ),
  )
  const paragraphs: [string, string] = [
    addCopy.operands.paragraphs[0],
    anySubnormal
      ? `${addCopy.operands.paragraphs[1]} ${subnormalNote}`
      : addCopy.operands.paragraphs[1],
  ]
  return draftFrom(
    'Operands',
    { ...addCopy.operands, paragraphs },
    (template) => template,
    log.moves,
  )
}

export const buildOperandsStep = (context: AddContext): StepDraft =>
  buildOperandsStepFor(context, (showB) => operandsBoard(context, showB))

const alignSteps = (shift: number): (number | 'jump')[] => {
  const singles = Array.from({ length: shift }, (_, index) => index + 1)
  if (1 + shift <= maximumAlignMoves) return singles
  return [1, 2, 3, 'jump', shift]
}

// Align step: shifts the smaller operand right, one place at a time, until the exponents match.
export const buildAlignStep = (context: AddBase): StepDraft => {
  const { high, low, shift } = context.align
  const exact = context.method === 'exact'
  const copy = exact ? addCopy.alignExact : addCopy.align
  const exponentChip = (value: number) => addChips(context, { exponent: String(value) })
  const log = newLog(context, 0, exponentChip(high.exponent))
  const boards: Board[] = []
  if (shift === 0) {
    log.add('The exponents are equal. No shift.', [
      row(
        `exponent A = ${context.operands[0].exponent}, exponent B = ${context.operands[1].exponent}`,
      ),
      row('shift = 0', { result: true }),
    ])
    boards.push(operandsBoard(context, true, 0))
    addBoards(log, boards)
    return draftOfAdd('Align', copy, context, log.moves)
  }
  log.add(`The exponents differ by ${shift}. Shift ${low.label} right ${shift} places.`, [
    row(`exponent ${high.label} = ${high.exponent}, exponent ${low.label} = ${low.exponent}`),
    row(`shift = ${high.exponent} − ${low.exponent} = ${shift}`),
  ])
  boards.push(operandsBoard(context, true, 0))
  for (const step of alignSteps(shift)) {
    if (step === 'jump') {
      const skipped = shift - 4
      log.add(`Slide ${low.label} ${skipped} more places at once.`, [gapRow(skipped, 'places')])
      boards.push(operandsBoard(context, true, shift - 1))
      continue
    }
    const isFinal = step === shift
    const caption = isFinal
      ? `Both exponents are ${high.exponent} now. ${shift} ${shift === 1 ? 'digit sticks' : 'digits stick'} out past 24.${exact ? ' All are kept.' : ''}`
      : `Shift ${low.label} right one place. Its exponent is now ${low.exponent + step}.`
    log.add(caption, [
      row(`${low.label}: × 2${superscript(low.exponent + step)}`, { result: isFinal }),
    ])
    boards.push(operandsBoard(context, true, step))
  }
  addBoards(log, boards)
  return draftOfAdd('Align', copy, context, log.moves)
}

const droppedText = (dropped: string): string =>
  dropped.length > shownFractionDigits ? `${dropped.slice(0, shownFractionDigits)}…` : dropped

export const buildRoundOperandStep = (context: AddBase, rounding: OperandRounding): StepDraft => {
  const { align } = context
  const { label } = rounding
  const log = newLog(context, 0, addChips(context, { exponent: String(align.high.exponent) }))
  const plural = rounding.shift === 1 ? 'digit falls' : 'digits fall'
  log.add(`Only 24 digits fit. ${rounding.shift} ${plural} off ${label}.`, [
    row(`kept 24 digits: ${rounding.kept}`),
    row(`dropped digits: ${droppedText(rounding.dropped)}`),
  ])
  const decision = decisionText(rounding)
  log.add(decision, [
    row(`mode: ${modeLabels[rounding.mode]}`),
    row(`the dropped part is ${comparisonText(rounding.remainderClass)}`),
  ])
  const lost = rounding.inexact
    ? [row('the dropped digits are gone for good', { muted: true })]
    : []
  log.add(`${label} now has 24 digits. The sum is built from this value.`, [
    row(`${label} = ${rounding.roundedBits}`, { result: true }),
    ...lost,
  ])
  addBoards(log, [
    operandsBoard(context, true, align.shift),
    operandsBoard(context, true, align.shift),
    gridOperandsBoard(context),
  ])
  return draftOfAdd(`Round ${label}`, addCopy.roundOperand, context, log.moves)
}

// Add step: adds or subtracts the aligned significands column by column, right to left, showing carries.
export const buildAddStep = (context: AddBase): StepDraft => {
  const { add, align } = context
  const log = newLog(context, 0, addChips(context, { exponent: String(align.high.exponent) }))
  const columns = add.columns
  const topBits = toBinaryField(add.top, columns)
  const bottomBits = toBinaryField(add.bottom, columns)
  const sumBits = toBinaryField(add.sum, columns)
  const decide = add.subtracting
    ? `The signs differ. Subtract the smaller size from the larger: ${add.topLabel} − ${add.bottomLabel}.`
    : 'The signs are the same. Add the two sizes.'
  const signRule = add.subtracting
    ? `the result takes the sign of ${add.topLabel}, the larger size`
    : 'the result keeps the sign'
  log.add(decide, [
    row(`${add.topLabel} = ${topBits}`),
    row(`${add.bottomLabel} = ${bottomBits}`),
    row(signRule, { muted: true }),
  ])
  const method = add.subtracting
    ? 'Work from the right. A borrow means taking 1 from the column on the left.'
    : 'Work from the right. Carry 1 to the column on the left when a column reaches 2.'
  log.add(method, [row(`${add.subtracting ? 'difference' : 'sum'} = ${sumBits}`)])
  log.add(`Read the result: ${sumBits}.`, [row(sumBits, { result: true })])
  addBoards(log, [addBoard(context, 0), addBoard(context, columns), addBoard(context, columns)])
  return draftOfAdd('Add', addCopy.add, context, log.moves)
}

const pointText = (bits: string, point: number): string => {
  const whole = bits.slice(0, point + 1).replace(/^0+/, '') || '0'
  const rest = bits.slice(point + 1)
  const fraction =
    rest.length > shownFractionDigits ? `${rest.slice(0, shownFractionDigits)}…` : rest
  return fraction === '' ? whole : `${whole}.${fraction}`
}

const normalizeSteps = (places: number): (number | 'jump')[] => {
  const singles = Array.from({ length: places }, (_, index) => index + 1)
  if (places <= maximumNormalizeMoves) return singles
  return [1, 2, 3, 'jump', places]
}

// Normalize step: shifts the sum until exactly one 1 is left of the binary point, adjusting the exponent.
export const buildNormalizeStep = (context: AddContext): StepDraft => {
  const { normalize, add, align } = context
  const log = newLog(context, 0, addChips(context, { exponent: String(align.high.exponent) }))
  const sumBits = toBinaryField(add.sum, add.columns)
  const boards: Board[] = []
  const sign = normalize.direction === 'right' ? -1 : 1
  const exponentAt = (done: number) => align.high.exponent - sign * done
  const chipsAt = (done: number) => addChips(context, { exponent: String(exponentAt(done)) })
  const rowAt = (done: number, isFinal: boolean) =>
    row(`${pointText(sumBits, 1 + sign * done)} × 2${superscript(exponentAt(done))}`, {
      result: isFinal,
    })
  if (normalize.places === 0) {
    log.add('Already normal. No shift.', [rowAt(0, true)], { chips: chipsAt(0) })
    boards.push(normalizeBoard(context, 0))
    addBoards(log, boards)
    return draftOfAdd('Normalize', addCopy.normalize, context, log.moves)
  }
  for (const step of normalizeSteps(normalize.places)) {
    if (step === 'jump') {
      const skipped = normalize.places - 4
      log.add(`Slide the point ${skipped} more places at once.`, [gapRow(skipped, 'places')], {
        chips: chipsAt(normalize.places - 1),
      })
      boards.push(normalizeBoard(context, normalize.places - 1))
      continue
    }
    const isFinal = step === normalize.places
    const caption =
      normalize.direction === 'right'
        ? 'A carry came out of the top column. Shift right 1. The exponent goes up by 1.'
        : step === 1
          ? 'Cancellation left a leading zero. Shift left one place. The exponent drops by 1.'
          : `Shift left one more place. The exponent is now ${exponentAt(step)}.`
    log.add(caption, [rowAt(step, isFinal)], { chips: chipsAt(step) })
    boards.push(normalizeBoard(context, step))
  }
  addBoards(log, boards)
  return draftOfAdd('Normalize', addCopy.normalize, context, log.moves)
}
