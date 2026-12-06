import { type RoundingMode, roundingModes } from '../../../shared/lib/validation'

export { type RoundingMode, roundingModes }

export type StepValue = string | number | boolean

export interface Step {
  id: string
  title: string
  explanation: string
  lines: string[]
  values: Record<string, StepValue>
  table?: StepTable
}

export interface StepTable {
  columns: string[]
  rows: string[][]
}

// An exact value: sign plus numerator/denominator, so no precision is lost before rounding.
export interface ExactRational {
  negative: boolean
  numerator: bigint
  denominator: bigint
}

export type ParsedDecimal =
  | { kind: 'finite'; value: ExactRational }
  | { kind: 'infinity'; negative: boolean }
  | { kind: 'nan' }

// Where the dropped part sits relative to half of the last kept bit. Decides every rounding mode.
export type RemainderClass = 'exact' | 'below-half' | 'half' | 'above-half'

export type Binary32Class = 'normal' | 'subnormal' | 'zero' | 'inf' | 'nan'

export interface DecodedBinary32 {
  bits: number
  sign: 0 | 1
  exponentField: number
  fraction: number
  kind: Binary32Class
  significand: bigint
  unbiasedExponent: number
}

// IEEE 754 exception flags raised while rounding.
export interface RoundingFlags {
  overflow: boolean
  underflow: boolean
  inexact: boolean
}

export interface EncodeResult {
  bits: number
  sign: 0 | 1
  exponentField: number
  fraction: number
  kind: Binary32Class
  mode: RoundingMode
  keptBits: string
  droppedBits: string
  droppedBitsTruncated: boolean
  remainderClass: RemainderClass
  tie: boolean
  incremented: boolean
  unbiasedExponent: number
  quantumExponent: number
  flags: RoundingFlags
  steps: Step[]
}

export interface ConversionResult {
  bits: number
  spacedBinary: string
  groupedBinary: string
  nibbleBinary: string
  hex: string
  kind: Binary32Class
  exactDecimal: string
  shortestDecimal: string
  flags: RoundingFlags
  encoding: EncodeResult
  steps: Step[]
}
