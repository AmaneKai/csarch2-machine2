export type RoundingMode = 'chop' | 'up' | 'down' | 'nearest'

export const roundingModes: readonly RoundingMode[] = ['chop', 'up', 'down', 'nearest']

export type StepValue = string | number | boolean

export interface Step {
  id: string
  title: string
  explanation: string
  lines: string[]
  values: Record<string, StepValue>
}

export interface ExactRational {
  negative: boolean
  numerator: bigint
  denominator: bigint
}

export type ParsedDecimal =
  | { kind: 'finite'; value: ExactRational }
  | { kind: 'infinity'; negative: boolean }
  | { kind: 'nan' }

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
  flags: RoundingFlags
  steps: Step[]
}
