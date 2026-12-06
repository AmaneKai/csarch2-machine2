// Everything an addition lesson needs, computed once from the arithmetic engine.
// The lesson never recomputes the math itself; it only reads and displays these values.
import {
  type ArithmeticResult,
  arithmetic,
  assertRoundingMode,
  decodeBits,
  type EncodeResult,
  type OperandInput,
  type RoundingMode,
  roundToSingle,
  scaleByPower,
  toBinaryField,
} from '../../../entities/ieee754'
import { type RoundInfo, roundInfoOf } from '../../../entities/lesson'
import type { AdditionMethod } from '../../../shared/lib/validation'
import {
  type AddTrace,
  addTrace,
  type AlignTrace,
  alignTrace,
  type Magnitude,
  type NormalizeTrace,
  normalizeTrace,
  type OperandRounding,
  operandOf,
  roundShiftedOperand,
} from './arithmetic-values'
import { operandFormatOf } from './operand-format'

const minimumNormalExponent = -126

export type AddContext = {
  a: string
  b: string
  mode: RoundingMode
  result: ArithmeticResult
  operands: [Magnitude, Magnitude]
  align: AlignTrace
  method: AdditionMethod
  rounding: OperandRounding | null
  grid: AlignTrace
  add: AddTrace
  normalize: NormalizeTrace
  encoding: EncodeResult
  roundInfo: RoundInfo
  exact: boolean
  bits: string
  biased: number
  finalExponent: number
}

export type AddBase = Pick<
  AddContext,
  'a' | 'b' | 'mode' | 'method' | 'result' | 'operands' | 'align' | 'rounding' | 'grid' | 'add'
>

export type ZeroContext = AddBase

export type AddClassification =
  | { kind: 'invalid'; error: string }
  | { kind: 'own'; reason: string }
  | { kind: 'add'; context: AddContext }
  | { kind: 'zero'; context: ZeroContext }

export const operandInputOf = (text: string): OperandInput => ({
  format: operandFormatOf(text),
  text: text.trim(),
})

// Safety net: throws if the lesson's own working disagrees with the arithmetic engine.
const crossCheck = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(`Internal error: ${message}`)
}

const stepValues = (
  result: ArithmeticResult,
  id: string,
): Record<string, string | number | boolean> => {
  const step = result.steps.find((candidate) => candidate.id === id)
  if (!step) throw new Error(`Internal error: the core has no "${id}" step.`)
  return step.values
}

const verifyOperandRoundingAgainstCore = (
  result: ArithmeticResult,
  rounding: OperandRounding,
): void => {
  const roundValues = stepValues(result, 'round-operand')
  crossCheck(roundValues.roundedBits === rounding.roundedBits, 'the rounded operand differs')
  crossCheck(roundValues.remainderClass === rounding.remainderClass, 'the dropped part differs')
  crossCheck(roundValues.increment === rounding.incremented, 'the operand rounding differs')
}

const verifyAlignAgainstCore = (context: AddBase): void => {
  const { result, align, rounding, add } = context
  const alignValues = stepValues(result, 'align')
  crossCheck(alignValues.shiftAmount === align.shift, 'the shift differs from the core')
  crossCheck(alignValues.shiftedOperand === align.low.label, 'the shifted operand differs')
  crossCheck(
    alignValues.alignedA ===
      toBinaryField(align.high.label === 'A' ? align.highAligned : align.lowAligned, align.width),
    'aligned A differs from the core',
  )
  crossCheck(
    alignValues.alignedB ===
      toBinaryField(align.high.label === 'B' ? align.highAligned : align.lowAligned, align.width),
    'aligned B differs from the core',
  )
  if (rounding) verifyOperandRoundingAgainstCore(result, rounding)
  const addValues = stepValues(result, 'add')
  crossCheck(
    addValues.sumBits === toBinaryField(add.sum, add.columns),
    'the sum differs from the core',
  )
  crossCheck(addValues.resultSign === (add.resultNegative ? 1 : 0), 'the result sign differs')
}

// Compares every value the lesson shows with the engine's result before the lesson is built.
const verifyAgainstCore = (context: AddContext): void => {
  const { result, normalize } = context
  verifyAlignAgainstCore(context)
  const normalizeValues = stepValues(result, 'normalize')
  crossCheck(normalizeValues.normalizeShift === normalize.shift, 'the normalize shift differs')
  crossCheck(normalizeValues.unbiasedExponent === normalize.exponent, 'the exponent differs')
  crossCheck(context.encoding.bits === result.bits, 'the rounded result differs from the core')
}

const isFiniteOperand = (kind: string): boolean => kind === 'normal' || kind === 'subnormal'

const operandOwnReason = (result: ArithmeticResult, extended: boolean): string | null => {
  const [left, right] = result.operands
  if (!isFiniteOperand(left.kind) || !isFiniteOperand(right.kind)) return 'operand'
  if (!extended && (left.kind !== 'normal' || right.kind !== 'normal')) return 'operand'
  return null
}

const resultOwnReason = (result: ArithmeticResult, exponent: number): string | null => {
  if (result.kind !== 'normal' || result.flags.overflow || result.flags.underflow) return 'result'
  return exponent < minimumNormalExponent ? 'subnormal' : null
}

// Runs the engine on both operands and decides whether this is an invalid input,
// a special case (NaN, Infinity, zero) or a normal addition lesson.
export const classifyAdd = (
  a: string,
  b: string,
  mode: RoundingMode,
  extended = false,
  method: AdditionMethod = 'no-grs',
): AddClassification => {
  assertRoundingMode(mode)
  const computed = arithmetic(operandInputOf(a), operandInputOf(b), 'add', mode, method)
  if (!computed.ok) return { kind: 'invalid', error: computed.error }
  const result = computed.value
  const [left, right] = result.operands
  const operandReason = operandOwnReason(result, extended)
  if (operandReason) return { kind: 'own', reason: operandReason }
  const magnitudeA = operandOf('A', left.decoded)
  const magnitudeB = operandOf('B', right.decoded)
  const align = alignTrace(magnitudeA, magnitudeB)
  const { rounding, grid } =
    method === 'no-grs' ? roundShiftedOperand(align, mode) : { rounding: null, grid: align }
  const add = addTrace(grid)
  const base: AddBase = {
    a: a.trim(),
    b: b.trim(),
    mode,
    method,
    result,
    operands: [magnitudeA, magnitudeB],
    align,
    rounding,
    grid,
    add,
  }
  if (add.sum === 0n) {
    if (!extended) return { kind: 'own', reason: 'special' }
    verifyAlignAgainstCore(base)
    crossCheck(result.kind === 'zero', 'the core result is not zero')
    return { kind: 'zero', context: base }
  }
  const normalize = normalizeTrace(grid, add)
  const resultReason = extended ? null : resultOwnReason(result, normalize.exponent)
  if (resultReason) return { kind: 'own', reason: resultReason }
  const exact = scaleByPower(add.sum, 1n, 2, grid.gridExponent)
  const encoding = roundToSingle(
    add.resultNegative ? 1 : 0,
    exact.numerator,
    exact.denominator,
    mode,
  )
  const decoded = decodeBits(result.bits)
  const context: AddContext = {
    ...base,
    normalize,
    encoding,
    roundInfo: roundInfoOf(encoding),
    exact: encoding.remainderClass === 'exact' && !rounding?.inexact,
    bits: result.bits.toString(2).padStart(32, '0'),
    biased: decoded.exponentField,
    finalExponent: decoded.exponentField - 127,
  }
  verifyAgainstCore(context)
  return { kind: 'add', context }
}
