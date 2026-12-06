// Everything a decimal conversion lesson needs, computed once from the ieee754 engine and cross-checked against it.
import {
  assertRoundingMode,
  type ConversionResult,
  convertDecimal,
  type ExactRational,
  expandFractionPart,
  expandIntegerPart,
  exponentBias,
  fractionBitCount,
  parseDecimal,
  type RoundingMode,
  toBinaryField,
} from '../../../entities/ieee754'
import { roundedSignificandOf } from '../../../entities/lesson'
import {
  bitsFromHalving,
  type DoublingResult,
  doublingRows,
  type HalvingRow,
  halvingRows,
  type NormalizationPlan,
  planNormalization,
  significantBits,
  significantDigitLimit,
} from '../../../shared/lib/lesson'

export type ConvertContext = {
  input: string
  mode: RoundingMode
  value: ExactRational
  conversion: ConversionResult
  negative: boolean
  whole: bigint
  fractionNumerator: bigint
  halving: HalvingRow[]
  wholeBits: string
  doubling: DoublingResult
  plan: NormalizationPlan
  keptBits: string
  roundedSignificand: string
  carried: boolean
  fractionBits: string
  biased: number
  finalExponent: number
  bits: string
}

export type ConvertClassification =
  | { kind: 'normal'; context: ConvertContext }
  | { kind: 'special'; reason: string }
  | { kind: 'invalid'; error: string }

const crossCheck = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(`Internal error: ${message}`)
}

const verifyAgainstCore = (context: ConvertContext): void => {
  const { conversion, plan, whole, fractionNumerator, value } = context
  const encoding = conversion.encoding
  crossCheck(expandIntegerPart(whole).bits === context.wholeBits, 'whole bits differ from the core')
  if (context.doubling.digits !== '') {
    const coreFraction = expandFractionPart(
      fractionNumerator,
      value.denominator,
      context.doubling.digits.length,
    )
    crossCheck(coreFraction.bits === context.doubling.digits, 'fraction bits differ from the core')
  }
  crossCheck(plan.exponent === encoding.unbiasedExponent, 'exponent differs from the core')
  const mine = significantBits(plan)
    .slice(0, significantDigitLimit)
    .padEnd(significantDigitLimit, '0')
  crossCheck(mine === encoding.keptBits, 'kept digits differ from the core')
  const expectedFraction = toBinaryField(encoding.fraction, fractionBitCount)
  crossCheck(context.roundedSignificand.slice(1) === expectedFraction, 'rounded fraction differs')
}

// Decides whether the input is invalid or a normal conversion.
export const classifyConvertInput = (input: string, mode: RoundingMode): ConvertClassification => {
  assertRoundingMode(mode)
  const parsed = parseDecimal(input)
  if (!parsed.ok) return { kind: 'invalid', error: parsed.error }
  if (parsed.value.kind !== 'finite') return { kind: 'special', reason: 'infinity or NaN' }
  const converted = convertDecimal(input, mode)
  if (!converted.ok) return { kind: 'invalid', error: converted.error }
  const conversion = converted.value
  const { kind, flags } = conversion.encoding
  if (flags.overflow) return { kind: 'special', reason: 'overflow' }
  if (kind !== 'normal') return { kind: 'special', reason: kind }

  const value = parsed.value.value
  const whole = value.numerator / value.denominator
  const fractionNumerator = value.numerator % value.denominator
  const halving = halvingRows(whole)
  const wholeBits = bitsFromHalving(halving)
  const doubling = doublingRows(
    fractionNumerator,
    value.denominator,
    whole > 0n ? wholeBits.length : 0,
  )
  const encoding = conversion.encoding
  const context: ConvertContext = {
    input: input.trim(),
    mode,
    value,
    conversion,
    negative: encoding.sign === 1,
    whole,
    fractionNumerator,
    halving,
    wholeBits,
    doubling,
    plan: planNormalization(wholeBits, doubling.digits),
    keptBits: encoding.keptBits,
    roundedSignificand: roundedSignificandOf(conversion.encoding),
    carried: encoding.incremented && encoding.keptBits === '1'.repeat(significantDigitLimit),
    fractionBits: toBinaryField(encoding.fraction, fractionBitCount),
    biased: encoding.exponentField,
    finalExponent: encoding.exponentField - exponentBias,
    bits: encoding.bits.toString(2).padStart(32, '0'),
  }
  verifyAgainstCore(context)
  return { kind: 'normal', context }
}
