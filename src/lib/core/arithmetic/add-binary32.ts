import type { ComputedOutcome } from './arithmetic-types'
import { toDyadic } from '../binary32'
import { roundToSingle } from '../binary32'
import { scaleByPower, toBinaryField } from '../shared'
import { buildRoundingStep } from './rounding-step'
import type { DecodedBinary32, RoundingMode, Step } from '../shared'

interface Magnitude {
  label: 'A' | 'B'
  negative: boolean
  significand: bigint
  exponent: number
}

interface Alignment {
  high: Magnitude
  low: Magnitude
  shift: number
  width: number
  highAligned: bigint
  lowAligned: bigint
}

interface Combination {
  sum: bigint
  negative: boolean
  subtracting: boolean
}

const significandWidth = 24

function readMagnitude(label: 'A' | 'B', decoded: DecodedBinary32): Magnitude {
  const { significand, exponent } = toDyadic(decoded)
  return { label, negative: decoded.sign === 1, significand, exponent }
}

function align(left: Magnitude, right: Magnitude): Alignment {
  const [high, low] = left.exponent >= right.exponent ? [left, right] : [right, left]
  const shift = high.exponent - low.exponent
  return {
    high,
    low,
    shift,
    width: significandWidth + shift,
    highAligned: high.significand << BigInt(shift),
    lowAligned: low.significand,
  }
}

function combine(alignment: Alignment): Combination {
  const { high, low, highAligned, lowAligned } = alignment
  if (high.negative === low.negative) {
    return { sum: highAligned + lowAligned, negative: high.negative, subtracting: false }
  }
  if (highAligned >= lowAligned) {
    return { sum: highAligned - lowAligned, negative: high.negative, subtracting: true }
  }
  return { sum: lowAligned - highAligned, negative: low.negative, subtracting: true }
}

function buildAlignStep(alignment: Alignment): Step {
  const { high, low, shift, width, highAligned, lowAligned } = alignment
  const lowBits = toBinaryField(lowAligned, width)
  const highBits = toBinaryField(highAligned, width)
  const alignedFor = (label: string) => (label === high.label ? highBits : lowBits)
  const shiftedOutBits = shift === 0 ? '' : lowBits.slice(significandWidth)
  return {
    id: 'align',
    title: 'Align the exponents',
    explanation:
      'Shift the operand with the smaller exponent right until the exponents match. Every shifted bit is kept, so the full-width sum is exact: there are no guard, round or sticky bits.',
    lines: [
      `operand ${high.label} has the larger exponent; operand ${low.label} is shifted right by ${shift}`,
      `A = ${alignedFor('A')}`,
      `B = ${alignedFor('B')}`,
      shift === 0 ? 'nothing is shifted out' : `shifted-out bits (kept) = ${shiftedOutBits}`,
    ],
    values: {
      shiftedOperand: low.label,
      shiftAmount: shift,
      alignedA: alignedFor('A'),
      alignedB: alignedFor('B'),
      windowBits: lowBits.slice(0, significandWidth),
      shiftedOutBits,
      alignedWidth: width,
      gridExponent: low.exponent,
    },
  }
}

function buildAddStep(alignment: Alignment, combination: Combination): Step {
  const { width, high, low, highAligned, lowAligned } = alignment
  const sumBits = toBinaryField(combination.sum, width + 1)
  const operation = combination.subtracting ? 'subtract' : 'add'
  const signNote = combination.subtracting
    ? 'different signs: the smaller magnitude is subtracted from the larger, and the result takes the sign of the larger magnitude'
    : 'same signs: add the magnitudes and keep the sign'
  return {
    id: 'add',
    title: combination.subtracting ? 'Subtract the significands' : 'Add the significands',
    explanation: signNote,
    lines: [
      `${high.label} = ${toBinaryField(highAligned, width + 1)}`,
      `${low.label} = ${toBinaryField(lowAligned, width + 1)}`,
      `${operation}: ${sumBits}`,
      `result sign = ${combination.negative ? 1 : 0}`,
    ],
    values: {
      operation,
      resultSign: combination.negative ? 1 : 0,
      sumBits,
      carryOut: combination.sum >= 1n << BigInt(width),
    },
  }
}

function buildCancellationOutcome(alignment: Alignment, mode: RoundingMode): ComputedOutcome {
  const bits = mode === 'down' ? 0x80000000 : 0
  const step: Step = {
    id: 'special-cancellation',
    title: 'Special case: exact cancellation',
    explanation:
      'The two operands have the same magnitude and opposite signs, so the exact sum is zero. The result is +0, except when rounding down, where it is -0.',
    lines: [`x + (-x) = ${mode === 'down' ? '-0' : '+0'} (mode ${mode})`],
    values: { specialCase: 'special-cancellation', resultBits: bits, shiftAmount: alignment.shift },
  }
  return {
    bits,
    flags: { invalid: false, overflow: false, underflow: false, inexact: false },
    steps: [step],
  }
}

function buildNormalizeStep(
  alignment: Alignment,
  combination: Combination,
  exponent: number,
): Step {
  const exactIntegerBits = combination.sum.toString(2)
  const normalizeShift = alignment.width - exactIntegerBits.length
  const direction = normalizeShift > 0 ? 'left' : 'right'
  return {
    id: 'normalize',
    title: 'Normalize',
    explanation:
      'Move the binary point so exactly one 1 is left of it. A carry out of the top bit shifts right by 1. Cancellation can shift left by several places.',
    lines: [
      `exact result = ${exactIntegerBits} x 2^${alignment.low.exponent}`,
      normalizeShift === 0
        ? 'already normalized'
        : `shift ${Math.abs(normalizeShift)} place(s) ${direction}`,
      `unbiased exponent = ${exponent}`,
    ],
    values: {
      exactSign: combination.negative ? 1 : 0,
      exactIntegerBits,
      exactWeightExponent: alignment.low.exponent,
      normalizeShift,
      unbiasedExponent: exponent,
    },
  }
}

export function addFinite(
  left: DecodedBinary32,
  right: DecodedBinary32,
  mode: RoundingMode,
): ComputedOutcome {
  const alignment = align(readMagnitude('A', left), readMagnitude('B', right))
  const alignStep = buildAlignStep(alignment)
  const combination = combine(alignment)
  const addStep = buildAddStep(alignment, combination)

  if (combination.sum === 0n) {
    const cancellation = buildCancellationOutcome(alignment, mode)
    return { ...cancellation, steps: [alignStep, addStep, ...cancellation.steps] }
  }

  const sign = combination.negative ? 1 : 0
  const exponent = alignment.low.exponent + combination.sum.toString(2).length - 1
  const exact = scaleByPower(combination.sum, 1n, 2, alignment.low.exponent)
  const encoded = roundToSingle(sign, exact.numerator, exact.denominator, mode)
  return {
    bits: encoded.bits,
    flags: { invalid: false, ...encoded.flags },
    steps: [
      alignStep,
      addStep,
      buildNormalizeStep(alignment, combination, exponent),
      buildRoundingStep(sign, exact.numerator, exact.denominator, mode, encoded),
    ],
  }
}
