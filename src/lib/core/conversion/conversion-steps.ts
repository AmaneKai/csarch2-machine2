import {
  exponentBias,
  formatGroupedBinary,
  formatHex,
  formatNibbleBinary,
  formatSpacedBinary,
  fractionBitCount,
} from '../binary32'
import type { EncodeResult, ExactRational, ParsedDecimal, Step } from '../shared'
import { toBinaryField } from '../shared'
import {
  expandFractionPart,
  expandIntegerPart,
  type FractionExpansion,
  type IntegerExpansion,
} from './positional-expansion'

const minimumNormalExponent = 1 - exponentBias
const significandBitCount = fractionBitCount + 1

type ConversionPath = 'normal' | 'subnormal' | 'overflow' | 'underflow' | 'zero' | 'special'

export function buildConversionSteps(input: ParsedDecimal, encoded: EncodeResult): Step[] {
  if (input.kind !== 'finite') {
    return [
      buildSignStep(encoded.sign, signNote(input)),
      buildSpecialStep(input),
      buildAssembleStep(encoded),
    ]
  }
  const path = choosePath(input.value, encoded)
  const signStep = buildSignStep(
    encoded.sign,
    input.value.negative ? 'negative input' : 'positive input',
  )
  const assembleStep = buildAssembleStep(encoded)
  if (path === 'zero') return [signStep, buildZeroStep(), assembleStep]
  if (path === 'overflow') return [signStep, buildOverflowStep(encoded), assembleStep]
  if (path === 'underflow') return [signStep, buildUnderflowStep(encoded), assembleStep]
  if (path === 'subnormal') return [signStep, buildSubnormalStep(encoded), assembleStep]
  return [signStep, ...buildNormalSteps(input.value, encoded), assembleStep]
}

function signNote(input: Exclude<ParsedDecimal, { kind: 'finite' }>): string {
  if (input.kind === 'nan') return 'NaN has no sign; the quiet NaN used here is positive'
  return input.negative ? 'negative infinity' : 'positive infinity'
}

function choosePath(value: ExactRational, encoded: EncodeResult): ConversionPath {
  if (value.numerator === 0n) return 'zero'
  if (encoded.flags.overflow) return 'overflow'
  if (encoded.kind === 'zero') return 'underflow'
  if (encoded.unbiasedExponent < minimumNormalExponent) return 'subnormal'
  return 'normal'
}

function buildSignStep(sign: 0 | 1, note: string): Step {
  return {
    id: 'sign',
    title: 'Sign bit',
    explanation:
      'The sign bit is 0 for a positive number and 1 for a negative one. Negative zero is negative, so its sign bit is 1.',
    lines: [note, `sign bit = ${sign}`],
    values: { sign, negative: sign === 1 },
  }
}

function buildSpecialStep(input: Exclude<ParsedDecimal, { kind: 'finite' }>): Step {
  const isNan = input.kind === 'nan'
  return {
    id: 'special',
    title: isNan ? 'Special value: NaN' : 'Special value: Infinity',
    explanation: isNan
      ? 'NaN is not a number. Its exponent field is all ones and its fraction is not zero. This project outputs the quiet NaN 0x7FC00000.'
      : 'Infinity has an exponent field of all ones and a fraction of all zeros. No rounding takes place.',
    lines: isNan
      ? ['exponent field = 11111111', 'fraction = 10000000000000000000000 (quiet bit set)']
      : ['exponent field = 11111111', 'fraction = 00000000000000000000000'],
    values: { kind: isNan ? 'nan' : 'inf', exponentField: 255 },
  }
}

function buildZeroStep(): Step {
  return {
    id: 'zero',
    title: 'Special value: zero',
    explanation:
      'Zero has an exponent field of all zeros and a fraction of all zeros. The sign bit tells +0 from -0.',
    lines: ['exponent field = 00000000', 'fraction = 00000000000000000000000'],
    values: { kind: 'zero', exponentField: 0, fraction: 0 },
  }
}

function buildNormalSteps(value: ExactRational, encoded: EncodeResult): Step[] {
  const integer = expandIntegerPart(value.numerator / value.denominator)
  const fraction = expandFractionPart(value.numerator % value.denominator, value.denominator)
  const unbiasedExponent = encoded.unbiasedExponent
  assertTablesAgreeWithExponent(integer, fraction, unbiasedExponent)

  return [
    buildIntegerStep(value, integer),
    buildFractionStep(value, fraction),
    buildNormalizationStep(integer, fraction, unbiasedExponent),
    buildBiasStep(unbiasedExponent),
    buildFractionBitsStep(encoded),
  ]
}

function leadingOneExponent(integer: IntegerExpansion, fraction: FractionExpansion): number | null {
  if (integer.rows.length > 0) return integer.rows.length - 1
  const firstOne = fraction.bits.indexOf('1')
  return firstOne === -1 ? null : -(firstOne + 1)
}

function assertTablesAgreeWithExponent(
  integer: IntegerExpansion,
  fraction: FractionExpansion,
  unbiasedExponent: number,
): void {
  const tableExponent = leadingOneExponent(integer, fraction)
  if (tableExponent !== null && tableExponent !== unbiasedExponent) {
    throw new Error(
      `Internal error: tables give exponent ${tableExponent} but the encoder found ${unbiasedExponent}`,
    )
  }
}

function formatPositional(numerator: bigint, denominator: bigint): string {
  const whole = numerator / denominator
  const remainder = numerator % denominator
  const denominatorText = denominator.toString()
  if (!/^10*$/.test(denominatorText)) return `${numerator}/${denominator}`

  const digits = remainder
    .toString()
    .padStart(denominatorText.length - 1, '0')
    .replace(/0+$/, '')
  return `${whole}.${digits === '' ? '0' : digits}`
}

function buildIntegerStep(value: ExactRational, expansion: IntegerExpansion): Step {
  const integer = value.numerator / value.denominator
  const rows = expansion.rows.map((row) => [
    row.number.toString(),
    row.quotient.toString(),
    row.remainder.toString(),
  ])
  const lines =
    rows.length === 0
      ? ['integer part = 0, so its binary is 0']
      : [
          `integer part = ${integer}`,
          ...expansion.rows.map(
            (row) => `${row.number} / 2 = ${row.quotient} remainder ${row.remainder}`,
          ),
          `read the remainders from the last row to the first: ${expansion.bits}`,
        ]
  return {
    id: 'integer-division',
    title: 'Integer part: repeated division by 2',
    explanation:
      'Divide the integer part by 2 until the quotient is 0. The remainders, read from the last division to the first, are the binary digits.',
    lines,
    values: { integerPart: integer.toString(), integerBits: expansion.bits, rowCount: rows.length },
    table: { columns: ['number', 'quotient', 'remainder'], rows },
  }
}

function buildFractionStep(value: ExactRational, expansion: FractionExpansion): Step {
  const reachedZero = expansion.stoppedBecause === 'fraction-reached-zero'
  const rows = expansion.rows.map((row) => [
    formatPositional(row.numerator, value.denominator),
    formatPositional(row.product, value.denominator),
    row.bit.toString(),
  ])
  const stopLine = reachedZero
    ? 'The fraction reached 0, so the binary fraction is exact.'
    : `Stopped after ${expansion.rows.length} bits because the fraction did not reach 0. The final rounding uses the exact value, not this table.`
  return {
    id: 'fraction-multiplication',
    title: 'Fraction part: repeated multiplication by 2',
    explanation:
      'Multiply the fraction by 2. The whole part of the product (0 or 1) is the next binary digit. Keep only the fractional part and repeat.',
    lines: [
      `fraction part = ${formatPositional(value.numerator % value.denominator, value.denominator)}`,
      ...expansion.rows.map(
        (row, index) => `${rows[index][0]} x 2 = ${rows[index][1]} -> bit ${row.bit}`,
      ),
      `fraction bits = ${expansion.bits === '' ? '(none)' : expansion.bits}`,
      stopLine,
    ],
    values: {
      fractionBits: expansion.bits,
      rowCount: rows.length,
      stoppedBecause: expansion.stoppedBecause,
      bitLimit: 64,
    },
    table: { columns: ['fraction', 'product', 'bit'], rows },
  }
}

function buildNormalizationStep(
  integer: IntegerExpansion,
  fraction: FractionExpansion,
  unbiasedExponent: number,
): Step {
  const binaryString = `${integer.bits}.${fraction.bits === '' ? '0' : fraction.bits}`
  const leadingOneFound = leadingOneExponent(integer, fraction) !== null
  const direction = unbiasedExponent >= 0 ? 'left' : 'right'
  return {
    id: 'normalization',
    title: 'Normalize',
    explanation:
      'Move the binary point until exactly one 1 is left of it. The number of places moved is the unbiased exponent e: positive when the point moves left, negative when it moves right.',
    lines: [
      `binary value = ${binaryString}`,
      `move the point ${Math.abs(unbiasedExponent)} places to the ${direction}: 1.xxx x 2^${unbiasedExponent}`,
      `unbiased exponent e = ${unbiasedExponent}`,
      ...(leadingOneFound
        ? []
        : ['The leading 1 is beyond the 64-bit fraction table; e comes from the exact value.']),
    ],
    values: {
      binaryString,
      pointShift: unbiasedExponent,
      unbiasedExponent,
      leadingOneInTable: leadingOneFound,
    },
  }
}

function buildBiasStep(unbiasedExponent: number): Step {
  const biasedExponent = unbiasedExponent + exponentBias
  const exponentBits = toBinaryField(biasedExponent, 8)
  return {
    id: 'bias',
    title: 'Add the bias',
    explanation:
      'The stored exponent is the unbiased exponent plus 127, so it is never negative. Write it as 8 bits.',
    lines: [
      `${unbiasedExponent} + ${exponentBias} = ${biasedExponent}`,
      `exponent field = ${exponentBits}`,
    ],
    values: { unbiasedExponent, bias: exponentBias, biasedExponent, exponentBits },
  }
}

function buildFractionBitsStep(encoded: EncodeResult): Step {
  const keptFractionBits = encoded.keptBits.slice(1)
  const roundedFractionBits = toBinaryField(encoded.fraction, fractionBitCount)
  const preRoundBiased = encoded.unbiasedExponent + exponentBias
  const carriedIntoExponent = encoded.exponentField !== preRoundBiased
  const dropped = `0.${encoded.droppedBits}${encoded.droppedBitsTruncated ? '...' : ''}`
  return {
    id: 'fraction-bits',
    title: 'Fraction bits and rounding',
    explanation:
      'Drop the hidden leading 1 and keep 23 bits, padding with zeros if there are fewer. If bits are left over, the rounding mode decides between the two nearest values.',
    lines: [
      `significand = ${encoded.keptBits[0]}.${keptFractionBits} (hidden bit ${encoded.keptBits[0]} removed, padded to ${fractionBitCount} bits)`,
      `kept bits = ${keptFractionBits}`,
      `dropped bits = ${dropped}`,
      `rounding (${encoded.mode}): dropped part is ${encoded.remainderClass}, tie = ${encoded.tie}`,
      encoded.incremented
        ? 'decision: round away from zero (kept bits + 1)'
        : 'decision: keep the kept bits',
      `fraction after rounding = ${roundedFractionBits}`,
      ...(carriedIntoExponent
        ? ['The rounding carried into the exponent: the fraction became all zeros and e grew by 1.']
        : []),
    ],
    values: {
      mode: encoded.mode,
      hiddenBit: Number(encoded.keptBits[0]),
      keptBits: encoded.keptBits,
      keptFractionBits,
      droppedBits: encoded.droppedBits,
      droppedBitsTruncated: encoded.droppedBitsTruncated,
      remainderClass: encoded.remainderClass,
      tie: encoded.tie,
      increment: encoded.incremented,
      roundedFractionBits,
      carriedIntoExponent,
    },
  }
}

function buildSubnormalStep(encoded: EncodeResult): Step {
  const roundedFractionBits = toBinaryField(encoded.fraction, fractionBitCount)
  const becameNormal = encoded.kind === 'normal'
  return {
    id: 'subnormal',
    title: 'Subnormal number',
    explanation:
      'The value is below 2^-126, the smallest normal number. The exponent field is 00000000 and there is no hidden 1: the fraction counts multiples of 2^-149, so precision shrinks as the value gets smaller.',
    lines: [
      `e = ${encoded.unbiasedExponent} is below ${minimumNormalExponent}`,
      'exponent field = 00000000, value = 0.fraction x 2^-126',
      `kept bits (multiples of 2^-149) = ${encoded.keptBits}`,
      `dropped bits = 0.${encoded.droppedBits}${encoded.droppedBitsTruncated ? '...' : ''}`,
      `rounding (${encoded.mode}): dropped part is ${encoded.remainderClass}, tie = ${encoded.tie}`,
      `fraction after rounding = ${roundedFractionBits}`,
      ...(becameNormal
        ? ['Rounding reached 2^-126, so the result is the smallest normal number.']
        : []),
    ],
    values: {
      mode: encoded.mode,
      unbiasedExponent: encoded.unbiasedExponent,
      fixedExponent: minimumNormalExponent,
      quantumExponent: encoded.quantumExponent,
      exponentField: encoded.exponentField,
      keptBits: encoded.keptBits,
      droppedBits: encoded.droppedBits,
      droppedBitsTruncated: encoded.droppedBitsTruncated,
      remainderClass: encoded.remainderClass,
      tie: encoded.tie,
      increment: encoded.incremented,
      roundedFractionBits,
      becameNormal,
    },
  }
}

function buildOverflowStep(encoded: EncodeResult): Step {
  const reachedInfinity = encoded.kind === 'inf'
  return {
    id: 'overflow',
    title: 'Overflow',
    explanation:
      'The value is too large for binary32. Rounding to nearest gives Infinity. Rounding toward zero gives the largest finite value. Up gives Infinity for positive numbers and the largest finite value for negative ones. Down is the mirror of up.',
    lines: [
      `largest finite value = 0x7F7FFFFF, e = ${encoded.unbiasedExponent} is above 127`,
      `mode ${encoded.mode} gives ${reachedInfinity ? 'Infinity' : 'the largest finite value'}`,
    ],
    values: {
      mode: encoded.mode,
      unbiasedExponent: encoded.unbiasedExponent,
      maximumExponent: 127,
      result: reachedInfinity ? 'infinity' : 'largest-finite',
    },
  }
}

function buildUnderflowStep(encoded: EncodeResult): Step {
  return {
    id: 'underflow',
    title: 'Underflow to zero',
    explanation:
      'The value is smaller than the smallest subnormal, 2^-149, and the mode rounded it to zero. The sign is kept.',
    lines: [
      `e = ${encoded.unbiasedExponent}, smallest subnormal = 2^-149`,
      `mode ${encoded.mode}: dropped part is ${encoded.remainderClass}, tie = ${encoded.tie}`,
      `result = ${encoded.sign === 1 ? '-0' : '+0'}`,
    ],
    values: {
      mode: encoded.mode,
      unbiasedExponent: encoded.unbiasedExponent,
      remainderClass: encoded.remainderClass,
      tie: encoded.tie,
      increment: encoded.incremented,
    },
  }
}

function buildAssembleStep(encoded: EncodeResult): Step {
  const exponentBits = toBinaryField(encoded.exponentField, 8)
  const fractionBits = toBinaryField(encoded.fraction, fractionBitCount)
  const spacedBinary = formatSpacedBinary(encoded.bits)
  const groupedBinary = formatGroupedBinary(encoded.bits)
  const nibbleBinary = formatNibbleBinary(encoded.bits)
  const hex = formatHex(encoded.bits)
  return {
    id: 'assemble',
    title: 'Assemble the result',
    explanation: 'Put the sign bit, the 8 exponent bits and the 23 fraction bits side by side.',
    lines: [
      `sign = ${encoded.sign}`,
      `exponent = ${exponentBits}`,
      `fraction = ${fractionBits}`,
      `binary = ${spacedBinary}`,
      `grouped by 4 = ${groupedBinary}`,
      `hex = ${hex}`,
    ],
    values: {
      sign: encoded.sign,
      exponentField: encoded.exponentField,
      biasedExponent: encoded.exponentField,
      exponentBits,
      fractionBits,
      bits: encoded.bits,
      spacedBinary,
      groupedBinary,
      nibbleBinary,
      hex,
      kind: encoded.kind,
      significandBitCount,
    },
  }
}
