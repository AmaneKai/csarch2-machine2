import { exponentBias, roundToSingle, toDyadic } from '../binary32'
import type { DecodedBinary32, RoundingMode, Step } from '../shared'
import { scaleByPower, toBinaryField } from '../shared'
import type { ComputedOutcome } from './arithmetic-types'
import { buildRoundingStep } from './rounding-step'

const significandWidth = 24
const productWidth = significandWidth * 2
const productLeadingPosition = productWidth - 2

function buildSignStep(left: DecodedBinary32, right: DecodedBinary32, sign: 0 | 1): Step {
  return {
    id: 'sign',
    title: 'Result sign',
    explanation: 'The result is negative when exactly one operand is negative: sign = A XOR B.',
    lines: [`${left.sign} XOR ${right.sign} = ${sign}`],
    values: { aSign: left.sign, bSign: right.sign, resultSign: sign },
  }
}

function buildExponentStep(left: DecodedBinary32, right: DecodedBinary32): Step {
  const sum = left.unbiasedExponent + right.unbiasedExponent
  const biased = sum + exponentBias
  return {
    id: 'exponent-add',
    title: 'Add the exponents',
    explanation:
      'Add the unbiased exponents, then add the bias 127 to get the stored form. A subnormal operand counts as exponent -126. The exponent may still change in the next steps.',
    lines: [
      `${left.unbiasedExponent} + ${right.unbiasedExponent} = ${sum}`,
      `${sum} + ${exponentBias} = ${biased} (before normalizing)`,
    ],
    values: {
      aUnbiasedExponent: left.unbiasedExponent,
      bUnbiasedExponent: right.unbiasedExponent,
      unbiasedExponentSum: sum,
      bias: exponentBias,
      biasedExponent: biased,
    },
  }
}

interface PartialProduct {
  position: number
  multiplierBit: 0 | 1
  partial: bigint
  runningSum: bigint
}

// Shift-and-add multiplication: one shifted copy of the multiplicand for every 1 bit of the multiplier.
function buildPartialProducts(multiplicand: bigint, multiplier: bigint): PartialProduct[] {
  let runningSum = 0n
  return Array.from({ length: significandWidth }, (_unused, position) => {
    const multiplierBit = (multiplier >> BigInt(position)) & 1n
    const partial = multiplierBit === 1n ? multiplicand << BigInt(position) : 0n
    runningSum += partial
    return { position, multiplierBit: multiplierBit === 1n ? 1 : 0, partial, runningSum }
  })
}

function buildMultiplyStep(left: DecodedBinary32, right: DecodedBinary32, product: bigint): Step {
  const leftBits = toBinaryField(left.significand, significandWidth)
  const rightBits = toBinaryField(right.significand, significandWidth)
  const productBits = toBinaryField(product, productWidth)
  const partialProducts = buildPartialProducts(left.significand, right.significand)
  const addedRows = partialProducts.filter((row) => row.multiplierBit === 1)
  return {
    id: 'multiply-significands',
    title: 'Multiply the significands',
    explanation:
      'Multiply the two 24-bit significands (hidden bit included). The product has 48 bits and is exact. It is the sum of one shifted copy of the first significand for every 1 bit of the second significand, from the least significant bit up.',
    lines: [
      `${leftBits} x ${rightBits}`,
      ...addedRows.map(
        (row) =>
          `bit ${row.position} of the multiplier is 1: add ${toBinaryField(row.partial, productWidth)}`,
      ),
      `= ${productBits} (48 bits)`,
    ],
    values: {
      aSignificandBits: leftBits,
      bSignificandBits: rightBits,
      productBits,
      productWidth,
      partialProductCount: addedRows.length,
    },
    table: {
      columns: ['multiplier bit position', 'multiplier bit', 'partial product', 'running sum'],
      rows: partialProducts.map((row) => [
        row.position.toString(),
        row.multiplierBit.toString(),
        toBinaryField(row.partial, productWidth),
        toBinaryField(row.runningSum, productWidth),
      ]),
    },
  }
}

function buildNormalizeStep(
  product: bigint,
  sign: 0 | 1,
  weightExponent: number,
  exponent: number,
  exponentBefore: number,
): Step {
  const exactIntegerBits = product.toString(2)
  const normalizeShift = productLeadingPosition + 1 - exactIntegerBits.length
  return {
    id: 'normalize',
    title: 'Normalize',
    explanation:
      'Two normal significands in [1, 2) multiply to a value in [1, 4), so the product has its leading 1 in bit 47 or bit 46. If it is in bit 47, shift right by 1 and add 1 to the exponent. Subnormal operands can need a left shift.',
    lines: [
      `exact product = ${exactIntegerBits} x 2^${weightExponent}`,
      normalizeShift === 0
        ? 'leading 1 in bit 46: already normalized'
        : `shift ${normalizeShift} place(s)`,
      `unbiased exponent = ${exponent}`,
    ],
    values: {
      exactSign: sign,
      exactIntegerBits,
      exactWeightExponent: weightExponent,
      normalizeShift,
      unbiasedExponent: exponent,
      shiftDirection: normalizeShift === 0 ? 'none' : normalizeShift < 0 ? 'right' : 'left',
      exponentBefore,
      exponentAfter: exponent,
    },
  }
}

// Multiplies two finite values: sign is the XOR, exponents add, the 24-bit significands multiply exactly into 48 bits,
// then the product is normalized and rounded once.
export function multiplyFinite(
  left: DecodedBinary32,
  right: DecodedBinary32,
  mode: RoundingMode,
): ComputedOutcome {
  const sign = left.sign === right.sign ? 0 : 1
  const leftValue = toDyadic(left)
  const rightValue = toDyadic(right)
  const product = leftValue.significand * rightValue.significand
  const weightExponent = leftValue.exponent + rightValue.exponent
  const exponent = weightExponent + product.toString(2).length - 1
  const exact = scaleByPower(product, 1n, 2, weightExponent)
  const encoded = roundToSingle(sign, exact.numerator, exact.denominator, mode)

  return {
    bits: encoded.bits,
    flags: { invalid: false, ...encoded.flags },
    steps: [
      buildSignStep(left, right, sign),
      buildExponentStep(left, right),
      buildMultiplyStep(left, right, product),
      buildNormalizeStep(
        product,
        sign,
        weightExponent,
        exponent,
        left.unbiasedExponent + right.unbiasedExponent,
      ),
      buildRoundingStep(sign, exact.numerator, exact.denominator, mode, encoded),
    ],
  }
}
