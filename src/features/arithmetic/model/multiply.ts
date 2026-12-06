// Assembles the full multiplication lesson from its context.
import type { RoundingMode } from '../../../entities/ieee754'
import { applyExponentLabels, type Lesson, type StepDraft } from '../../../shared/lib/lesson'
import { addChipDefinitions } from './add'
import { buildOperandsStepFor } from './add-steps'
import { buildTailSteps, type TailContext } from './arithmetic-tail'
import { multiplyOperandsBoard, normalizeProductBoard } from './multiply-board'
import { classifyMultiply, type MultiplyContext } from './multiply-context'
import {
  buildExponentsStep,
  buildMultiplyNormalizeStep,
  buildMultiplySignStep,
  buildMultiplyStep,
} from './multiply-steps'

export type MultiplyLesson = Lesson & {
  a: string
  b: string
  mode: RoundingMode
  bits: string
  hex: string
  exact: boolean
}

export type MultiplyPreparation =
  | { kind: 'lesson'; lesson: MultiplyLesson }
  | { kind: 'own'; reason: string }
  | { kind: 'invalid'; error: string }

const bias = 127

export const multiplyTailOf = (context: MultiplyContext): TailContext => ({
  mode: context.mode,
  noun: 'product',
  result: context.result,
  encoding: context.encoding,
  negative: context.trace.negative,
  exponent: context.trace.exponent,
  leadingColumn: context.trace.leadingColumn,
  columns: 48,
  significant: context.trace.product.toString(2),
  normalizedBoard: normalizeProductBoard(context, context.trace.places),
  names: { exponent: 'Store exp', fraction: 'Store frac' },
  chipExponent: (exponent) => String(exponent + bias),
})

const draftsOf = (context: MultiplyContext): StepDraft[] => [
  buildOperandsStepFor(context, (showB) => multiplyOperandsBoard(context, showB)),
  buildMultiplySignStep(context),
  buildExponentsStep(context),
  buildMultiplyStep(context),
  buildMultiplyNormalizeStep(context),
  ...buildTailSteps(multiplyTailOf(context)),
]

export const prepareMultiplyLesson = (
  a: string,
  b: string,
  mode: RoundingMode,
): MultiplyPreparation => {
  const classification = classifyMultiply(a, b, mode)
  if (classification.kind !== 'multiply') return classification
  const { context } = classification
  const lesson: MultiplyLesson = {
    steps: draftsOf(context).map((draft, index) => ({ ...draft, tag: `STEP ${index + 1}` })),
    chips: addChipDefinitions,
    a: context.a,
    b: context.b,
    mode: context.mode,
    bits: context.bits,
    hex: context.result.hex,
    exact: context.exact,
  }
  applyExponentLabels(lesson, 'from-exponents', 2)
  return { kind: 'lesson', lesson }
}

export const buildMultiplyLesson = (
  a: string,
  b: string,
  mode: RoundingMode = 'nearest',
): MultiplyLesson => {
  const preparation = prepareMultiplyLesson(a, b, mode)
  if (preparation.kind === 'lesson') return preparation.lesson
  const reason = preparation.kind === 'own' ? preparation.reason : preparation.error
  throw new Error(`No multiply lesson for "${a}" × "${b}": ${reason}`)
}
