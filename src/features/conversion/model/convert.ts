// Assembles the full decimal to binary32 conversion lesson from its context.
import type { RoundingMode } from '../../../entities/ieee754'
import {
  applyExponentLabels,
  type Lesson,
  type Move,
  type Step,
  type StepDraft,
} from '../../../shared/lib/lesson'
import { classifyConvertInput, type ConvertContext } from './convert-context'
import {
  buildExponentStep,
  buildFractionStep,
  buildNormalizeStep,
  buildResultStep,
  buildRoundStep,
  buildSignStep,
  buildToBinaryStep,
} from './convert-steps'

export type ConvertLesson = Lesson & {
  input: string
  mode: RoundingMode
  bits: string
  hex: string
}

export type ConvertPreparation =
  | { kind: 'lesson'; lesson: ConvertLesson }
  | { kind: 'special'; reason: string }
  | { kind: 'invalid'; error: string }

const draftsOf = (context: ConvertContext): StepDraft[] => {
  const isExact = context.conversion.encoding.remainderClass === 'exact'
  return [
    buildSignStep(context),
    buildToBinaryStep(context),
    buildNormalizeStep(context),
    ...(isExact ? [] : [buildRoundStep(context)]),
    buildExponentStep(context),
    buildFractionStep(context),
    buildResultStep(context),
  ]
}

const exponentChipIndex = 1

const showTrueExponent = (steps: Step[], context: ConvertContext): void => {
  const setChip = (move: Move, value: string): void => {
    move.chips = move.chips.map((chip, index) => (index === exponentChipIndex ? value : chip))
  }
  const named = (name: string) => steps.find((step) => step.name === name)
  const normalize = named('Normalize')
  const round = named('Round')
  const exponent = String(context.plan.exponent)
  const stored = named('Store exp')
  if (normalize) setChip(normalize.moves[normalize.moves.length - 1], exponent)
  for (const [index, move] of (round?.moves ?? []).entries()) {
    const isLast = index === (round?.moves.length ?? 0) - 1
    setChip(move, context.carried && isLast ? String(context.finalExponent) : exponent)
  }
  if (stored) setChip(stored.moves[0], String(context.finalExponent))
}

const lessonOf = (context: ConvertContext): ConvertLesson => {
  const steps = draftsOf(context).map((draft, index) => ({ ...draft, tag: `STEP ${index + 1}` }))
  showTrueExponent(steps, context)
  const lesson: ConvertLesson = {
    steps,
    input: context.input,
    mode: context.mode,
    bits: context.bits,
    hex: context.conversion.hex,
  }
  applyExponentLabels(lesson, 'after-bias', exponentChipIndex)
  return lesson
}

export const prepareConvertLesson = (input: string, mode: RoundingMode): ConvertPreparation => {
  const classification = classifyConvertInput(input, mode)
  if (classification.kind === 'normal')
    return { kind: 'lesson', lesson: lessonOf(classification.context) }
  return classification
}

export const buildConvertLesson = (
  input: string,
  mode: RoundingMode = 'nearest',
): ConvertLesson => {
  const preparation = prepareConvertLesson(input, mode)
  if (preparation.kind === 'lesson') return preparation.lesson
  const reason = preparation.kind === 'special' ? preparation.reason : preparation.error
  throw new Error(`No convert lesson for "${input}": ${reason}`)
}
