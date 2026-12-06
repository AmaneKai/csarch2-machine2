import { roundToSingle, toDyadic } from '../binary32'
import type { DecodedBinary32, RoundingMode, Step } from '../shared'
import { roundQuotient, scaleByPower, toBinaryField } from '../shared'
import type { AdditionMethod, ComputedOutcome } from './arithmetic-types'
import { buildRoundingStep } from './rounding-step'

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
  gridExponent: number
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

// Aligns the exponents: the operand with the smaller exponent is shifted right so both share one grid.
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
    gridExponent: low.exponent,
  }
}

// Same signs add the magnitudes. Different signs subtract the smaller magnitude from the larger,
// and the result takes the sign of the larger one.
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

/**
 * Column-by-column carry (addition) or borrow (subtraction) of the two aligned values.
 * Index 0 is the leftmost column, the same order as the sum bits. A '1' at index k means column k
 * passes a carry or borrow to column k - 1. A lesson can pop these above their columns.
 */
function columnCarries(high: bigint, low: bigint, width: number, subtracting: boolean): string {
  const columns = width + 1
  const carries: string[] = Array.from({ length: columns }, () => '0')
  let pending = 0n
  for (let position = 0; position < columns; position += 1) {
    const highBit = (high >> BigInt(position)) & 1n
    const lowBit = (low >> BigInt(position)) & 1n
    const total = subtracting ? highBit - lowBit - pending : highBit + lowBit + pending
    pending = subtracting ? (total < 0n ? 1n : 0n) : total >> 1n
    carries[columns - 1 - position] = pending === 1n ? '1' : '0'
  }
  return carries.join('')
}

function buildAlignStep(alignment: Alignment, method: AdditionMethod): Step {
  const { high, low, shift, width, highAligned, lowAligned } = alignment
  const lowBits = toBinaryField(lowAligned, width)
  const highBits = toBinaryField(highAligned, width)
  const alignedFor = (label: string) => (label === high.label ? highBits : lowBits)
  const shiftedOutBits = shift === 0 ? '' : lowBits.slice(significandWidth)
  return {
    id: 'align',
    title: 'Align the exponents',
    explanation:
      method === 'exact'
        ? 'Shift the operand with the smaller exponent right until the exponents match. Every shifted bit is kept, so the full-width sum is exact.'
        : 'Shift the operand with the smaller exponent right until the exponents match. All shifted bits are shown here, but this machine has no guard, round or sticky bits: the next step rounds them away.',
    lines: [
      `operand ${high.label} has the larger exponent; operand ${low.label} is shifted right by ${shift}`,
      `A = ${alignedFor('A')}`,
      `B = ${alignedFor('B')}`,
      shift === 0
        ? 'nothing is shifted out'
        : `shifted-out bits (${method === 'exact' ? 'kept' : 'rounded away next'}) = ${shiftedOutBits}`,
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
      method,
      aSignificandBits: toBinaryField(
        high.label === 'A' ? high.significand : low.significand,
        significandWidth,
      ),
      bSignificandBits: toBinaryField(
        high.label === 'B' ? high.significand : low.significand,
        significandWidth,
      ),
      aUnbiasedExponent: (high.label === 'A' ? high : low).exponent + significandWidth - 1,
      bUnbiasedExponent: (high.label === 'B' ? high : low).exponent + significandWidth - 1,
      commonExponent: high.exponent + significandWidth - 1,
    },
  }
}

function buildAddStep(alignment: Alignment, combination: Combination): Step {
  const { width, high, low, highAligned, lowAligned } = alignment
  const sumBits = toBinaryField(combination.sum, width + 1)
  // When subtracting, the larger magnitude is always the minuend, even if it is the shifted operand.
  const lowIsLarger = combination.subtracting && lowAligned > highAligned
  const minuend = lowIsLarger ? lowAligned : highAligned
  const subtrahend = lowIsLarger ? highAligned : lowAligned
  const minuendLabel = lowIsLarger ? low.label : high.label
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
      carries: columnCarries(minuend, subtrahend, width, combination.subtracting),
      minuendLabel: minuendLabel,
    },
  }
}

function buildCancellationOutcome(
  alignment: Alignment,
  mode: RoundingMode,
  operandRoundingInexact: boolean,
): ComputedOutcome {
  const bits = mode === 'down' ? 0x80000000 : 0
  const step: Step = {
    id: 'special-cancellation',
    title: 'Special case: exact cancellation',
    explanation: operandRoundingInexact
      ? 'After the shifted operand was rounded, the two significands are equal with opposite signs, so the sum is zero. The result is +0, except when rounding down, where it is -0.'
      : 'The two operands have the same magnitude and opposite signs, so the exact sum is zero. The result is +0, except when rounding down, where it is -0.',
    lines: [`x + (-x) = ${mode === 'down' ? '-0' : '+0'} (mode ${mode})`],
    values: { specialCase: 'special-cancellation', resultBits: bits, shiftAmount: alignment.shift },
  }
  return {
    bits,
    flags: { invalid: false, overflow: false, underflow: false, inexact: operandRoundingInexact },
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
      `exact result = ${exactIntegerBits} x 2^${alignment.gridExponent}`,
      normalizeShift === 0
        ? 'already normalized'
        : `shift ${Math.abs(normalizeShift)} place(s) ${direction}`,
      `unbiased exponent = ${exponent}`,
    ],
    values: {
      exactSign: combination.negative ? 1 : 0,
      exactIntegerBits,
      exactWeightExponent: alignment.gridExponent,
      normalizeShift,
      unbiasedExponent: exponent,
      shiftDirection: normalizeShift === 0 ? 'none' : direction,
      exponentBefore: alignment.high.exponent + significandWidth - 1,
      exponentAfter: exponent,
    },
  }
}

interface RoundedOperand {
  alignment: Alignment
  step: Step
  inexact: boolean
}

// 'no-grs' method: only 24 bits are kept, so the bits shifted off the smaller operand are rounded away
// with the mode before adding.
function roundShiftedOperand(alignment: Alignment, mode: RoundingMode): RoundedOperand {
  const { high, low, shift, width, lowAligned } = alignment
  const rounding = roundQuotient(low.significand, 1n << BigInt(shift), low.negative, mode)
  const lowBits = toBinaryField(lowAligned, width)
  const shiftedOutBits = shift === 0 ? '' : lowBits.slice(significandWidth)
  const roundedBits = toBinaryField(rounding.chosen, significandWidth)
  const inexact = rounding.remainderClass !== 'exact'
  const step: Step = {
    id: 'round-operand',
    title: `Round the shifted operand (${mode})`,
    explanation:
      'This machine keeps only 24 bits and has no guard, round or sticky bits. The bits that fell off the shifted operand are rounded away with the rounding mode, and the sum is built from the rounded value.',
    lines: [
      shift === 0
        ? `operand ${low.label} was not shifted: nothing to round`
        : `operand ${low.label} keeps ${lowBits.slice(0, significandWidth)} and drops ${shiftedOutBits}`,
      `dropped part compared with half: ${rounding.remainderClass}, tie = ${rounding.tie}`,
      `rounded operand ${low.label} = ${roundedBits}${rounding.incremented ? ' (rounded up in magnitude)' : ''}`,
    ],
    values: {
      mode,
      shiftedOperand: low.label,
      shiftAmount: shift,
      windowBits: lowBits.slice(0, significandWidth),
      shiftedOutBits,
      roundedBits,
      remainderClass: rounding.remainderClass,
      tie: rounding.tie,
      increment: rounding.incremented,
      lostPrecision: inexact,
    },
  }
  return {
    alignment: {
      ...alignment,
      width: significandWidth,
      highAligned: high.significand,
      lowAligned: rounding.chosen,
      gridExponent: high.exponent,
    },
    step,
    inexact,
  }
}

// Adds two finite values: align, (optionally round the shifted operand), add or subtract, normalize, round once.
// The 'exact' method keeps every shifted bit; 'no-grs' rounds the shifted operand first.
export function addFinite(
  left: DecodedBinary32,
  right: DecodedBinary32,
  mode: RoundingMode,
  method: AdditionMethod,
): ComputedOutcome {
  const exactAlignment = align(readMagnitude('A', left), readMagnitude('B', right))
  const alignStep = buildAlignStep(exactAlignment, method)
  const rounded = method === 'no-grs' ? roundShiftedOperand(exactAlignment, mode) : null
  const alignment = rounded?.alignment ?? exactAlignment
  const operandRoundingInexact = rounded?.inexact ?? false
  const leadingSteps = rounded ? [alignStep, rounded.step] : [alignStep]

  const combination = combine(alignment)
  const addStep = buildAddStep(alignment, combination)

  if (combination.sum === 0n) {
    const cancellation = buildCancellationOutcome(alignment, mode, operandRoundingInexact)
    return { ...cancellation, steps: [...leadingSteps, addStep, ...cancellation.steps] }
  }

  const sign = combination.negative ? 1 : 0
  const exponent = alignment.gridExponent + combination.sum.toString(2).length - 1
  const exact = scaleByPower(combination.sum, 1n, 2, alignment.gridExponent)
  const encoded = roundToSingle(sign, exact.numerator, exact.denominator, mode)
  return {
    bits: encoded.bits,
    flags: {
      invalid: false,
      ...encoded.flags,
      inexact: encoded.flags.inexact || operandRoundingInexact,
    },
    steps: [
      ...leadingSteps,
      addStep,
      buildNormalizeStep(alignment, combination, exponent),
      buildRoundingStep(sign, exact.numerator, exact.denominator, mode, encoded),
    ],
  }
}
