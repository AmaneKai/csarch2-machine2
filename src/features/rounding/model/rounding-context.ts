import {
  decodeBits,
  encodeDecimalText,
  type ExactRational,
  findNeighborFloats,
  floorLogarithm,
  formatExactDecimal,
  formatHex,
  formatShortestDecimal,
  formatSpacedBinary,
  parseDecimal,
  type QuotientRounding,
  type RemainderClass,
  type RoundingMode,
  roundingModes,
  roundQuotient,
  roundToSingle,
  scaleByPower,
  toBinaryField,
  toDyadic,
} from '../../../entities/ieee754'
import { decimalText } from '../../../shared/lib/lesson'
import type { Tick } from './numberline'

export const minimumDigits = 1
export const maximumDigits = 23
export const defaultDigits = 23
const droppedDigitLimit = 12
const ticksEachSide = 4
const smallestNormalBits = 0x00800000
const infinityBits = 0x7f800000
const signBit = 0x80000000

export type MethodResult = {
  mode: RoundingMode
  bits: number
  hex: string
  spaced: string
  decimal: string
  neighbor: 'L' | 'R'
  incremented: boolean
  tie: boolean
  carried: boolean
}

export type RoundingContext = {
  input: string
  digits: number
  negative: boolean
  absoluteText: string
  exponent: number
  quantumExponent: number
  step: number
  keptFraction: string
  droppedDigits: string
  droppedMore: boolean
  relation: RemainderClass
  exact: boolean
  carry: boolean
  reference: QuotientRounding
  roundings: Record<RoundingMode, QuotientRounding>
  nearZeroBits: number
  farBits: number
  lowerBits: number
  upperBits: number
  results: Record<RoundingMode, MethodResult>
  ticks: Tick[]
  valueNumber: number
  midpoint: number
}

export type RoundingClassification =
  | { kind: 'rounding'; context: RoundingContext }
  | { kind: 'special'; reason: string }
  | { kind: 'invalid'; error: string }

const crossCheck = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(`Internal error: ${message}`)
}

export const digitsError = `Digits must be a whole number from ${minimumDigits} to ${maximumDigits}.`

export const isValidDigits = (digits: number): boolean =>
  Number.isInteger(digits) && digits >= minimumDigits && digits <= maximumDigits

const patternOf = (significand: bigint, quantumExponent: number): number => {
  const value = scaleByPower(significand, 1n, 2, quantumExponent)
  const encoded = roundToSingle(0, value.numerator, value.denominator, 'chop')
  crossCheck(encoded.remainderClass === 'exact', 'a rounded value did not fit in binary32')
  return encoded.bits
}

const expandDropped = (rounding: QuotientRounding): { digits: string; more: boolean } => {
  let current = rounding.remainder
  let digits = ''
  while (current !== 0n && digits.length < droppedDigitLimit) {
    current *= 2n
    const bit = current >= rounding.divisor
    digits += bit ? '1' : '0'
    if (bit) current -= rounding.divisor
  }
  return { digits, more: current !== 0n }
}

const signedBits = (magnitude: number, negative: boolean): number =>
  negative ? magnitude + signBit : magnitude

const valueOfBits = (bits: number): number => {
  const decoded = decodeBits(bits)
  const { significand, exponent } = toDyadic(decoded)
  return (decoded.sign === 1 ? -1 : 1) * Number(significand) * 2 ** exponent
}

const buildTicks = (
  lowMagnitude: number,
  highMagnitude: number,
  step: number,
  digits: number,
  negative: boolean,
  lowerBits: number,
  upperBits: number,
  exact: boolean,
): Tick[] => {
  const labelWidth = Math.min(4, digits)
  const ticks: Tick[] = []
  for (
    let offset = -ticksEachSide;
    offset <= ticksEachSide + (highMagnitude - lowMagnitude) / step;
    offset += 1
  ) {
    const magnitude = lowMagnitude + offset * step
    if (magnitude < smallestNormalBits || magnitude >= infinityBits) continue
    const bits = signedBits(magnitude, negative)
    const lastKept = (magnitude / step) % 2 ** labelWidth
    const role =
      exact && bits === lowerBits
        ? 'both'
        : bits === lowerBits
          ? 'L'
          : bits === upperBits
            ? 'R'
            : null
    ticks.push({
      bits,
      value: valueOfBits(bits),
      bitsLabel: `…${lastKept.toString(2).padStart(labelWidth, '0')}`,
      valueLabel: formatShortestDecimal(bits),
      role,
    })
  }
  return ticks.sort((a, b) => a.value - b.value)
}

const methodResultOf = (
  mode: RoundingMode,
  context: Pick<RoundingContext, 'roundings' | 'negative' | 'quantumExponent' | 'lowerBits'>,
): MethodResult => {
  const rounding = context.roundings[mode]
  const bits = signedBits(patternOf(rounding.chosen, context.quantumExponent), context.negative)
  const keptDigitsAllOnes = rounding.floor.toString(2).length < rounding.chosen.toString(2).length
  return {
    mode,
    bits,
    hex: formatHex(bits),
    spaced: formatSpacedBinary(bits),
    decimal: formatShortestDecimal(bits),
    neighbor: bits === context.lowerBits ? 'L' : 'R',
    incremented: rounding.incremented,
    tie: rounding.tie,
    carried: keptDigitsAllOnes,
  }
}

const verifyAgainstCore = (context: RoundingContext, value: ExactRational): void => {
  const sign = context.negative ? 1 : 0
  if (context.digits === 23) {
    const neighbors = findNeighborFloats(sign, value.numerator, value.denominator)
    crossCheck(neighbors.lowerBits === context.lowerBits, 'lower neighbor differs from the core')
    crossCheck(neighbors.upperBits === context.upperBits, 'upper neighbor differs from the core')
    for (const mode of roundingModes) {
      const encoded = encodeDecimalText(context.input, mode)
      crossCheck(
        encoded.ok && encoded.value.bits === context.results[mode].bits,
        `${mode} differs from the core`,
      )
    }
  }
  for (const mode of roundingModes) {
    const { bits } = context.results[mode]
    crossCheck(
      bits === context.lowerBits || bits === context.upperBits,
      `${mode} is not a neighbor`,
    )
  }
}

export const classifyRoundingInput = (input: string, digits: number): RoundingClassification => {
  if (!isValidDigits(digits)) return { kind: 'invalid', error: digitsError }
  const parsed = parseDecimal(input)
  if (!parsed.ok) return { kind: 'invalid', error: parsed.error }
  if (parsed.value.kind !== 'finite') return { kind: 'special', reason: 'infinity or NaN' }
  const value = parsed.value.value
  if (value.numerator === 0n) return { kind: 'special', reason: 'zero' }
  const exponent = floorLogarithm(value.numerator, value.denominator, 2)
  if (exponent < -126) return { kind: 'special', reason: 'subnormal' }
  if (exponent > 127) return { kind: 'special', reason: 'overflow' }

  const negative = value.negative
  const quantumExponent = exponent - digits
  const scaled = scaleByPower(value.numerator, value.denominator, 2, -quantumExponent)
  const roundings = Object.fromEntries(
    roundingModes.map((mode) => [
      mode,
      roundQuotient(scaled.numerator, scaled.denominator, negative, mode),
    ]),
  ) as Record<RoundingMode, QuotientRounding>
  const reference = roundings.chop
  const exact = reference.remainderClass === 'exact'

  const step = 2 ** (23 - digits)
  const chopped = roundToSingle(0, value.numerator, value.denominator, 'chop').bits
  const lowMagnitude = chopped - (chopped % step)
  const highMagnitude = exact ? lowMagnitude : lowMagnitude + step
  if (highMagnitude >= infinityBits) return { kind: 'special', reason: 'overflow' }
  crossCheck(
    lowMagnitude === patternOf(reference.floor, quantumExponent),
    'kept digits differ from the core',
  )

  const nearZeroBits = signedBits(lowMagnitude, negative)
  const farBits = signedBits(highMagnitude, negative)
  const lowerBits = negative ? farBits : nearZeroBits
  const upperBits = negative ? nearZeroBits : farBits
  const dropped = expandDropped(reference)
  const ticks = buildTicks(
    lowMagnitude,
    highMagnitude,
    step,
    digits,
    negative,
    lowerBits,
    upperBits,
    exact,
  )
  const base = { roundings, negative, quantumExponent, lowerBits }
  const results = Object.fromEntries(
    roundingModes.map((mode) => [mode, methodResultOf(mode, base)]),
  ) as Record<RoundingMode, MethodResult>
  const context: RoundingContext = {
    input: input.trim(),
    digits,
    negative,
    absoluteText: decimalText(value.numerator, value.denominator),
    exponent,
    quantumExponent,
    step,
    keptFraction: toBinaryField(reference.floor, digits + 1).slice(1),
    droppedDigits: dropped.digits,
    droppedMore: dropped.more,
    relation: reference.remainderClass,
    exact,
    carry: !exact && reference.floor === (1n << BigInt(digits + 1)) - 1n,
    reference,
    roundings,
    nearZeroBits,
    farBits,
    lowerBits,
    upperBits,
    results,
    ticks,
    valueNumber: (negative ? -1 : 1) * (Number(value.numerator) / Number(value.denominator)),
    midpoint: (valueOfBits(lowerBits) + valueOfBits(upperBits)) / 2,
  }
  verifyAgainstCore(context, value)
  return { kind: 'rounding', context }
}

export const exactDecimalOf = (bits: number): string => formatExactDecimal(bits)
