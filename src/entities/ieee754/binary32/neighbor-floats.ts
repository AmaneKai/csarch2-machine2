import { roundToSingle } from './encode'

export interface NeighborFloats {
  lowerBits: number
  upperBits: number
  exact: boolean
}

// Finds the two binary32 values that surround an exact value (lower and upper), or flags it as exactly representable.
// Chopping gives the neighbor toward zero; adding 1 to the bit pattern gives the next magnitude away from zero.
export function findNeighborFloats(
  sign: 0 | 1,
  numerator: bigint,
  denominator: bigint,
): NeighborFloats {
  const towardZero = roundToSingle(sign, numerator, denominator, 'chop')
  const exact = towardZero.remainderClass === 'exact' && !towardZero.flags.overflow
  const awayFromZeroBits = exact ? towardZero.bits : towardZero.bits + 1

  if (sign === 0) return { lowerBits: towardZero.bits, upperBits: awayFromZeroBits, exact }
  return { lowerBits: awayFromZeroBits, upperBits: towardZero.bits, exact }
}
