import { roundToSingle } from './encode'

export interface NeighborFloats {
  lowerBits: number
  upperBits: number
  exact: boolean
}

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
