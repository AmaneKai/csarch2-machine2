export const fractionBitLimit = 64

export interface IntegerRow {
  number: bigint
  quotient: bigint
  remainder: 0 | 1
}

export interface IntegerExpansion {
  rows: IntegerRow[]
  bits: string
}

export interface FractionRow {
  numerator: bigint
  product: bigint
  bit: 0 | 1
}

export type FractionStopReason = 'fraction-reached-zero' | 'bit-limit'

export interface FractionExpansion {
  rows: FractionRow[]
  bits: string
  stoppedBecause: FractionStopReason
}

export function expandIntegerPart(integer: bigint): IntegerExpansion {
  if (integer < 0n) throw new Error('expandIntegerPart needs a non-negative integer')

  const rows: IntegerRow[] = []
  let current = integer
  while (current > 0n) {
    const quotient = current / 2n
    rows.push({ number: current, quotient, remainder: current % 2n === 1n ? 1 : 0 })
    current = quotient
  }
  const bits = rows
    .map((row) => row.remainder)
    .reverse()
    .join('')
  return { rows, bits: bits === '' ? '0' : bits }
}

export function expandFractionPart(
  numerator: bigint,
  denominator: bigint,
  limit: number = fractionBitLimit,
): FractionExpansion {
  if (denominator <= 0n) throw new Error('expandFractionPart needs a positive denominator')
  if (numerator < 0n || numerator >= denominator) {
    throw new Error('expandFractionPart needs a fraction from 0 up to but not including 1')
  }
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error('expandFractionPart needs a bit limit of at least 1')
  }

  const rows: FractionRow[] = []
  let current = numerator
  while (current !== 0n && rows.length < limit) {
    const product = current * 2n
    const bit = product >= denominator ? 1 : 0
    rows.push({ numerator: current, product, bit })
    current = bit === 1 ? product - denominator : product
  }
  const bits = rows.map((row) => row.bit).join('')
  return { rows, bits, stoppedBecause: current === 0n ? 'fraction-reached-zero' : 'bit-limit' }
}
