import { type RemainderClass, type RoundingMode, roundingModes } from './types'

export interface QuotientRounding {
  chosen: bigint
  floor: bigint
  remainder: bigint
  divisor: bigint
  remainderClass: RemainderClass
  tie: boolean
  incremented: boolean
}

export function assertRoundingMode(mode: string): asserts mode is RoundingMode {
  if (!roundingModes.includes(mode as RoundingMode)) {
    throw new Error(`Unknown rounding mode "${mode}". Use chop, up, down or nearest.`)
  }
}

// Compares remainder/divisor with 1/2 by doubling the remainder (no division needed).
export function classifyRemainder(remainder: bigint, divisor: bigint): RemainderClass {
  if (remainder === 0n) return 'exact'
  const doubled = remainder * 2n
  if (doubled < divisor) return 'below-half'
  if (doubled === divisor) return 'half'
  return 'above-half'
}

// Rounds numerator/denominator to an integer with the chosen mode (chop, up, down, nearest ties-to-even).
// This is the single rounding step used everywhere in the machine.
export function roundQuotient(
  numerator: bigint,
  denominator: bigint,
  negative: boolean,
  mode: RoundingMode,
): QuotientRounding {
  assertRoundingMode(mode)
  if (numerator < 0n || denominator <= 0n) {
    throw new Error('roundQuotient needs a non-negative numerator and a positive denominator')
  }
  const floor = numerator / denominator
  const remainder = numerator % denominator
  const remainderClass = classifyRemainder(remainder, denominator)
  const tie = remainderClass === 'half'

  const incremented = shouldIncrement(remainderClass, floor, negative, mode)
  return {
    chosen: incremented ? floor + 1n : floor,
    floor,
    remainder,
    divisor: denominator,
    remainderClass,
    tie,
    incremented,
  }
}

// Decides whether to move to the next larger magnitude.
// Up and down depend on the sign: rounding up only grows positive magnitudes, down only negative ones.
function shouldIncrement(
  remainderClass: RemainderClass,
  floor: bigint,
  negative: boolean,
  mode: RoundingMode,
): boolean {
  if (remainderClass === 'exact') return false
  if (mode === 'chop') return false
  if (mode === 'up') return !negative
  if (mode === 'down') return negative
  if (remainderClass === 'below-half') return false
  if (remainderClass === 'above-half') return true
  // Exact tie: go to the neighbor with an even last bit (ties-to-even).
  return floor % 2n === 1n
}
