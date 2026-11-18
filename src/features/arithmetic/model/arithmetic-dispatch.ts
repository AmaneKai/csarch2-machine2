import { z } from 'zod'
import { type RoundingMode, roundingModes } from '../../../entities/ieee754'
import { modeLabels } from '../../../entities/lesson'
import type { Lesson } from '../../../shared/lib/lesson'
import { roundingModeSchema } from '../../../shared/lib/validation'
import { prepareAddLesson } from './add'
import { prepareMultiplyLesson } from './multiply'
import type { ArithOperation } from './operand-rules'
import { buildSpecialRuleLesson, classifySpecialRule } from './special-rule'

export type ArithVariant = 'special-rule' | 'add' | 'multiply'

export type ArithPageLesson = Lesson & {
  a: string
  b: string
  mode: RoundingMode
  bits: string
  hex: string
  variant: ArithVariant
}

export type ArithPreparation =
  | { kind: 'lesson'; lesson: ArithPageLesson }
  | { kind: 'invalid'; error: string }

export const prepareArithLesson = (
  a: string,
  b: string,
  op: ArithOperation,
  mode: RoundingMode,
): ArithPreparation => {
  const special = classifySpecialRule(a, b, op, mode)
  if (special.kind === 'invalid') return special
  if (special.kind === 'special') {
    return {
      kind: 'lesson',
      lesson: { ...buildSpecialRuleLesson(a, b, op, mode), variant: 'special-rule' },
    }
  }
  const prepared =
    op === 'add' ? prepareAddLesson(a, b, mode, true) : prepareMultiplyLesson(a, b, mode)
  if (prepared.kind === 'lesson') {
    return {
      kind: 'lesson',
      lesson: { ...prepared.lesson, variant: op === 'add' ? 'add' : 'multiply' },
    }
  }
  const error =
    prepared.kind === 'invalid' ? prepared.error : `No lesson for "${a}" and "${b}" yet.`
  return { kind: 'invalid', error }
}

/** Parses URL query parameters for an arithmetic lesson using Zod with safe defaults. */
export const parseArithmeticQuery = (
  parameters: URLSearchParams,
  defaults: { a?: string; b?: string; mode?: string } = {},
): { a: string; b: string; mode: RoundingMode } => {
  const fallbackA = defaults.a ?? '12.375'
  const fallbackB = defaults.b ?? '0.1'
  const fallbackMode = roundingModeSchema.catch('nearest').parse(defaults.mode)
  const schema = z.object({
    a: z.string().catch(fallbackA),
    b: z.string().catch(fallbackB),
    mode: roundingModeSchema.catch(fallbackMode),
  })
  return schema.parse({
    a: parameters.get('a') ?? undefined,
    b: parameters.get('b') ?? undefined,
    mode: parameters.get('mode') ?? undefined,
  })
}

export type ResolvedArithmetic =
  | {
      ok: true
      lesson: ArithPageLesson
      bits: string
      watchOut: string[]
      copyResult: { spacedBinary: string; hex: string; decimal: string }
    }
  | { ok: false; error: string }

/** Validates URL query parameters and builds a complete arithmetic lesson bundle. */
export const resolveArithmeticLesson = (
  parameters: URLSearchParams,
  defaults: Record<string, string>,
  operation: ArithOperation,
): ResolvedArithmetic => {
  const { a, b, mode } = parseArithmeticQuery(parameters, defaults)
  const prepared = prepareArithLesson(a, b, operation, mode)
  if (prepared.kind !== 'lesson') {
    return { ok: false, error: prepared.error }
  }
  const watchOut =
    operation === 'add'
      ? ['No guard bits: the shifted operand is rounded to 24 bits before adding.']
      : []
  const { bits, hex } = prepared.lesson
  return {
    ok: true,
    lesson: prepared.lesson,
    bits,
    watchOut,
    copyResult: {
      spacedBinary: `${bits[0]} ${bits.slice(1, 9)} ${bits.slice(9)}`,
      hex,
      decimal: hex,
    },
  }
}

export const arithmeticModeOptions = roundingModes.map((mode) => ({
  value: mode,
  label: modeLabels[mode],
}))
