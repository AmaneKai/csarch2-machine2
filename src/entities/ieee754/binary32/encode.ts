import type { EncodeResult, RoundingFlags, RoundingMode, Step } from '../shared'
import {
  assertRoundingMode,
  describeLargeInteger,
  floorLogarithm,
  type QuotientRounding,
  roundQuotient,
  scaleByPower,
  toBinaryField,
} from '../shared'
import {
  assertSign,
  composeBits,
  decodeBits,
  exponentBias,
  fractionBitCount,
  hiddenBit,
  maximumExponentField,
} from './decode'

const subnormalQuantumExponent = 1 - exponentBias - fractionBitCount
const significandBitCount = fractionBitCount + 1
const largestFiniteExponentField = maximumExponentField - 1
const largestFraction = Number(hiddenBit) - 1
const quietNanFraction = 2 ** (fractionBitCount - 1)
const droppedBitLimit = 32

const noFlags: RoundingFlags = { overflow: false, underflow: false, inexact: false }

type CommonDetails = Pick<
  EncodeResult,
  | 'mode'
  | 'keptBits'
  | 'droppedBits'
  | 'droppedBitsTruncated'
  | 'remainderClass'
  | 'tie'
  | 'incremented'
  | 'unbiasedExponent'
  | 'quantumExponent'
>

interface DroppedBits {
  bits: string
  truncated: boolean
}

// Quiet NaN used for every NaN result: exponent all ones, top fraction bit set (0x7FC00000).
export function quietNaN(): number {
  return composeBits(0, maximumExponentField, quietNanFraction)
}

export function infinityWithSign(sign: 0 | 1): number {
  return composeBits(sign, maximumExponentField, 0)
}

// Core conversion: rounds an exact non-negative fraction to the nearest binary32 per the mode, in one rounding.
// 1. Find e with 2^e <= value < 2^(e+1) (the normalization exponent).
// 2. Choose the weight of the last kept bit: 2^(e-23) for normals, fixed 2^-149 for subnormals.
// 3. Divide by that weight and round the quotient with the mode.
// 4. Handle a carry out of 24 bits, underflow to zero, subnormals and overflow.
// 5. Pack sign, exponent field and fraction.
export function roundToSingle(
  sign: 0 | 1,
  numerator: bigint,
  denominator: bigint,
  mode: RoundingMode,
): EncodeResult {
  assertSign(sign)
  assertRoundingMode(mode)
  if (numerator < 0n || denominator <= 0n) {
    throw new Error('roundToSingle needs a non-negative numerator and a positive denominator')
  }
  if (numerator === 0n) return exactZero(sign, mode)

  const negative = sign === 1
  const exponent = floorLogarithm(numerator, denominator, 2)
  const quantumExponent = Math.max(exponent - fractionBitCount, subnormalQuantumExponent)
  const scaled = scaleByPower(numerator, denominator, 2, -quantumExponent)
  const rounding = roundQuotient(scaled.numerator, scaled.denominator, negative, mode)

  const dropped = binaryExpansion(rounding.remainder, rounding.divisor, droppedBitLimit)
  const keptBits = toBinaryField(rounding.floor, significandBitCount)
  const details: CommonDetails = {
    mode,
    keptBits,
    droppedBits: dropped.bits,
    droppedBitsTruncated: dropped.truncated,
    remainderClass: rounding.remainderClass,
    tie: rounding.tie,
    incremented: rounding.incremented,
    unbiasedExponent: exponent,
    quantumExponent,
  }
  const explanationSteps = [
    buildNormalizeStep(negative, numerator, denominator, exponent, quantumExponent),
    buildRoundStep(mode, quantumExponent, keptBits, dropped, rounding),
  ]
  const finalize = (bits: number, flags: RoundingFlags, outcome: string) =>
    finish(bits, details, flags, [...explanationSteps, buildPackStep(bits, outcome)])

  const inexact = rounding.remainderClass !== 'exact'
  // Rounding 1.111...1 up gives 10.000...0: shift back one place and raise the exponent.
  const carriedOut = rounding.chosen === 1n << BigInt(significandBitCount)
  const significand = carriedOut ? rounding.chosen >> 1n : rounding.chosen
  const packedExponent = carriedOut ? quantumExponent + 1 : quantumExponent

  if (significand === 0n) {
    const flags = { overflow: false, underflow: true, inexact }
    return finalize(composeBits(sign, 0, 0), flags, 'underflow-to-zero')
  }

  const isSubnormal = significand < hiddenBit
  const exponentField = isSubnormal ? 0 : packedExponent + fractionBitCount + exponentBias
  if (exponentField > largestFiniteExponentField) {
    const flags = { overflow: true, underflow: false, inexact: true }
    return finalize(overflowBits(sign, mode), flags, 'overflow')
  }

  const fraction = Number(isSubnormal ? significand : significand - hiddenBit)
  const flags = { overflow: false, underflow: isSubnormal && inexact, inexact }
  const outcome = isSubnormal ? 'subnormal' : 'normal'
  return finalize(composeBits(sign, exponentField, fraction), flags, outcome)
}

// Overflow result: round-to-nearest and rounding toward the sign's direction give Infinity; the others give the largest finite value.
function overflowBits(sign: 0 | 1, mode: RoundingMode): number {
  const negative = sign === 1
  const awayFromZero =
    mode === 'nearest' || (mode === 'up' && !negative) || (mode === 'down' && negative)
  if (awayFromZero) return infinityWithSign(sign)
  return composeBits(sign, largestFiniteExponentField, largestFraction)
}

function finish(
  bits: number,
  common: CommonDetails,
  flags: RoundingFlags,
  steps: Step[],
): EncodeResult {
  const decoded = decodeBits(bits)
  return {
    ...common,
    bits,
    sign: decoded.sign,
    exponentField: decoded.exponentField,
    fraction: decoded.fraction,
    kind: decoded.kind,
    flags,
    steps,
  }
}

function untouchedDetails(mode: RoundingMode, keptBits: string): CommonDetails {
  return {
    mode,
    keptBits,
    droppedBits: '',
    droppedBitsTruncated: false,
    remainderClass: 'exact',
    tie: false,
    incremented: false,
    unbiasedExponent: 0,
    quantumExponent: 0,
  }
}

function exactZero(sign: 0 | 1, mode: RoundingMode): EncodeResult {
  const bits = composeBits(sign, 0, 0)
  const step: Step = {
    id: 'zero',
    title: 'Exact zero',
    explanation: 'Zero needs no rounding. Its sign is kept, so -0 stays -0.',
    lines: [`sign = ${sign}`, 'exponent field = 00000000', 'fraction = 0 (all zero)'],
    values: { sign, exponentField: 0, fraction: 0, bits },
  }
  const keptBits = toBinaryField(0, significandBitCount)
  return finish(bits, untouchedDetails(mode, keptBits), noFlags, [step])
}

// Binary digits of remainder/divisor, used to show the dropped bits. Truncated after the limit.
function binaryExpansion(remainder: bigint, divisor: bigint, limit: number): DroppedBits {
  let current = remainder
  let bits = ''
  while (current !== 0n && bits.length < limit) {
    current *= 2n
    const bit = current >= divisor
    bits += bit ? '1' : '0'
    if (bit) current -= divisor
  }
  return { bits: bits === '' ? '0' : bits, truncated: current !== 0n }
}

function buildNormalizeStep(
  negative: boolean,
  numerator: bigint,
  denominator: bigint,
  exponent: number,
  quantumExponent: number,
): Step {
  const subnormalRange = exponent < 1 - exponentBias
  return {
    id: 'normalize',
    title: 'Normalize',
    explanation: subnormalRange
      ? 'The value is below 2^-126, so it cannot be normalized. It is a subnormal: the last bit stays fixed at 2^-149 and precision shrinks.'
      : 'Find e with 2^e <= value < 2^(e+1). The value is then 1.fraction x 2^e and 24 significant bits are kept.',
    lines: [
      `exact value = ${negative ? '-' : ''}${describeLargeInteger(numerator)} / ${describeLargeInteger(denominator)}`,
      `e = floor(log2(|value|)) = ${exponent}`,
      subnormalRange
        ? `subnormal: last bit weight = 2^${quantumExponent}`
        : `biased exponent = ${exponent} + 127 = ${exponent + exponentBias}`,
    ],
    values: {
      sign: negative ? 1 : 0,
      unbiasedExponent: exponent,
      bias: exponentBias,
      biasedExponent: subnormalRange ? 0 : exponent + exponentBias,
      quantumExponent,
      subnormalRange,
    },
  }
}

function buildRoundStep(
  mode: RoundingMode,
  quantumExponent: number,
  keptBits: string,
  dropped: DroppedBits,
  rounding: QuotientRounding,
): Step {
  const droppedText = `0.${dropped.bits}${dropped.truncated ? '...' : ''}`
  return {
    id: 'round',
    title: `Round once (${mode})`,
    explanation:
      'Keep the leading bits, look at the dropped part, and let the mode choose between the two neighbors. The exact value is rounded once, never in stages.',
    lines: [
      `kept significand bits = ${keptBits}`,
      `dropped part (in units of the last kept bit) = ${droppedText}`,
      `dropped part compared with half: ${rounding.remainderClass}`,
      `tie = ${rounding.tie}`,
      rounding.incremented
        ? 'neighbor chosen: the larger magnitude (kept bits + 1)'
        : 'neighbor chosen: the smaller magnitude (kept bits unchanged)',
    ],
    values: {
      mode,
      quantumExponent,
      keptBits,
      droppedBits: dropped.bits,
      droppedBitsTruncated: dropped.truncated,
      remainderClass: rounding.remainderClass,
      tie: rounding.tie,
      incremented: rounding.incremented,
      chosenNeighbor: rounding.incremented ? 'larger-magnitude' : 'smaller-magnitude',
    },
  }
}

function buildPackStep(bits: number, outcome: string): Step {
  const decoded = decodeBits(bits)
  return {
    id: 'pack',
    title: 'Pack the fields',
    explanation:
      'Write the sign bit, the 8-bit biased exponent and the 23 stored fraction bits (the leading 1 is implied).',
    lines: [
      `sign = ${decoded.sign}`,
      `exponent field = ${toBinaryField(decoded.exponentField, 8)} (${decoded.exponentField})`,
      `fraction = ${toBinaryField(decoded.fraction, fractionBitCount)}`,
      `outcome: ${outcome}`,
    ],
    values: {
      sign: decoded.sign,
      exponentField: decoded.exponentField,
      fraction: decoded.fraction,
      bits,
      outcome,
    },
  }
}

// Encoding for NaN and Infinity: fixed bit patterns that are never rounded.
export function specialValueResult(bits: number, mode: RoundingMode): EncodeResult {
  assertRoundingMode(mode)
  const decoded = decodeBits(bits)
  if (decoded.kind !== 'nan' && decoded.kind !== 'inf') {
    throw new Error('specialValueResult only accepts NaN or Infinity patterns')
  }
  const label = decoded.kind === 'nan' ? 'NaN (quiet NaN 0x7FC00000)' : 'Infinity'
  const step: Step = {
    id: 'special',
    title: 'Special value',
    explanation: 'NaN and Infinity have an all-ones exponent field and are not rounded.',
    lines: [`result: ${label}`],
    values: { bits, kind: decoded.kind },
  }
  return finish(bits, untouchedDetails(mode, ''), noFlags, [step])
}
