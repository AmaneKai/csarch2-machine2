// Picks the conversion lesson page (decimal, special or subnormal) for an input and parses its URL query.
import { type RoundingMode, roundingModes } from '../../../entities/ieee754'
import { modeLabels } from '../../../entities/lesson'
import type { Lesson } from '../../../shared/lib/lesson'
import { buildConvertLesson } from './convert'
import { parseConvertQuery } from './convert-examples'
import { buildSpecialLesson } from './special'
import { classifyInput, type InputKind } from './special-context'

export type ConvertPageLesson = Lesson & {
  input: string
  mode: RoundingMode
  bits: string
  hex: string
  kind: InputKind
}

export type ConvertPagePreparation =
  | { kind: 'lesson'; lesson: ConvertPageLesson }
  | { kind: 'invalid'; error: string }

export const prepareConvertPageLesson = (
  input: string,
  mode: RoundingMode,
): ConvertPagePreparation => {
  const classification = classifyInput(input, mode)
  if (classification.kind === 'invalid') return classification
  if (classification.kind === 'normal') {
    return { kind: 'lesson', lesson: { ...buildConvertLesson(input, mode), kind: 'normal' } }
  }
  return { kind: 'lesson', lesson: buildSpecialLesson(input, mode) }
}

const specialPageKinds = new Set<string>(['zero', 'infinity', 'nan'])
const subnormalPageKinds = new Set<string>(['subnormal', 'underflowToZero', 'overflow'])

/** Maps a convert input and mode to the matching lesson slug (`decimal`, `special`, or `subnormal`). */
export const convertLessonSlugFor = (value: string, mode: RoundingMode): string => {
  const classification = classifyInput(value, mode)
  if (specialPageKinds.has(classification.kind)) return 'special'
  if (subnormalPageKinds.has(classification.kind)) return 'subnormal'
  return 'decimal'
}

export type ResolvedConversion =
  | {
      ok: true
      lesson: ConvertPageLesson
      bits: string
      targetSlug: string
      watchOut: string[]
      copyResult: { spacedBinary: string; hex: string; decimal: string }
    }
  | { ok: false; error: string }

/** Validates URL query parameters and builds a complete conversion lesson bundle. */
export const resolveConvertLesson = (
  parameters: URLSearchParams,
  defaults: Record<string, string>,
): ResolvedConversion => {
  const { value, mode } = parseConvertQuery(parameters, defaults)
  const prepared = prepareConvertPageLesson(value, mode)
  if (prepared.kind !== 'lesson') {
    return { ok: false, error: prepared.error }
  }
  const targetSlug = convertLessonSlugFor(value, mode)
  const watchOut =
    targetSlug === 'subnormal' ? ['This value is in the subnormal or overflow range.'] : []
  const { bits, hex } = prepared.lesson
  return {
    ok: true,
    lesson: prepared.lesson,
    bits,
    targetSlug,
    watchOut,
    copyResult: {
      spacedBinary: `${bits[0]} ${bits.slice(1, 9)} ${bits.slice(9)}`,
      hex,
      decimal: value,
    },
  }
}

export const conversionModeOptions = roundingModes.map((mode) => ({
  value: mode,
  label: modeLabels[mode],
}))
