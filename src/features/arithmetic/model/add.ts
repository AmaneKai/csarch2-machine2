// Assembles the full addition lesson from its context: ordered steps, chips (running values) and result.
import type { RoundingMode } from '../../../entities/ieee754'
import { buildSpecialResultStep, type PatternContext } from '../../../entities/lesson'
import {
  applyExponentLabels,
  type ChipDefinition,
  type Lesson,
  row,
  type StepDraft,
} from '../../../shared/lib/lesson'
import type { AdditionMethod } from '../../../shared/lib/validation'
import { addBoard, normalizeBoard, operandsBoard } from './add-board'
import { type AddBase, type AddContext, classifyAdd, type ZeroContext } from './add-context'
import { addCopy } from './add-copy'
import {
  addChipList,
  addChips,
  buildAddStep,
  buildAlignStep,
  buildNormalizeStep,
  buildOperandsStep,
  buildOperandsStepFor,
  buildRoundOperandStep,
  draftOfAdd,
  newLog,
} from './add-steps'
import { buildTailSteps, type TailContext } from './arithmetic-tail'

export const addChipDefinitions: ChipDefinition[] = [
  { label: 'A (hex)', tone: 'sign' },
  { label: 'B (hex)', tone: 'exp' },
  { label: 'true exp', tone: 'frac' },
  { label: 'Result (hex)', tone: 'hex' },
]

export type AddLesson = Lesson & {
  a: string
  b: string
  mode: RoundingMode
  bits: string
  hex: string
  exact: boolean
}

export type AddPreparation =
  | { kind: 'lesson'; lesson: AddLesson }
  | { kind: 'own'; reason: string }
  | { kind: 'invalid'; error: string }

export const tailOf = (context: AddContext): TailContext => ({
  mode: context.mode,
  noun: 'sum',
  result: context.result,
  encoding: context.encoding,
  negative: context.add.resultNegative,
  exponent: context.normalize.exponent,
  leadingColumn: context.normalize.leadingColumn,
  columns: context.add.columns,
  significant: context.add.sum.toString(2),
  normalizedBoard: normalizeBoard(context, context.normalize.places),
  names: { exponent: 'Store exp', fraction: 'Store frac' },
})

const roundOperandSteps = (context: AddBase): StepDraft[] =>
  context.rounding && context.align.shift > 0
    ? [buildRoundOperandStep(context, context.rounding)]
    : []

const draftsOf = (context: AddContext): StepDraft[] => [
  buildOperandsStep(context),
  buildAlignStep(context),
  ...roundOperandSteps(context),
  buildAddStep(context),
  buildNormalizeStep(context),
  ...buildTailSteps(tailOf(context)),
]

const buildZeroStep = (context: ZeroContext): StepDraft => {
  const log = newLog(context, 0, addChips(context, {}))
  const columns = context.add.columns
  const zeros = '0'.repeat(columns)
  const negative = context.result.bits >= 2 ** 31
  const sign = negative ? '−' : '+'
  log.add('The two sizes are equal. The difference is all zeros.', [row(zeros, { result: true })])
  log.add(
    `The mode is ${context.mode}. The result is ${sign}0, so the sign bit is ${negative ? 1 : 0}.`,
    [
      row(`mode: ${context.mode}, sign bit = ${negative ? 1 : 0}`),
      row(context.result.hex, { result: true }),
    ],
    { placed: 1 },
  )
  const boards = [addBoard(context, columns), addBoard(context, columns)]
  log.moves.forEach((move, index) => {
    move.board = boards[index]
  })
  return draftOfAdd('Zero', addCopy.zero, context, log.moves)
}

const zeroPatternOf = (context: ZeroContext): PatternContext => {
  const negative = context.result.bits >= 2 ** 31
  return {
    input: context.result.hex,
    absoluteText: context.result.hex,
    mode: context.mode,
    sign: negative ? 1 : 0,
    negative,
    exponentField: 0,
    fractionBits: '0'.repeat(23),
    bits: context.result.bits.toString(2).padStart(32, '0'),
    hex: context.result.hex,
    spaced: context.result.spacedBinary,
    layout: {
      base: addChips(context, {}),
      toList: addChipList,
      names: { exponent: 'Store exp', fraction: 'Store frac', result: 'Result' },
    },
  }
}

const labelled = (lesson: AddLesson): AddLesson => {
  applyExponentLabels(lesson, 'after-bias', 2)
  return lesson
}

const lessonOf = (context: AddContext): AddLesson =>
  labelled({
    steps: draftsOf(context).map((draft, index) => ({ ...draft, tag: `STEP ${index + 1}` })),
    chips: addChipDefinitions,
    a: context.a,
    b: context.b,
    mode: context.mode,
    bits: context.bits,
    hex: context.result.hex,
    exact: context.exact,
  })

// Validates the operands and returns either a lesson, an invalid-input error or a special case.
export const prepareAddLesson = (
  a: string,
  b: string,
  mode: RoundingMode,
  extended = false,
  method: AdditionMethod = 'no-grs',
): AddPreparation => {
  const classification = classifyAdd(a, b, mode, extended, method)
  if (classification.kind === 'add')
    return { kind: 'lesson', lesson: lessonOf(classification.context) }
  if (classification.kind === 'zero') {
    return { kind: 'lesson', lesson: zeroLessonOf(classification.context) }
  }
  return classification
}

const zeroLessonOf = (context: ZeroContext): AddLesson => {
  const drafts = [
    buildOperandsStepFor(context, (showB) => operandsBoard(context, showB)),
    buildAlignStep(context),
    ...roundOperandSteps(context),
    buildAddStep(context),
    buildZeroStep(context),
    buildSpecialResultStep(zeroPatternOf(context), true),
  ]
  return labelled({
    steps: drafts.map((draft, index) => ({ ...draft, tag: `STEP ${index + 1}` })),
    chips: addChipDefinitions,
    a: context.a,
    b: context.b,
    mode: context.mode,
    bits: context.result.bits.toString(2).padStart(32, '0'),
    hex: context.result.hex,
    exact: !context.rounding?.inexact,
  })
}

export const buildAddLesson = (
  a: string,
  b: string,
  mode: RoundingMode = 'nearest',
  method: AdditionMethod = 'no-grs',
): AddLesson => {
  const preparation = prepareAddLesson(a, b, mode, true, method)
  if (preparation.kind === 'lesson') return preparation.lesson
  const reason = preparation.kind === 'own' ? preparation.reason : preparation.error
  throw new Error(`No add lesson for "${a}" + "${b}": ${reason}`)
}
