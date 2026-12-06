// Everything a multiplication lesson needs, computed once from the arithmetic engine and cross-checked against it.
import {
  type ArithmeticResult,
  arithmetic,
  assertRoundingMode,
  decodeBits,
  type EncodeResult,
  type RoundingMode,
  roundToSingle,
  scaleByPower,
  toBinaryField,
} from '../../../entities/ieee754'
import { operandInputOf } from './add-context'
import {
  type Magnitude,
  type MultiplyTrace,
  multiplyTrace,
  operandOf,
  productWidth,
} from './arithmetic-values'

const exponentBias = 127

export type MultiplyContext = {
  a: string
  b: string
  mode: RoundingMode
  result: ArithmeticResult
  operands: [Magnitude, Magnitude]
  trace: MultiplyTrace
  encoding: EncodeResult
  storedSum: number
  biasedBefore: number
  bits: string
  biased: number
  finalExponent: number
  exact: boolean
}

export type MultiplyClassification =
  | { kind: 'invalid'; error: string }
  | { kind: 'own'; reason: string }
  | { kind: 'multiply'; context: MultiplyContext }

const crossCheck = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(`Internal error: ${message}`)
}

const stepValues = (result: ArithmeticResult, id: string) => {
  const step = result.steps.find((candidate) => candidate.id === id)
  if (!step) throw new Error(`Internal error: the core has no "${id}" step.`)
  return step.values
}

const verifyAgainstCore = (context: MultiplyContext): void => {
  const { result, trace } = context
  crossCheck(stepValues(result, 'sign').resultSign === (trace.negative ? 1 : 0), 'the sign differs')
  const exponentValues = stepValues(result, 'exponent-add')
  crossCheck(exponentValues.biasedExponent === context.biasedBefore, 'the exponent sum differs')
  const multiplyValues = stepValues(result, 'multiply-significands')
  crossCheck(
    multiplyValues.productBits === toBinaryField(trace.product, productWidth),
    'the product differs from the core',
  )
  crossCheck(multiplyValues.partialProductCount === trace.addedRows.length, 'the row count differs')
  const normalizeValues = stepValues(result, 'normalize')
  crossCheck(normalizeValues.normalizeShift === trace.shift, 'the normalize shift differs')
  crossCheck(normalizeValues.unbiasedExponent === trace.exponent, 'the exponent differs')
  crossCheck(context.encoding.bits === result.bits, 'the rounded result differs from the core')
}

export const classifyMultiply = (
  a: string,
  b: string,
  mode: RoundingMode,
): MultiplyClassification => {
  assertRoundingMode(mode)
  const computed = arithmetic(operandInputOf(a), operandInputOf(b), 'mul', mode, 'exact')
  if (!computed.ok) return { kind: 'invalid', error: computed.error }
  const result = computed.value
  const [left, right] = result.operands
  const finite = (kind: string) => kind === 'normal' || kind === 'subnormal'
  if (!finite(left.kind) || !finite(right.kind)) return { kind: 'own', reason: 'operand' }
  const magnitudeA = operandOf('A', left.decoded)
  const magnitudeB = operandOf('B', right.decoded)
  const trace = multiplyTrace(magnitudeA, magnitudeB)
  const exact = scaleByPower(trace.product, 1n, 2, trace.weightExponent)
  const encoding = roundToSingle(trace.negative ? 1 : 0, exact.numerator, exact.denominator, mode)
  const decoded = decodeBits(result.bits)
  const context: MultiplyContext = {
    a: a.trim(),
    b: b.trim(),
    mode,
    result,
    operands: [magnitudeA, magnitudeB],
    trace,
    encoding,
    storedSum: magnitudeA.exponent + exponentBias + magnitudeB.exponent + exponentBias,
    biasedBefore: magnitudeA.exponent + magnitudeB.exponent + exponentBias,
    bits: result.bits.toString(2).padStart(32, '0'),
    biased: decoded.exponentField,
    finalExponent: decoded.exponentField - exponentBias,
    exact: encoding.remainderClass === 'exact',
  }
  verifyAgainstCore(context)
  return { kind: 'multiply', context }
}
