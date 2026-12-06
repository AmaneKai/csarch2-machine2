// Assembles the full rounding lesson and parses its URL query.
import { z } from 'zod'
import type { DigitCountMode, NumberFormat, RoundingMode } from '../../../entities/ieee754'
import type { Lesson } from '../../../shared/lib/lesson'
import {
  digitCountModeSchema,
  numberFormatSchema,
  parseOptionalNumberText,
} from '../../../shared/lib/validation'
import type { Tick } from './numberline'
import {
  classifyRoundingInput,
  defaultDigits,
  type RoundingContext,
  type RoundingOptions,
  resultTexts,
} from './rounding-context'
import {
  buildCompareStep,
  buildDigitsStep,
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
  format: NumberFormat
  countMode: DigitCountMode
  digits: number
  ticks: Tick[]
  valueNumber: number
  valueLabel: string
  midpoint: number
  exact: boolean
  results: Record<RoundingMode, string>
}

export type RoundingPreparation =
  | { kind: 'lesson'; lesson: RoundingLesson }
  | { kind: 'invalid'; error: string }

const draftsOf = (context: RoundingContext, focus: RoundingFocus): StepDraft[] => {
  if (context.exact) {
    return focus === 'ties'
      ? [buildDigitsStep(context), buildNothingStep(context)]
      : [buildDigitsStep(context), buildNothingStep(context), buildCompareStep(context)]
  }
  if (focus === 'ties') {
    const base = [
      buildDigitsStep(context),
      buildNeighborsStep(context),
      buildMiddleStep(context),
      buildNearestStep(context),
    ]
    return context.relation === 'half' ? [...base, buildNearMissStep(context)] : base
  }
  return [
    buildDigitsStep(context),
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
  format: context.format,
  countMode: context.countMode,
  digits: context.digits,
  ticks: context.ticks,
  valueNumber: context.valueCoordinate,
  valueLabel: context.demo.parsedInput,
  midpoint: context.midpoint,
  exact: context.exact,
  results: resultTexts(context),
})

export const prepareRoundingLesson = (
  input: string,
  digits: number = defaultDigits,
  focus: RoundingFocus = 'methods',
  options: RoundingOptions = {},
): RoundingPreparation => {
  const classification = classifyRoundingInput(input, digits, options)
  if (classification.kind === 'rounding') {
    return { kind: 'lesson', lesson: lessonOf(classification.context, focus) }
  }
  return classification
}

export const buildRoundingLesson = (
  input: string,
  digits: number = defaultDigits,
  options: RoundingOptions = {},
): RoundingLesson => {
  const preparation = prepareRoundingLesson(input, digits, 'methods', options)
  if (preparation.kind === 'lesson') return preparation.lesson
  throw new Error(`No rounding lesson for "${input}": ${preparation.error}`)
}

export type RoundingQuery = {
  value: string
  digits: number
  format: NumberFormat
  countMode: DigitCountMode
}

/** Parses URL query parameters for a rounding lesson using Zod with safe defaults. */
export const parseRoundingQuery = (
  parameters: URLSearchParams,
  defaults: { value?: string; digits?: string; format?: string; count?: string } = {},
): RoundingQuery => {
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
  const format = numberFormatSchema
    .catch(numberFormatSchema.catch('decimal').parse(defaults.format))
    .parse(parameters.get('format') ?? undefined)
  const countMode = digitCountModeSchema
    .catch(digitCountModeSchema.catch('frac').parse(defaults.count))
    .parse(parameters.get('count') ?? undefined)
  const fallbackDigits = Number(fallbackDigitsText)
  return {
    value,
    digits: parseOptionalNumberText(digitsRaw, fallbackDigits),
    format,
    countMode,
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
  const { value, digits, format, countMode } = parseRoundingQuery(parameters, defaults)
  const prepared = prepareRoundingLesson(value, digits, focus, { format, countMode })
  if (prepared.kind !== 'lesson') return { ok: false, error: prepared.error }
  const watchOut = prepared.lesson.exact ? [] : ['Compare all four rounding modes before choosing.']
  return { ok: true, lesson: prepared.lesson, watchOut }
}
