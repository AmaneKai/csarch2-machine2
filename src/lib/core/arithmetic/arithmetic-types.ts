import type { Binary32Class, DecodedBinary32, RoundingFlags, RoundingMode, Step } from '../shared'

export type OperandFormat = 'decimal' | 'hex'
export type ArithmeticOperation = 'add' | 'mul'
export type OperandLabel = 'A' | 'B'
export type AdditionMethod = 'no-grs' | 'exact'

export interface OperandInput {
  format: OperandFormat
  text: string
}

export interface ArithmeticFlags {
  invalid: boolean
  overflow: boolean
  underflow: boolean
  inexact: boolean
}

export interface ConvertedOperand {
  label: OperandLabel
  format: OperandFormat
  text: string
  bits: number
  hex: string
  spacedBinary: string
  exactDecimal: string
  kind: Binary32Class
  conversionExact: boolean | null
  conversionFlags: RoundingFlags | null
  decoded: DecodedBinary32
}

export interface ArithmeticResult {
  bits: number
  spacedBinary: string
  groupedBinary: string
  nibbleBinary: string
  hex: string
  exactDecimal: string
  shortestDecimal: string
  kind: Binary32Class
  flags: ArithmeticFlags
  operation: ArithmeticOperation
  mode: RoundingMode
  method: AdditionMethod
  operands: [ConvertedOperand, ConvertedOperand]
  steps: Step[]
}

export interface ComputedOutcome {
  bits: number
  flags: ArithmeticFlags
  steps: Step[]
}

export interface SpecialOutcome {
  id: string
  bits: number
  flags: ArithmeticFlags
  step: Step
}

export const noArithmeticFlags: ArithmeticFlags = {
  invalid: false,
  overflow: false,
  underflow: false,
  inexact: false,
}
