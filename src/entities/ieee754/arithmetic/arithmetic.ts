import {
  decodeBits,
  formatExactDecimal,
  formatGroupedBinary,
  formatHex,
  formatNibbleBinary,
  formatShortestDecimal,
  formatSpacedBinary,
} from '../binary32'
import { encodeDecimalText } from '../conversion'
import { parseHex32 } from '../parsing'
import type { RoundingMode, Step } from '../shared'
import { assertRoundingMode, fail, type Result, succeed } from '../shared'
import { addFinite } from './add-binary32'
import {
  buildCheckSpecialStep,
  buildConversionStep,
  buildDecodeStep,
  buildResultStep,
  buildSubnormalOperandsStep,
} from './arithmetic-common-steps'
import { findAddSpecialCase, findMultiplySpecialCase } from './arithmetic-special-cases'
import type {
  AdditionMethod,
  ArithmeticOperation,
  ArithmeticResult,
  ComputedOutcome,
  ConvertedOperand,
  OperandFormat,
  OperandInput,
  OperandLabel,
} from './arithmetic-types'
import { multiplyFinite } from './multiply-binary32'

interface ReadOperand {
  operand: ConvertedOperand
  conversionStep: Step | null
}

function assertOperation(operation: string): asserts operation is ArithmeticOperation {
  if (operation !== 'add' && operation !== 'mul') {
    throw new Error(`Unknown operation "${operation}". Use add or mul.`)
  }
}

function assertAdditionMethod(method: string): asserts method is AdditionMethod {
  if (method !== 'no-grs' && method !== 'exact') {
    throw new Error(`Unknown addition method "${method}". Use no-grs or exact.`)
  }
}

function assertOperandFormat(format: string): asserts format is OperandFormat {
  if (format !== 'decimal' && format !== 'hex') {
    throw new Error(`Unknown operand format "${format}". Use decimal or hex.`)
  }
}

function describeOperand(
  label: OperandLabel,
  input: OperandInput,
  bits: number,
  conversion: Pick<ConvertedOperand, 'conversionExact' | 'conversionFlags'>,
): ConvertedOperand {
  const decoded = decodeBits(bits)
  return {
    label,
    format: input.format,
    text: input.text,
    bits,
    hex: formatHex(bits),
    spacedBinary: formatSpacedBinary(bits),
    exactDecimal: formatExactDecimal(bits),
    kind: decoded.kind,
    decoded,
    ...conversion,
  }
}

// Reads one operand from decimal (rounded to binary32 first) or from 8 hex digits (used as is).
function readOperand(
  label: OperandLabel,
  input: OperandInput,
  mode: RoundingMode,
): Result<ReadOperand> {
  assertOperandFormat(input.format)

  if (input.format === 'hex') {
    const parsed = parseHex32(input.text)
    if (!parsed.ok) return fail(`Operand ${label}: ${parsed.error}`)
    const conversion = { conversionExact: null, conversionFlags: null }
    return succeed({
      operand: describeOperand(label, input, parsed.value, conversion),
      conversionStep: null,
    })
  }

  const encoded = encodeDecimalText(input.text, mode)
  if (!encoded.ok) return fail(`Operand ${label}: ${encoded.error}`)
  const conversion = {
    conversionExact: !encoded.value.flags.inexact,
    conversionFlags: encoded.value.flags,
  }
  const operand = describeOperand(label, input, encoded.value.bits, conversion)
  return succeed({ operand, conversionStep: buildConversionStep(operand, encoded.value) })
}

function computeFinite(
  operation: ArithmeticOperation,
  left: ConvertedOperand,
  right: ConvertedOperand,
  mode: RoundingMode,
  method: AdditionMethod,
): ComputedOutcome {
  if (operation === 'add') return addFinite(left.decoded, right.decoded, mode, method)
  return multiplyFinite(left.decoded, right.decoded, mode)
}

// Entry point for addition and multiplication.
// Order: validate, read both operands, handle special cases (NaN, Infinity, zero), otherwise compute the finite result.
// Every stage appends its explanation to the step list shown to the user.
export function arithmetic(
  a: OperandInput,
  b: OperandInput,
  operation: ArithmeticOperation,
  mode: RoundingMode = 'nearest',
  method: AdditionMethod = 'no-grs',
): Result<ArithmeticResult> {
  assertOperation(operation)
  assertRoundingMode(mode)
  assertAdditionMethod(method)

  const readLeft = readOperand('A', a, mode)
  if (!readLeft.ok) return readLeft
  const readRight = readOperand('B', b, mode)
  if (!readRight.ok) return readRight

  const left = readLeft.value.operand
  const right = readRight.value.operand
  const special =
    operation === 'add'
      ? findAddSpecialCase(left.decoded, right.decoded, mode)
      : findMultiplySpecialCase(left.decoded, right.decoded)

  const introduction = [
    readLeft.value.conversionStep,
    readRight.value.conversionStep,
    buildDecodeStep(left.decoded, right.decoded),
    buildSubnormalOperandsStep(left.decoded, right.decoded),
    buildCheckSpecialStep(left.decoded, right.decoded, special?.id ?? null),
  ].filter((step): step is Step => step !== null)

  const outcome: ComputedOutcome = special
    ? { bits: special.bits, flags: special.flags, steps: [special.step] }
    : computeFinite(operation, left, right, mode, method)
  const finalBits = outcome.bits
  const decodedResult = decodeBits(finalBits)

  return succeed({
    bits: finalBits,
    spacedBinary: formatSpacedBinary(finalBits),
    groupedBinary: formatGroupedBinary(finalBits),
    nibbleBinary: formatNibbleBinary(finalBits),
    hex: formatHex(finalBits),
    exactDecimal: formatExactDecimal(finalBits),
    shortestDecimal: formatShortestDecimal(finalBits),
    kind: decodedResult.kind,
    flags: outcome.flags,
    operation,
    mode,
    method,
    operands: [left, right],
    steps: [...introduction, ...outcome.steps, buildResultStep(finalBits, outcome.flags)],
  })
}
