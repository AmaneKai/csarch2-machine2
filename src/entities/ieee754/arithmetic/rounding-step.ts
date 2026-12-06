import { findNeighborFloats, formatHex } from '../binary32'
import type { EncodeResult, RoundingMode, Step } from '../shared'
import { toBinaryField } from '../shared'

const minimumNormalExponent = -126
const significandWidth = 24

/**
 * Applies the rounding decision to the kept digits so a lesson can show the digits after rounding.
 * When every kept digit is 1 and the result is rounded up, the increment carries out of the top
 * digit. The digits then become 1000...0 and the exponent goes up by 1 (the point moves).
 */
function applyIncrement(keptBits: string, incremented: boolean) {
  const kept = BigInt(`0b${keptBits}`)
  const chosen = incremented ? kept + 1n : kept
  const carriedOut = chosen === 1n << BigInt(significandWidth)
  const roundedBits = carriedOut
    ? `1${'0'.repeat(significandWidth - 1)}`
    : toBinaryField(chosen, significandWidth)
  return { roundedBits, carriedOut }
}

export type RoundingOutcome = 'round' | 'overflow' | 'underflow' | 'subnormal-result'
export type ChosenNeighbor = 'exact' | 'lower' | 'upper'
export type ChoiceReason = 'exact' | 'mode' | 'closer' | 'tie-to-even'

function chooseOutcome(encoded: EncodeResult): RoundingOutcome {
  if (encoded.flags.overflow) return 'overflow'
  if (encoded.kind === 'zero') return 'underflow'
  if (encoded.unbiasedExponent < minimumNormalExponent) return 'subnormal-result'
  return 'round'
}

function chooseReason(exact: boolean, mode: RoundingMode, encoded: EncodeResult): ChoiceReason {
  if (exact) return 'exact'
  if (mode !== 'nearest') return 'mode'
  return encoded.tie ? 'tie-to-even' : 'closer'
}

const titles: Record<RoundingOutcome, string> = {
  round: 'Round once',
  overflow: 'Overflow',
  underflow: 'Underflow to zero',
  'subnormal-result': 'Subnormal result',
}

const explanations: Record<RoundingOutcome, string> = {
  round:
    'The exact result is kept in full width and rounded once. It lies between two binary32 neighbors, and the rounding mode picks one.',
  overflow:
    'The exact result is too large for binary32. Rounding to nearest gives Infinity. Chop gives the largest finite value. Up gives Infinity for positive results and the largest finite value for negative ones. Down is the mirror.',
  underflow:
    'The exact result is smaller than the smallest subnormal, 2^-149, and the mode rounded it to zero. The sign is kept.',
  'subnormal-result':
    'The exact result is below 2^-126, so it is stored as a subnormal: no hidden 1, and the fraction counts multiples of 2^-149. It is still rounded once.',
}

const reasonText: Record<ChoiceReason, string> = {
  exact: 'the exact result is a binary32 value, so nothing is rounded',
  mode: 'the rounding mode decides',
  closer: 'it is the closer neighbor',
  'tie-to-even': 'the result is exactly halfway, so the neighbor with an even last bit wins',
}

// Builds the explanation step for the final rounding: kept bits, dropped part, both neighbors and why one was chosen.
export function buildRoundingStep(
  sign: 0 | 1,
  numerator: bigint,
  denominator: bigint,
  mode: RoundingMode,
  encoded: EncodeResult,
): Step {
  const neighbors = findNeighborFloats(sign, numerator, denominator)
  const outcome = chooseOutcome(encoded)
  const chosen: ChosenNeighbor = neighbors.exact
    ? 'exact'
    : encoded.bits === neighbors.lowerBits
      ? 'lower'
      : 'upper'
  const reason = chooseReason(neighbors.exact, mode, encoded)
  const applied = applyIncrement(encoded.keptBits, encoded.incremented)
  const droppedText = `0.${encoded.droppedBits}${encoded.droppedBitsTruncated ? '...' : ''}`

  return {
    id: outcome,
    title: `${titles[outcome]} (${mode})`,
    explanation: explanations[outcome],
    lines: [
      `kept significand bits = ${encoded.keptBits}`,
      `dropped part = ${droppedText} of the last kept bit (${encoded.remainderClass})`,
      `neighbors: ${formatHex(neighbors.lowerBits)} (lower) and ${formatHex(neighbors.upperBits)} (upper)`,
      `chosen: ${chosen} because ${reasonText[reason]}`,
      `rounded result = ${formatHex(encoded.bits)}`,
    ],
    values: {
      mode,
      keptBits: encoded.keptBits,
      droppedBits: encoded.droppedBits,
      droppedBitsTruncated: encoded.droppedBitsTruncated,
      remainderClass: encoded.remainderClass,
      tie: encoded.tie,
      increment: encoded.incremented,
      exact: neighbors.exact,
      lowerNeighborBits: neighbors.lowerBits,
      upperNeighborBits: neighbors.upperBits,
      lowerNeighborHex: formatHex(neighbors.lowerBits),
      upperNeighborHex: formatHex(neighbors.upperBits),
      chosenNeighbor: chosen,
      reason,
      roundedBits: applied.roundedBits,
      carriedOut: applied.carriedOut,
      exponentBeforeRound: encoded.unbiasedExponent,
      exponentAfterRound: encoded.unbiasedExponent + (applied.carriedOut ? 1 : 0),
      resultBits: encoded.bits,
      resultHex: formatHex(encoded.bits),
      overflow: encoded.flags.overflow,
      underflow: encoded.flags.underflow,
    },
  }
}
