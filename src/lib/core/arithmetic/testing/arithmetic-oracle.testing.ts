import { hostValueOfBits, oracleBits } from '../../test-support/float32-oracle.testing'
import type { RoundingMode } from '../../shared'

const negativeZeroBits = 0x80000000

export function effectiveExponentField(bits: number): number {
  const field = Math.floor(bits / 2 ** 23) % 256
  return field === 0 ? 1 : field
}

export function toHexText(bits: number): string {
  return bits.toString(16).padStart(8, '0')
}

function isZeroBits(bits: number): boolean {
  return bits === 0 || bits === negativeZeroBits
}

export function oracleSumBits(leftBits: number, rightBits: number, mode: RoundingMode): number {
  const exactSum = hostValueOfBits(leftBits) + hostValueOfBits(rightBits)
  if (exactSum !== 0) return oracleBits(exactSum, mode)

  const bothZeroWithSameSign =
    isZeroBits(leftBits) && isZeroBits(rightBits) && leftBits === rightBits
  if (bothZeroWithSameSign) return leftBits
  return mode === 'down' ? negativeZeroBits : 0
}

export function oracleProductBits(leftBits: number, rightBits: number, mode: RoundingMode): number {
  return oracleBits(hostValueOfBits(leftBits) * hostValueOfBits(rightBits), mode)
}

function buildBits(sign: number, exponentField: number, fraction: number): number {
  return sign * 2 ** 31 + exponentField * 2 ** 23 + fraction
}

export function randomFiniteBits(random: () => number): number {
  const exponentField = Math.floor(random() * 255)
  const fraction = Math.floor(random() * 2 ** 23)
  return buildBits(random() < 0.5 ? 0 : 1, exponentField, fraction)
}

export function randomBitsNear(
  random: () => number,
  anchorBits: number,
  maximumGap: number,
): number {
  const anchorField = effectiveExponentField(anchorBits)
  const lowest = Math.max(1, anchorField - maximumGap)
  const highest = Math.min(254, anchorField + maximumGap)
  const field = lowest + Math.floor(random() * (highest - lowest + 1))
  const asSubnormal = field === 1 && random() < 0.5
  const sign = random() < 0.5 ? 0 : 1
  return buildBits(sign, asSubnormal ? 0 : field, Math.floor(random() * 2 ** 23))
}

export function randomCancellingBits(random: () => number, anchorBits: number): number {
  const nudge = Math.floor(random() * 5) - 2
  const flippedSign = anchorBits >= 2 ** 31 ? anchorBits - 2 ** 31 : anchorBits + 2 ** 31
  const nudged = flippedSign + nudge
  return nudged >= 0 && nudged <= 0xffffffff && Math.floor(nudged / 2 ** 23) % 256 !== 255
    ? nudged
    : flippedSign
}
