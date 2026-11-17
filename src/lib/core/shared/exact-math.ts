export function powerOf(base: number, exponent: number): bigint {
  if (!Number.isInteger(exponent) || exponent < 0) {
    throw new Error(`powerOf needs a non-negative integer exponent, got ${exponent}`)
  }
  return BigInt(base) ** BigInt(exponent)
}

export function compareToPower(
  numerator: bigint,
  denominator: bigint,
  base: number,
  exponent: number,
): -1 | 0 | 1 {
  const left = exponent >= 0 ? numerator : numerator * powerOf(base, -exponent)
  const right = exponent >= 0 ? denominator * powerOf(base, exponent) : denominator
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export function floorLogarithm(numerator: bigint, denominator: bigint, base: number): number {
  if (numerator <= 0n || denominator <= 0n) {
    throw new Error('floorLogarithm needs a positive numerator and denominator')
  }
  let exponent = numerator.toString(base).length - denominator.toString(base).length
  while (compareToPower(numerator, denominator, base, exponent) < 0) exponent -= 1
  while (compareToPower(numerator, denominator, base, exponent + 1) >= 0) exponent += 1
  return exponent
}

export function describeLargeInteger(value: bigint): string {
  const text = value.toString()
  if (text.length <= 40) return text
  return `${text.slice(0, 20)}...${text.slice(-10)} (${text.length} digits)`
}

export interface Fraction {
  numerator: bigint
  denominator: bigint
}

export function scaleByPower(
  numerator: bigint,
  denominator: bigint,
  base: number,
  exponent: number,
): Fraction {
  if (exponent >= 0) return { numerator: numerator * powerOf(base, exponent), denominator }
  return { numerator, denominator: denominator * powerOf(base, -exponent) }
}

export function toBinaryField(value: number | bigint, width: number): string {
  if (value < 0) throw new Error(`Cannot write negative value ${value} as a bit field`)
  const text = value.toString(2)
  if (text.length > width) throw new Error(`Value ${value} does not fit in ${width} bits`)
  return text.padStart(width, '0')
}
