import {
  composeBits,
  formatHex,
  fractionBitCount,
  infinityWithSign,
  maximumExponentField,
  quietNaN,
} from '../binary32'
import type { DecodedBinary32, RoundingMode, Step } from '../shared'
import { type ArithmeticFlags, noArithmeticFlags, type SpecialOutcome } from './arithmetic-types'

const invalidFlags: ArithmeticFlags = { ...noArithmeticFlags, invalid: true }

function buildSpecialStep(
  id: string,
  title: string,
  explanation: string,
  line: string,
  bits: number,
  flags: ArithmeticFlags,
): SpecialOutcome {
  const step: Step = {
    id,
    title,
    explanation,
    lines: [line, `result = ${formatHex(bits)}${flags.invalid ? ' (invalid operation)' : ''}`],
    values: {
      specialCase: id,
      resultBits: bits,
      resultHex: formatHex(bits),
      invalid: flags.invalid,
    },
  }
  return { id, bits, flags, step }
}

function invalidOperationOutcome(id: string, explanation: string, line: string): SpecialOutcome {
  return buildSpecialStep(id, 'Special case: NaN', explanation, line, quietNaN(), invalidFlags)
}

function zeroSignFor(mode: RoundingMode): 0 | 1 {
  return mode === 'down' ? 1 : 0
}

function describeSign(sign: 0 | 1): string {
  return sign === 1 ? '-' : '+'
}

function isInfinity(decoded: DecodedBinary32): boolean {
  return decoded.kind === 'inf'
}

function isSignallingNan(decoded: DecodedBinary32): boolean {
  return decoded.kind === 'nan' && decoded.fraction < 2 ** (fractionBitCount - 1)
}

// Any NaN operand gives the quiet NaN. A signalling NaN also raises the invalid flag.
function propagateNan(left: DecodedBinary32, right: DecodedBinary32): SpecialOutcome {
  const signalling = isSignallingNan(left) || isSignallingNan(right)
  const flags = signalling ? invalidFlags : noArithmeticFlags
  return buildSpecialStep(
    'special-nan',
    'Special case: NaN operand',
    signalling
      ? 'Any operation with a NaN operand gives NaN. A signalling NaN (its significand starts with 01) also signals the invalid operation exception, so the invalid flag is set. The result is the quiet NaN 0x7FC00000.'
      : 'Any operation with a NaN operand gives NaN. A quiet NaN (its significand starts with 1) is simply propagated. This project outputs the quiet NaN 0x7FC00000.',
    signalling ? 'at least one operand is a signalling NaN' : 'at least one operand is a quiet NaN',
    quietNaN(),
    flags,
  )
}

// Special cases for addition, checked before any bit arithmetic: NaN, Infinity, then zero.
export function findAddSpecialCase(
  left: DecodedBinary32,
  right: DecodedBinary32,
  mode: RoundingMode,
): SpecialOutcome | null {
  if (left.kind === 'nan' || right.kind === 'nan') return propagateNan(left, right)
  if (isInfinity(left) || isInfinity(right)) return addWithInfinity(left, right)
  if (left.kind === 'zero' || right.kind === 'zero') return addWithZero(left, right, mode)
  return null
}

function addWithInfinity(left: DecodedBinary32, right: DecodedBinary32): SpecialOutcome {
  if (isInfinity(left) && isInfinity(right) && left.sign !== right.sign) {
    return invalidOperationOutcome(
      'special-invalid',
      'Infinity plus negative Infinity has no meaningful value, so the result is NaN and the invalid flag is set.',
      'Infinity + (-Infinity)',
    )
  }
  const infinity = isInfinity(left) ? left : right
  return buildSpecialStep(
    'special-infinity',
    'Special case: Infinity',
    'Infinity plus a finite number, or plus an Infinity of the same sign, stays that Infinity. No rounding takes place.',
    `${describeSign(infinity.sign)}Infinity absorbs the other operand`,
    infinityWithSign(infinity.sign),
    noArithmeticFlags,
  )
}

// Two zeros: same signs keep the sign; +0 plus -0 is +0, except -0 when rounding down.
function zeroSumSign(left: DecodedBinary32, right: DecodedBinary32, mode: RoundingMode): 0 | 1 {
  if (left.sign === right.sign) return left.sign
  return zeroSignFor(mode)
}

function addWithZero(
  left: DecodedBinary32,
  right: DecodedBinary32,
  mode: RoundingMode,
): SpecialOutcome {
  if (left.kind !== 'zero' || right.kind !== 'zero') {
    const other = left.kind === 'zero' ? right : left
    return buildSpecialStep(
      'special-zero',
      'Special case: a zero operand',
      'Adding zero gives the other operand exactly, with no rounding.',
      '0 + x = x',
      other.bits,
      noArithmeticFlags,
    )
  }
  const sign = zeroSumSign(left, right, mode)
  return buildSpecialStep(
    'special-zero',
    'Special case: two zero operands',
    'Two zeros of the same sign keep that sign. +0 plus -0 gives +0, except when rounding down, where it gives -0.',
    `${describeSign(left.sign)}0 + ${describeSign(right.sign)}0`,
    composeBits(sign, 0, 0),
    noArithmeticFlags,
  )
}

// Special cases for multiplication: NaN, then Infinity (Infinity x 0 is invalid), then zero.
export function findMultiplySpecialCase(
  left: DecodedBinary32,
  right: DecodedBinary32,
): SpecialOutcome | null {
  if (left.kind === 'nan' || right.kind === 'nan') return propagateNan(left, right)
  const sign = left.sign === right.sign ? 0 : 1
  if (isInfinity(left) || isInfinity(right)) return multiplyWithInfinity(left, right, sign)
  if (left.kind === 'zero' || right.kind === 'zero') {
    return buildSpecialStep(
      'special-zero',
      'Special case: a zero operand',
      'Zero times a finite number is zero. Its sign is the XOR of the operand signs.',
      `sign = ${left.sign} XOR ${right.sign} = ${sign}`,
      composeBits(sign, 0, 0),
      noArithmeticFlags,
    )
  }
  return null
}

function multiplyWithInfinity(
  left: DecodedBinary32,
  right: DecodedBinary32,
  sign: 0 | 1,
): SpecialOutcome {
  if (left.kind === 'zero' || right.kind === 'zero') {
    return invalidOperationOutcome(
      'special-invalid',
      'Infinity times zero has no meaningful value, so the result is NaN and the invalid flag is set.',
      'Infinity x 0',
    )
  }
  return buildSpecialStep(
    'special-infinity',
    'Special case: Infinity',
    'Infinity times a non-zero number is Infinity. Its sign is the XOR of the operand signs.',
    `sign = ${left.sign} XOR ${right.sign} = ${sign}`,
    composeBits(sign, maximumExponentField, 0),
    noArithmeticFlags,
  )
}
