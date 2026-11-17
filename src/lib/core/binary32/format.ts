import type { DecodedBinary32 } from '../shared'
import { floorLogarithm, powerOf, roundQuotient, scaleByPower, toBinaryField } from '../shared'
import { decodeBits, toDyadic } from './decode'
import { roundToSingle } from './encode'

const maximumShortestDigits = 9
const plainNotationMaximumPoint = 21
const plainNotationMinimumPoint = -6

function signText(sign: 0 | 1): string {
  return sign === 1 ? '-' : ''
}

function fixedText(decoded: DecodedBinary32): string | null {
  if (decoded.kind === 'nan') return 'NaN'
  if (decoded.kind === 'inf') return `${signText(decoded.sign)}Infinity`
  if (decoded.kind === 'zero') return `${signText(decoded.sign)}0`
  return null
}

export function formatSpacedBinary(bits: number): string {
  const decoded = decodeBits(bits)
  const exponent = toBinaryField(decoded.exponentField, 8)
  const fraction = toBinaryField(decoded.fraction, 23)
  return `${decoded.sign} ${exponent} ${fraction}`
}

function groupFromRight(bitString: string, groupSize: number): string {
  const groups: string[] = []
  for (let end = bitString.length; end > 0; end -= groupSize) {
    groups.unshift(bitString.slice(Math.max(0, end - groupSize), end))
  }
  return groups.join(' ')
}

export function formatGroupedBinary(bits: number): string {
  const decoded = decodeBits(bits)
  const exponent = groupFromRight(toBinaryField(decoded.exponentField, 8), 4)
  const fraction = groupFromRight(toBinaryField(decoded.fraction, 23), 4)
  return `${decoded.sign} ${exponent} ${fraction}`
}

export function formatNibbleBinary(bits: number): string {
  decodeBits(bits)
  return groupFromRight(bits.toString(2).padStart(32, '0'), 4)
}

export function formatHex(bits: number): string {
  decodeBits(bits)
  return `0x${bits.toString(16).toUpperCase().padStart(8, '0')}`
}

export function formatExactDecimal(bits: number): string {
  const decoded = decodeBits(bits)
  const fixed = fixedText(decoded)
  if (fixed) return fixed

  const { significand, exponent } = toDyadic(decoded)
  return formatDyadicDecimal(decoded.sign === 1, significand, exponent)
}

export function formatDyadicDecimal(
  negative: boolean,
  significand: bigint,
  exponent: number,
): string {
  const prefix = negative ? '-' : ''
  if (significand === 0n) return `${prefix}0`
  if (exponent >= 0) return `${prefix}${significand << BigInt(exponent)}`

  const places = -exponent
  const digits = (significand * powerOf(5, places)).toString().padStart(places + 1, '0')
  const integerPart = digits.slice(0, digits.length - places)
  const fractionPart = digits.slice(digits.length - places).replace(/0+$/, '')
  const fractionText = fractionPart === '' ? '' : `.${fractionPart}`
  return `${prefix}${integerPart}${fractionText}`
}

export function formatShortestDecimal(bits: number): string {
  const decoded = decodeBits(bits)
  const fixed = fixedText(decoded)
  if (fixed) return fixed

  const { significand, exponent } = toDyadic(decoded)
  const magnitude = scaleByPower(significand, 1n, 2, exponent)
  const leadingPosition = floorLogarithm(magnitude.numerator, magnitude.denominator, 10)

  for (let digitCount = 1; digitCount <= maximumShortestDigits; digitCount += 1) {
    const quantumExponent = leadingPosition - digitCount + 1
    const digits = roundTrippingDigits(magnitude, quantumExponent, decoded.sign, bits)
    if (digits !== null) return `${signText(decoded.sign)}${layoutDecimal(digits, quantumExponent)}`
  }
  throw new Error('Shortest decimal search failed: no 9-digit decimal round-trips.')
}

function roundTrippingDigits(
  magnitude: { numerator: bigint; denominator: bigint },
  quantumExponent: number,
  sign: 0 | 1,
  bits: number,
): bigint | null {
  const candidates = candidateDigits(magnitude, quantumExponent)
  return (
    candidates.find((digits) => roundTripsToSameBits(digits, quantumExponent, sign, bits)) ?? null
  )
}

function candidateDigits(
  magnitude: { numerator: bigint; denominator: bigint },
  quantumExponent: number,
): bigint[] {
  const scaled = scaleByPower(magnitude.numerator, magnitude.denominator, 10, -quantumExponent)
  const nearest = roundQuotient(scaled.numerator, scaled.denominator, false, 'nearest')
  if (nearest.remainderClass === 'exact') return [nearest.chosen]
  return [nearest.chosen, nearest.incremented ? nearest.floor : nearest.floor + 1n]
}

function roundTripsToSameBits(
  digits: bigint,
  quantumExponent: number,
  sign: 0 | 1,
  bits: number,
): boolean {
  const value = scaleByPower(digits, 1n, 10, quantumExponent)
  return roundToSingle(sign, value.numerator, value.denominator, 'nearest').bits === bits
}

function layoutDecimal(digits: bigint, quantumExponent: number): string {
  const trimmed = digits.toString().replace(/0+$/, '')
  const trailingZeros = digits.toString().length - trimmed.length
  const pointPosition = quantumExponent + trailingZeros + trimmed.length

  if (pointPosition > 0 && pointPosition <= plainNotationMaximumPoint) {
    return layoutWithPoint(trimmed, pointPosition)
  }
  if (pointPosition <= 0 && pointPosition > plainNotationMinimumPoint) {
    return `0.${'0'.repeat(-pointPosition)}${trimmed}`
  }
  return layoutScientific(trimmed, pointPosition - 1)
}

function layoutWithPoint(digits: string, pointPosition: number): string {
  if (digits.length <= pointPosition) return digits + '0'.repeat(pointPosition - digits.length)
  return `${digits.slice(0, pointPosition)}.${digits.slice(pointPosition)}`
}

function layoutScientific(digits: string, exponent: number): string {
  const mantissa = digits.length === 1 ? digits : `${digits[0]}.${digits.slice(1)}`
  return `${mantissa}e${exponent >= 0 ? '+' : ''}${exponent}`
}
