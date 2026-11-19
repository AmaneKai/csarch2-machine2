import { z } from 'zod'
import type { Lesson } from '../../../shared/lib/lesson'
import { parseOptionalNumberText } from '../../../shared/lib/validation'
import type { Tick } from './numberline'
import { classifyRoundingInput, defaultDigits, type RoundingContext } from './rounding-context'
import {
  buildBinaryStep,
  buildCompareStep,
  buildDirectionStep,
  buildMiddleStep,
  buildNearMissStep,
  buildNearestStep,
  buildNeighborsStep,
  buildNothingStep,
  roundingChips,
  type StepDraft,
} from './rounding-steps'

export type RoundingFocus = 'methods' | 'ties'

export type RoundingLesson = Lesson & {
  input: string
  digits: number
  ticks: Tick[]
  valueNumber: number
  valueLabel: string
  midpoint: number
  exact: boolean
  hexes: Record<'chop' | 'up' | 'down' | 'nearest', string>
}

export type RoundingPreparation =
  | { kind: 'lesson'; lesson: RoundingLesson }
  | { kind: 'special'; reason: string }
  | { kind: 'invalid'; error: string }

const draftsOf = (context: RoundingContext, focus: RoundingFocus): StepDraft[] => {
  if (context.exact) {
    return focus === 'ties'
      ? [buildBinaryStep(context), buildNothingStep(context)]
      : [buildBinaryStep(context), buildNothingStep(context), buildCompareStep(context)]
  }
  if (focus === 'ties') {
    const base = [
      buildBinaryStep(context),
      buildNeighborsStep(context),
      buildMiddleStep(context),
      buildNearestStep(context),
    ]
    return context.relation === 'half' ? [...base, buildNearMissStep(context)] : base
  }
  return [
    buildBinaryStep(context),
    buildNeighborsStep(context),
    buildMiddleStep(context),
    buildDirectionStep(context, 'chop'),
    buildDirectionStep(context, 'up'),
    buildDirectionStep(context, 'down'),
    buildNearestStep(context),
    buildCompareStep(context),
  ]
}

const lessonOf = (context: RoundingContext, focus: RoundingFocus): RoundingLesson => ({
  steps: draftsOf(context, focus).map((draft, index) => ({ ...draft, tag: `STEP ${index + 1}` })),
  chips: roundingChips,
  input: context.input,
  digits: context.digits,
  ticks: context.ticks,
  valueNumber: context.valueNumber,
  valueLabel: `${context.negative ? '-' : ''}${context.absoluteText}`,
  midpoint: context.midpoint,
  exact: context.exact,
  hexes: {
    chop: context.results.chop.hex,
    up: context.results.up.hex,
    down: context.results.down.hex,
    nearest: context.results.nearest.hex,
  },
})

export const prepareRoundingLesson = (
  input: string,
  digits: number = defaultDigits,
  focus: RoundingFocus = 'methods',
): RoundingPreparation => {
  const classification = classifyRoundingInput(input, digits)
  if (classification.kind === 'rounding') {
    return { kind: 'lesson', lesson: lessonOf(classification.context, focus) }
  }
  return classification
}

export const buildRoundingLesson = (
  input: string,
  digits: number = defaultDigits,
): RoundingLesson => {
  const preparation = prepareRoundingLesson(input, digits)
  if (preparation.kind === 'lesson') return preparation.lesson
  const reason = preparation.kind === 'special' ? preparation.reason : preparation.error
  throw new Error(`No rounding lesson for "${input}": ${reason}`)
}

/** Parses URL query parameters for a rounding lesson using Zod with safe defaults. */
export const parseRoundingQuery = (
  parameters: URLSearchParams,
  defaults: { value?: string; digits?: string } = {},
): { value: string; digits: number } => {
  const fallbackValue = defaults.value ?? '2.345'
  const fallbackDigitsText = defaults.digits ?? '2'
  const value = z
    .string()
    .catch(fallbackValue)
    .parse(parameters.get('value') ?? undefined)
  const digitsRaw = z
    .string()
    .catch(fallbackDigitsText)
    .parse(parameters.get('digits') ?? undefined)
  const fallbackDigits = Number(fallbackDigitsText)
  return {
    value,
    digits: parseOptionalNumberText(digitsRaw, fallbackDigits),
  }
}

export type ResolvedRounding =
  | { ok: true; lesson: RoundingLesson; watchOut: string[] }
  | { ok: false; error: string }

/** Validates URL query parameters and builds a complete rounding lesson bundle. */
export const resolveRoundingLesson = (
  parameters: URLSearchParams,
  defaults: Record<string, string>,
  focus: RoundingFocus,
): ResolvedRounding => {
  const { value, digits } = parseRoundingQuery(parameters, defaults)
  const prepared = prepareRoundingLesson(value, digits, focus)
  if (prepared.kind !== 'lesson') {
    return {
      ok: false,
      error: prepared.kind === 'invalid' ? prepared.error : prepared.reason,
    }
  }
  const watchOut = prepared.lesson.exact ? [] : ['Compare all four rounding modes before choosing.']
  return { ok: true, lesson: prepared.lesson, watchOut }
}
