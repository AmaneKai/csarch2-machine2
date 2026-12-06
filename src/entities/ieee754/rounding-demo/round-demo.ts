import type { DigitCountMode, NumberFormat } from '../../../shared/lib/validation'
import { formatDyadicDecimal } from '../binary32'
import { parseBinaryNumber, parseDecimal } from '../parsing'
import {
  type ExactRational,
  fail,
  floorLogarithm,
  powerOf,
  type QuotientRounding,
  type RemainderClass,
  type Result,
  type RoundingMode,
  roundingModes,
  roundQuotient,
  type Step,
  scaleByPower,
  succeed,
} from '../shared'

export type { DigitCountMode, NumberFormat }
export type NeighborKind = 'exact' | 'toward-zero' | 'away-from-zero'

export const maximumDigitCount = 1000

export interface RoundDemoResult {
  mode: RoundingMode
  result: string
  reason: string
  neighbor: NeighborKind
  incremented: boolean
  carried: boolean
  exactDecimal: string | null
}

export interface RoundDemo {
  format: NumberFormat
  base: 2 | 10
  countMode: DigitCountMode
  digits: number
  negative: boolean
  parsedInput: string
  inputDecimal: string | null
  quantumExponent: number
  keptUnits: bigint
  kept: string
  dropped: string
  droppedDigits: string
  lastKeptDigit: string
  relationToHalf: RemainderClass
  lowerNeighbor: string
  upperNeighbor: string
  results: Record<RoundingMode, RoundDemoResult>
  steps: Step[]
}

interface Placement {
  base: 2 | 10
  negative: boolean
  isZero: boolean
  countMode: DigitCountMode
  quantumExponent: number
}

interface PlacedDigits {
  digits: bigint
  quantumExponent: number
  carried: boolean
}

const baseByFormat: Record<NumberFormat, 2 | 10> = { decimal: 10, binary: 2 }
const relationText: Record<RemainderClass, string> = {
  exact: 'exact (nothing is dropped)',
  'below-half': 'below half',
  half: 'exactly half',
  'above-half': 'above half',
}

export function roundDemo(
  text: string,
  format: NumberFormat,
  digits: number,
  countMode: DigitCountMode,
): Result<RoundDemo> {
  assertFormat(format)
  assertCountMode(countMode)
  const countError = validateDigitCount(digits, countMode)
  if (countError) return fail(countError)

  const parsed = readValue(text, format)
  if (!parsed.ok) return parsed
  const value = parsed.value

  const base = baseByFormat[format]
  const quantumExponent = chooseQuantumExponent(value, base, digits, countMode)
  const placement: Placement = {
    base,
    negative: value.negative,
    isZero: value.numerator === 0n,
    countMode,
    quantumExponent,
  }
  const scaled = scaleByPower(value.numerator, value.denominator, base, -quantumExponent)
  const roundings = Object.fromEntries(
    roundingModes.map((mode) => [
      mode,
      roundQuotient(scaled.numerator, scaled.denominator, value.negative, mode),
    ]),
  ) as Record<RoundingMode, QuotientRounding>

  const reference = roundings.chop
  const droppedDigits = readDroppedDigits(reference, base)
  const results = Object.fromEntries(
    roundingModes.map((mode) => [
      mode,
      buildModeResult(mode, roundings[mode], reference, placement),
    ]),
  ) as Record<RoundingMode, RoundDemoResult>

  const demo: Omit<RoundDemo, 'steps'> = {
    format,
    base,
    countMode,
    digits,
    negative: value.negative,
    parsedInput: formatPositionalValue(value, base),
    inputDecimal: format === 'binary' ? formatBinaryValueAsDecimal(value) : null,
    quantumExponent,
    keptUnits: reference.floor,
    kept: formatPlaced(reference.floor, quantumExponent, placement),
    dropped: droppedDigits === '' ? '0' : `0.${droppedDigits}`,
    droppedDigits,
    lastKeptDigit: (reference.floor % BigInt(base)).toString(base),
    relationToHalf: reference.remainderClass,
    lowerNeighbor: formatPlaced(reference.floor, quantumExponent, placement),
    upperNeighbor: formatPlaced(upperDigits(reference), quantumExponent, placement),
    results,
  }
  return succeed({ ...demo, steps: buildSteps(demo, reference) })
}

function assertFormat(format: string): asserts format is NumberFormat {
  if (format !== 'decimal' && format !== 'binary') {
    throw new Error(`Unknown number format "${format}". Use decimal or binary.`)
  }
}

function assertCountMode(countMode: string): asserts countMode is DigitCountMode {
  if (countMode !== 'frac' && countMode !== 'sig') {
    throw new Error(`Unknown count mode "${countMode}". Use frac or sig.`)
  }
}

function validateDigitCount(digits: number, countMode: DigitCountMode): string | null {
  const minimum = countMode === 'sig' ? 1 : 0
  if (Number.isInteger(digits) && digits >= minimum && digits <= maximumDigitCount) return null
  const label = countMode === 'sig' ? 'Significant digits' : 'Digits after the point'
  return `${label} must be a whole number from ${minimum} to ${maximumDigitCount}.`
}

function readValue(text: string, format: NumberFormat): Result<ExactRational> {
  if (format === 'binary') return parseBinaryNumber(text)
  const parsed = parseDecimal(text)
  if (!parsed.ok) return parsed
  if (parsed.value.kind !== 'finite') {
    return fail('NaN and Infinity cannot be rounded to a number of digits.')
  }
  return succeed(parsed.value.value)
}

function chooseQuantumExponent(
  value: ExactRational,
  base: 2 | 10,
  digits: number,
  countMode: DigitCountMode,
): number {
  if (countMode === 'frac') return -digits
  if (value.numerator === 0n) return 1 - digits
  return floorLogarithm(value.numerator, value.denominator, base) - digits + 1
}

function upperDigits(rounding: QuotientRounding): bigint {
  return rounding.remainderClass === 'exact' ? rounding.floor : rounding.floor + 1n
}

function readDroppedDigits(rounding: QuotientRounding, base: 2 | 10): string {
  if (rounding.remainder === 0n) return ''
  const width = rounding.divisor.toString(base).length - 1
  if (rounding.divisor !== powerOf(base, width)) {
    throw new Error('Internal error: the divisor is not a power of the number base')
  }
  return rounding.remainder.toString(base).padStart(width, '0').replace(/0+$/, '')
}

function placeDigits(chosen: bigint, floor: bigint, placement: Placement): PlacedDigits {
  const { base, countMode, quantumExponent } = placement
  const carried = chosen.toString(base).length > floor.toString(base).length
  if (carried && countMode === 'sig') {
    return { digits: chosen / BigInt(base), quantumExponent: quantumExponent + 1, carried }
  }
  return { digits: chosen, quantumExponent, carried }
}

export function formatPlaced(
  digits: bigint,
  quantumExponent: number,
  placement: Pick<Placement, 'base' | 'negative'>,
): string {
  const sign = placement.negative && digits !== 0n ? '-' : ''
  const text = digits.toString(placement.base)
  if (quantumExponent >= 0)
    return `${sign}${digits === 0n ? '0' : text + '0'.repeat(quantumExponent)}`

  const places = -quantumExponent
  const padded = text.padStart(places + 1, '0')
  return `${sign}${padded.slice(0, padded.length - places)}.${padded.slice(padded.length - places)}`
}

function formatPositionalValue(value: ExactRational, base: 2 | 10): string {
  const places = value.denominator.toString(base).length - 1
  const text = value.numerator.toString(base).padStart(places + 1, '0')
  const sign = value.negative && value.numerator !== 0n ? '-' : ''
  if (places === 0) return `${sign}${text}`
  return `${sign}${text.slice(0, text.length - places)}.${text.slice(text.length - places)}`
}

function formatBinaryValueAsDecimal(value: ExactRational): string {
  const places = value.denominator.toString(2).length - 1
  return formatDyadicDecimal(value.negative && value.numerator !== 0n, value.numerator, -places)
}

function buildModeResult(
  mode: RoundingMode,
  rounding: QuotientRounding,
  reference: QuotientRounding,
  placement: Placement,
): RoundDemoResult {
  const placed = placeDigits(rounding.chosen, rounding.floor, placement)
  const result = formatPlaced(placed.digits, placed.quantumExponent, placement)
  const exactDecimal =
    placement.base === 2
      ? formatDyadicDecimal(
          placement.negative && placed.digits !== 0n,
          placed.digits,
          placed.quantumExponent,
        )
      : null
  return {
    mode,
    result,
    reason: explainMode(mode, rounding, reference, placement, result, placed.carried),
    neighbor: chooseNeighborKind(rounding),
    incremented: rounding.incremented,
    carried: placed.carried,
    exactDecimal,
  }
}

function chooseNeighborKind(rounding: QuotientRounding): NeighborKind {
  if (rounding.remainderClass === 'exact') return 'exact'
  return rounding.incremented ? 'away-from-zero' : 'toward-zero'
}

function explainMode(
  mode: RoundingMode,
  rounding: QuotientRounding,
  reference: QuotientRounding,
  placement: Placement,
  result: string,
  carried: boolean,
): string {
  const carryNote = carried ? ' The carry moved into a new leading digit.' : ''
  if (rounding.remainderClass === 'exact') {
    return `Nothing is dropped, so the value is already exact: ${result}.`
  }
  return `${explainRule(mode, rounding, reference, placement, result)}${carryNote}`
}

function explainRule(
  mode: RoundingMode,
  rounding: QuotientRounding,
  reference: QuotientRounding,
  placement: Placement,
  result: string,
): string {
  if (mode === 'chop') {
    return `Chop cuts off the dropped digits and moves toward zero, so the result is ${result}.`
  }
  if (mode === 'nearest') return explainNearest(rounding, reference, placement, result)
  const direction = mode === 'up' ? '+infinity' : '-infinity'
  const movesAway = mode === 'up' ? !placement.negative : placement.negative
  const sign = placement.negative ? 'negative' : 'positive'
  return movesAway
    ? `${capitalize(mode)} moves toward ${direction}. The number is ${sign} and something is dropped, so the magnitude grows by one unit in the last kept digit: ${result}.`
    : `${capitalize(mode)} moves toward ${direction}. The number is ${sign}, so that means toward zero: the kept digits stay: ${result}.`
}

function explainNearest(
  rounding: QuotientRounding,
  reference: QuotientRounding,
  placement: Placement,
  result: string,
): string {
  if (rounding.remainderClass === 'below-half') {
    return `The dropped part is below half, so the kept value is closer: ${result}.`
  }
  if (rounding.remainderClass === 'above-half') {
    return `The dropped part is above half, so the next value away from zero is closer: ${result}.`
  }
  const lastDigit = (reference.floor % BigInt(placement.base)).toString(placement.base)
  const parity = reference.floor % 2n === 0n ? 'even' : 'odd'
  const decision = rounding.incremented
    ? 'so we go to the next value, whose last digit is even'
    : 'so we keep it'
  return `The dropped part is exactly half, a tie. A tie goes to the neighbor whose last digit is even. The last kept digit is ${lastDigit} (${parity}), ${decision}: ${result}.`
}

function capitalize(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`
}

function buildSteps(demo: Omit<RoundDemo, 'steps'>, reference: QuotientRounding): Step[] {
  const unitName = demo.base === 2 ? 'bit' : 'digit'
  return [
    {
      id: 'parse-input',
      title: 'Read the input',
      explanation: `The input is read exactly as a ${demo.format} number, with no floating point.`,
      lines: [
        `input = ${demo.parsedInput}`,
        ...(demo.inputDecimal === null ? [] : [`decimal value = ${demo.inputDecimal}`]),
        demo.countMode === 'frac'
          ? `keep ${demo.digits} ${unitName}s after the point`
          : `keep ${demo.digits} significant ${unitName}s`,
      ],
      values: {
        format: demo.format,
        base: demo.base,
        negative: demo.negative,
        parsedInput: demo.parsedInput,
        digits: demo.digits,
        countMode: demo.countMode,
        quantumExponent: demo.quantumExponent,
      },
    },
    {
      id: 'split',
      title: 'Split into kept and dropped digits',
      explanation:
        'The kept part is the number cut off after the last digit we want, toward zero. The dropped part is everything after it, measured in units of the last kept digit.',
      lines: [
        `kept = ${demo.kept}`,
        `dropped = ${demo.dropped} (in units of the last kept ${unitName})`,
        `last kept ${unitName} = ${demo.lastKeptDigit}`,
        `neighbors: ${demo.lowerNeighbor} (toward zero) and ${demo.upperNeighbor} (away from zero)`,
      ],
      values: {
        kept: demo.kept,
        dropped: demo.dropped,
        droppedDigits: demo.droppedDigits,
        lastKeptDigit: demo.lastKeptDigit,
        lowerNeighbor: demo.lowerNeighbor,
        upperNeighbor: demo.upperNeighbor,
      },
    },
    {
      id: 'compare-half',
      title: 'Compare the dropped part with half',
      explanation:
        'Half of the last kept unit is the halfway point between the two neighbors. The dropped part is below it, exactly on it, or above it.',
      lines: [`the dropped part is ${relationText[demo.relationToHalf]}`],
      values: { relationToHalf: demo.relationToHalf, tie: reference.tie },
    },
    ...roundingModes.map((mode) => buildModeStep(mode, demo)),
  ]
}

function buildModeStep(mode: RoundingMode, demo: Omit<RoundDemo, 'steps'>): Step {
  const outcome = demo.results[mode]
  return {
    id: mode,
    title: `Rule: ${mode}`,
    explanation: outcome.reason,
    lines: [`result = ${outcome.result}`],
    values: {
      mode,
      result: outcome.result,
      chosenNeighbor: outcome.neighbor,
      incremented: outcome.incremented,
      carried: outcome.carried,
      relationToHalf: demo.relationToHalf,
      lastKeptDigit: demo.lastKeptDigit,
      ...(outcome.exactDecimal === null ? {} : { exactDecimal: outcome.exactDecimal }),
    },
  }
}
