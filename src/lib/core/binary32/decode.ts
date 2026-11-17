import type { Binary32Class, DecodedBinary32 } from '../shared'

export const exponentBias = 127
export const fractionBitCount = 23
export const hiddenBit = 1n << 23n
export const maximumExponentField = 255

export function assertSign(sign: number): asserts sign is 0 | 1 {
  if (sign !== 0 && sign !== 1) throw new Error(`Sign must be 0 or 1, got ${sign}`)
}

function assertFieldRange(name: string, value: number, maximum: number): void {
  if (!Number.isInteger(value) || value < 0 || value > maximum) {
    throw new Error(`${name} must be an integer from 0 to ${maximum}, got ${value}`)
  }
}

export function composeBits(sign: 0 | 1, exponentField: number, fraction: number): number {
  assertSign(sign)
  assertFieldRange('Exponent field', exponentField, maximumExponentField)
  assertFieldRange('Fraction', fraction, Number(hiddenBit) - 1)
  return sign * 2 ** 31 + exponentField * 2 ** 23 + fraction
}

export function decodeBits(bits: number): DecodedBinary32 {
  if (!Number.isInteger(bits) || bits < 0 || bits > 0xffffffff) {
    throw new Error(`Bit pattern must be an unsigned 32-bit integer, got ${bits}`)
  }
  const sign = bits >= 2 ** 31 ? 1 : 0
  const exponentField = Math.floor(bits / 2 ** 23) % 256
  const fraction = bits % 2 ** 23

  const kind = classify(exponentField, fraction)
  return {
    bits,
    sign,
    exponentField,
    fraction,
    kind,
    significand: significandOf(kind, fraction),
    unbiasedExponent: unbiasedExponentOf(kind, exponentField),
  }
}

function classify(exponentField: number, fraction: number): Binary32Class {
  if (exponentField === maximumExponentField) return fraction === 0 ? 'inf' : 'nan'
  if (exponentField === 0) return fraction === 0 ? 'zero' : 'subnormal'
  return 'normal'
}

function significandOf(kind: Binary32Class, fraction: number): bigint {
  if (kind === 'normal') return hiddenBit + BigInt(fraction)
  if (kind === 'subnormal') return BigInt(fraction)
  return 0n
}

function unbiasedExponentOf(kind: Binary32Class, exponentField: number): number {
  if (kind === 'normal') return exponentField - exponentBias
  if (kind === 'subnormal') return 1 - exponentBias
  if (kind === 'zero') return 0
  return maximumExponentField - exponentBias
}

export function toDyadic(decoded: DecodedBinary32): { significand: bigint; exponent: number } {
  if (decoded.kind === 'inf' || decoded.kind === 'nan') {
    throw new Error('Infinity and NaN have no finite value.')
  }
  return {
    significand: decoded.significand,
    exponent: decoded.kind === 'zero' ? 0 : decoded.unbiasedExponent - fractionBitCount,
  }
}
