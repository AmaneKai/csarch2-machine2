// Types for the special-value lessons.
import type { ConversionResult, QuotientRounding, RoundingMode } from '../ieee754'

export type SpecialKind = 'zero' | 'subnormal' | 'underflowToZero' | 'overflow' | 'infinity' | 'nan'
export type InputKind = 'normal' | SpecialKind
export type InputClassification = { kind: 'invalid'; error: string } | { kind: InputKind }

export type SubnormalScale = {
  rounding: QuotientRounding
  countText: string
  exact: boolean
  carried: boolean
  chosen: bigint
}

export type PatternLayout = {
  base: { sign: string; exponent: string; fraction: string; hex: string }
  toList: (chips: { sign: string; exponent: string; fraction: string; hex: string }) => string[]
  names: { exponent: string; fraction: string; result: string }
}

export type PatternContext = Pick<
  SpecialContext,
  | 'input'
  | 'absoluteText'
  | 'mode'
  | 'sign'
  | 'negative'
  | 'exponentField'
  | 'fractionBits'
  | 'bits'
  | 'hex'
  | 'spaced'
> & { layout?: PatternLayout }

export type SpecialContext = {
  kind: SpecialKind
  input: string
  absoluteText: string
  mode: RoundingMode
  conversion: ConversionResult
  sign: 0 | 1
  negative: boolean
  exponentField: number
  fractionBits: string
  bits: string
  hex: string
  spaced: string
  scale: SubnormalScale | null
}
