import {
  formatExactDecimal,
  formatGroupedBinary,
  formatHex,
  formatNibbleBinary,
  formatShortestDecimal,
  formatSpacedBinary,
} from '../binary32'
import type { DecodedBinary32, EncodeResult, Step, StepValue } from '../shared'
import { toBinaryField } from '../shared'
import type { ArithmeticFlags, ConvertedOperand } from './arithmetic-types'

const significandWidth = 24
const fractionWidth = 23

function describeSignificand(decoded: DecodedBinary32): string {
  const fractionBits = toBinaryField(decoded.fraction, fractionWidth)
  if (decoded.kind === 'normal') return `1.${fractionBits}`
  if (decoded.kind === 'subnormal') return `0.${fractionBits}`
  return decoded.kind === 'zero' ? '0' : 'none'
}

function decodedValues(prefix: string, decoded: DecodedBinary32): Record<string, StepValue> {
  return {
    [`${prefix}Sign`]: decoded.sign,
    [`${prefix}ExponentField`]: decoded.exponentField,
    [`${prefix}Fraction`]: decoded.fraction,
    [`${prefix}Class`]: decoded.kind,
    [`${prefix}SignificandBits`]: toBinaryField(decoded.significand, significandWidth),
    [`${prefix}UnbiasedExponent`]: decoded.unbiasedExponent,
  }
}

export function buildConversionStep(operand: ConvertedOperand, encoded: EncodeResult): Step {
  const exact = !encoded.flags.inexact
  return {
    id: `convert-${operand.label.toLowerCase()}`,
    title: `Convert operand ${operand.label} to binary32`,
    explanation:
      'A decimal operand is first converted to binary32 with the chosen rounding mode. If the decimal value is not representable, the operand is rounded and the calculation continues with the rounded value.',
    lines: [
      `${operand.text} -> ${operand.hex} (${operand.spacedBinary})`,
      exact
        ? 'the conversion is exact'
        : `the conversion is rounded (${encoded.mode}): the operand is really ${operand.exactDecimal}`,
    ],
    values: {
      operand: operand.label,
      text: operand.text,
      bits: operand.bits,
      hex: operand.hex,
      exact,
      mode: encoded.mode,
      keptBits: encoded.keptBits,
      droppedBits: encoded.droppedBits,
      tie: encoded.tie,
      increment: encoded.incremented,
      overflow: encoded.flags.overflow,
      underflow: encoded.flags.underflow,
      exactDecimal: operand.exactDecimal,
    },
  }
}

export function buildDecodeStep(left: DecodedBinary32, right: DecodedBinary32): Step {
  const rowFor = (label: string, decoded: DecodedBinary32) => [
    label,
    decoded.sign.toString(),
    toBinaryField(decoded.exponentField, 8),
    toBinaryField(decoded.fraction, fractionWidth),
    decoded.kind,
    describeSignificand(decoded),
    decoded.kind === 'inf' || decoded.kind === 'nan' ? 'none' : decoded.unbiasedExponent.toString(),
  ]
  return {
    id: 'decode',
    title: 'Decode both operands',
    explanation:
      'Split each operand into sign, exponent field and fraction. A normal number has a hidden leading 1 and exponent = field - 127. A subnormal has no hidden 1 and an effective exponent of -126.',
    lines: [
      `A = ${formatHex(left.bits)}: sign ${left.sign}, ${left.kind}`,
      `B = ${formatHex(right.bits)}: sign ${right.sign}, ${right.kind}`,
    ],
    values: { ...decodedValues('a', left), ...decodedValues('b', right) },
    table: {
      columns: [
        'operand',
        'sign',
        'exponent field',
        'fraction',
        'class',
        'significand',
        'unbiased exponent',
      ],
      rows: [rowFor('A', left), rowFor('B', right)],
    },
  }
}

export function buildSubnormalOperandsStep(
  left: DecodedBinary32,
  right: DecodedBinary32,
): Step | null {
  const subnormalLabels = [
    ...(left.kind === 'subnormal' ? ['A'] : []),
    ...(right.kind === 'subnormal' ? ['B'] : []),
  ]
  if (subnormalLabels.length === 0) return null
  return {
    id: 'subnormal-operands',
    title: 'Subnormal operands',
    explanation:
      'A subnormal has an exponent field of 00000000 and no hidden 1. It is treated as 0.fraction x 2^-126, so its effective exponent is -126, the same as the smallest normal number.',
    lines: [`subnormal operand(s): ${subnormalLabels.join(', ')}`, 'effective exponent = -126'],
    values: {
      aSubnormal: left.kind === 'subnormal',
      bSubnormal: right.kind === 'subnormal',
      effectiveExponent: -126,
    },
  }
}

export function buildCheckSpecialStep(
  left: DecodedBinary32,
  right: DecodedBinary32,
  caseId: string | null,
): Step {
  const anyKind = (kind: string) => left.kind === kind || right.kind === kind
  return {
    id: 'check-special',
    title: 'Check special cases',
    explanation:
      'NaN, Infinity and zero operands do not follow the normal procedure, so they are handled first.',
    lines: [
      `NaN operand: ${anyKind('nan') ? 'yes' : 'no'}`,
      `Infinity operand: ${anyKind('inf') ? 'yes' : 'no'}`,
      `zero operand: ${anyKind('zero') ? 'yes' : 'no'}`,
      caseId === null
        ? 'no special case: continue with the normal steps'
        : `special case: ${caseId}`,
    ],
    values: {
      specialCase: caseId ?? 'none',
      aClass: left.kind,
      bClass: right.kind,
      hasNaN: anyKind('nan'),
      hasInfinity: anyKind('inf'),
      hasZero: anyKind('zero'),
    },
  }
}

export function buildResultStep(bits: number, flags: ArithmeticFlags): Step {
  const hex = formatHex(bits)
  const spacedBinary = formatSpacedBinary(bits)
  const groupedBinary = formatGroupedBinary(bits)
  const nibbleBinary = formatNibbleBinary(bits)
  const exactDecimal = formatExactDecimal(bits)
  const shortestDecimal = formatShortestDecimal(bits)
  return {
    id: 'result',
    title: 'Final result',
    explanation: 'The rounded result in binary32, with its value in decimal.',
    lines: [
      `binary = ${spacedBinary}`,
      `grouped by 4 = ${groupedBinary}`,
      `hex = ${hex}`,
      `exact decimal = ${exactDecimal}`,
      `shortest decimal = ${shortestDecimal}`,
      `flags: invalid=${flags.invalid} overflow=${flags.overflow} underflow=${flags.underflow} inexact=${flags.inexact}`,
    ],
    values: {
      bits,
      hex,
      spacedBinary,
      groupedBinary,
      nibbleBinary,
      exactDecimal,
      shortestDecimal,
      invalid: flags.invalid,
      overflow: flags.overflow,
      underflow: flags.underflow,
      inexact: flags.inexact,
    },
  }
}
