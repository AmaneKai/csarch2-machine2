// Classifies inputs that need special handling (zero, subnormal, underflow, overflow, Infinity, NaN) and prepares their lesson data.
import {
  assertRoundingMode,
  type ConversionResult,
  convertDecimal,
  type ExactRational,
  parseDecimal,
  type QuotientRounding,
  type RoundingMode,
  roundQuotient,
  scaleByPower,
  toBinaryField,
} from '../../../entities/ieee754'
import type {
  InputClassification,
  InputKind,
  PatternContext,
  PatternLayout,
  SpecialContext,
  SpecialKind,
  SubnormalScale,
} from '../../../entities/lesson'
import type { Result } from '../../../shared/lib/result'

export type {
  InputClassification,
  InputKind,
  PatternContext,
  PatternLayout,
  SpecialContext,
  SpecialKind,
  SubnormalScale,
}

const minimumNormalExponent = -126
const subnormalQuantumExponent = -149
const fractionWidth = 23

const crossCheck = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(`Internal error: ${message}`)
}

export const classifyInput = (input: string, mode: RoundingMode): InputClassification => {
  assertRoundingMode(mode)
  const atMode = convertDecimal(input, mode)
  if (!atMode.ok) return { kind: 'invalid', error: atMode.error }
  const atNearest = convertDecimal(input, 'nearest')
  if (!atNearest.ok) return { kind: 'invalid', error: atNearest.error }
  const chosen = atMode.value.encoding
  const nearest = atNearest.value.encoding
  if (chosen.flags.overflow || nearest.flags.overflow) return { kind: 'overflow' }
  if (chosen.kind === 'nan') return { kind: 'nan' }
  if (chosen.kind === 'inf') return { kind: 'infinity' }
  if (nearest.kind === 'zero') return { kind: nearest.flags.underflow ? 'underflowToZero' : 'zero' }
  if (nearest.unbiasedExponent < minimumNormalExponent) return { kind: 'subnormal' }
  return { kind: 'normal' }
}

const decimalDigits = (remainder: bigint, divisor: bigint, places: number): string =>
  ((remainder * 10n ** BigInt(places)) / divisor).toString().padStart(places, '0')

const countTextOf = (rounding: QuotientRounding): string => {
  if (rounding.remainder === 0n) return `${rounding.floor}`
  const places = 4
  const exactTail = (rounding.remainder * 10n ** BigInt(places)) % rounding.divisor === 0n
  return `${rounding.floor}.${decimalDigits(rounding.remainder, rounding.divisor, places)}${exactTail ? '' : '…'}`
}

const scaleOf = (
  value: ExactRational,
  conversion: ConversionResult,
  mode: RoundingMode,
): SubnormalScale => {
  const scaled = scaleByPower(value.numerator, value.denominator, 2, -subnormalQuantumExponent)
  const rounding = roundQuotient(scaled.numerator, scaled.denominator, value.negative, mode)
  const encoding = conversion.encoding
  crossCheck(
    toBinaryField(rounding.floor, 24) === encoding.keptBits,
    'the count differs from the core',
  )
  const carried = rounding.chosen === 1n << BigInt(fractionWidth)
  const expectedField = carried ? 1 : 0
  const expectedFraction = carried ? 0 : Number(rounding.chosen)
  crossCheck(encoding.exponentField === expectedField, 'the exponent field differs from the core')
  crossCheck(encoding.fraction === expectedFraction, 'the fraction field differs from the core')
  return {
    rounding,
    countText: countTextOf(rounding),
    exact: rounding.remainderClass === 'exact',
    carried,
    chosen: rounding.chosen,
  }
}

const absoluteTextOf = (input: string): string => input.trim().replace(/^[+-]/, '')

const parseValue = (input: string): Result<ExactRational | null> => {
  const parsed = parseDecimal(input)
  if (!parsed.ok) return parsed
  return { ok: true, value: parsed.value.kind === 'finite' ? parsed.value.value : null }
}

export const buildSpecialContext = (input: string, mode: RoundingMode): SpecialContext => {
  const classification = classifyInput(input, mode)
  if (classification.kind === 'invalid' || classification.kind === 'normal') {
    throw new Error(`"${input}" has no special-case lesson.`)
  }
  const converted = convertDecimal(input, mode)
  const value = parseValue(input)
  if (!converted.ok || !value.ok) throw new Error('Internal error: the input stopped parsing.')
  const conversion = converted.value
  const encoding = conversion.encoding
  const context: SpecialContext = {
    kind: classification.kind,
    input: input.trim(),
    absoluteText: absoluteTextOf(input),
    mode,
    conversion,
    sign: encoding.sign,
    negative: encoding.sign === 1,
    exponentField: encoding.exponentField,
    fractionBits: toBinaryField(encoding.fraction, fractionWidth),
    bits: encoding.bits.toString(2).padStart(32, '0'),
    hex: conversion.hex,
    spaced: conversion.spacedBinary,
    scale: null,
  }
  if (classification.kind === 'subnormal' && value.value !== null) {
    return { ...context, scale: scaleOf(value.value, conversion, mode) }
  }
  return context
}
