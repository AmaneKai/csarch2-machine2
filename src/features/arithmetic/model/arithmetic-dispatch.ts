// Chooses the right arithmetic lesson (special rule, add or multiply) and parses its URL query.
import { z } from 'zod'
import { formatShortestDecimal, type RoundingMode, roundingModes } from '../../../entities/ieee754'
import { modeLabels } from '../../../entities/lesson'
import type { Lesson } from '../../../shared/lib/lesson'
import {
  type AdditionMethod,
  additionMethodSchema,
  roundingModeSchema,
} from '../../../shared/lib/validation'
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

// Special cases (NaN, Infinity, zero) get the special-rule lesson; everything else gets add or multiply.
export const prepareArithLesson = (
  a: string,
  b: string,
  op: ArithOperation,
  mode: RoundingMode,
  method: AdditionMethod = 'no-grs',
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
    op === 'add' ? prepareAddLesson(a, b, mode, true, method) : prepareMultiplyLesson(a, b, mode)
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
): { a: string; b: string; mode: RoundingMode; method: AdditionMethod } => {
  const fallbackA = defaults.a ?? '12.375'
  const fallbackB = defaults.b ?? '0.1'
  const fallbackMode = roundingModeSchema.catch('nearest').parse(defaults.mode)
  const schema = z.object({
    a: z.string().catch(fallbackA),
    b: z.string().catch(fallbackB),
    mode: roundingModeSchema.catch(fallbackMode),
    method: additionMethodSchema.catch('no-grs'),
  })
  return schema.parse({
    a: parameters.get('a') ?? undefined,
    b: parameters.get('b') ?? undefined,
    mode: parameters.get('mode') ?? undefined,
    method: parameters.get('method') ?? undefined,
  })
}

const additionMethodNotes: Record<AdditionMethod, string> = {
  'no-grs': 'No guard bits: the shifted operand is rounded to 24 bits before adding.',
  exact: 'Exact method: every shifted bit is kept, and the sum is rounded once after adding.',
}

export const additionMethodOptions: readonly { value: AdditionMethod; label: string }[] = [
  { value: 'no-grs', label: 'Round before add (no guard bits)' },
  { value: 'exact', label: 'Exact (round after add)' },
]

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
  const { a, b, mode, method } = parseArithmeticQuery(parameters, defaults)
  const prepared = prepareArithLesson(a, b, operation, mode, method)
  if (prepared.kind !== 'lesson') {
    return { ok: false, error: prepared.error }
  }
  const watchOut = operation === 'add' ? [additionMethodNotes[method]] : []
  const { bits, hex } = prepared.lesson
  return {
    ok: true,
    lesson: prepared.lesson,
    bits,
    watchOut,
    copyResult: {
      spacedBinary: `${bits[0]} ${bits.slice(1, 9)} ${bits.slice(9)}`,
      hex,
      decimal: formatShortestDecimal(Number.parseInt(bits, 2)),
    },
  }
}

export const arithmeticModeOptions = roundingModes.map((mode) => ({
  value: mode,
  label: modeLabels[mode],
}))
