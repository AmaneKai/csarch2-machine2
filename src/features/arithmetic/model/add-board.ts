// Bit-strip boards for the addition lesson: builds the rows (operands, sum) drawn at each step.
import { toBinaryField } from '../../../entities/ieee754'
import type { Board, StripRow } from '../../../shared/lib/lesson'
import type { AddBase, AddContext } from './add-context'
import type { Magnitude } from './arithmetic-values'

// Both operands are shown as 24-bit significands (hidden bit included).
const significandWidth = 24

export const signSymbol = (negative: boolean): '+' | '−' => (negative ? '−' : '+')

export const operandBits = (magnitude: Magnitude): string =>
  toBinaryField(magnitude.significand, significandWidth)

const rowFor = (context: AddBase, magnitude: Magnitude, shifted: number): StripRow => {
  const isShifted = magnitude.label === context.align.low.label && context.align.shift > 0
  return {
    label: magnitude.label,
    sign: signSymbol(magnitude.negative),
    exponent: magnitude.exponent + (isShifted ? shifted : 0),
    bits: operandBits(magnitude),
    offset: 1 + (isShifted ? shifted : 0),
  }
}

const baseBoard = (columns: number): Board => ({
  columns,
  rows: [],
  result: null,
  carry: null,
  sweep: 0,
  point: 1,
  windowStart: 1,
})

// Board showing operand A, and operand B shifted right by `shifted` places as the alignment animates.
export const operandsBoard = (context: AddBase, showB: boolean, shifted = 0): Board => {
  const [a, b] = context.operands
  return {
    ...baseBoard(context.align.width + 1),
    rows: [rowFor(context, a, shifted), ...(showB ? [rowFor(context, b, shifted)] : [])],
  }
}

// After the shifted operand is rounded, both operands sit on one 24-bit grid.
const gridRowFor = (context: AddBase, magnitude: Magnitude): StripRow => {
  const { rounding } = context
  if (!rounding) return rowFor(context, magnitude, context.align.shift)
  const isRounded = magnitude.label === rounding.label && rounding.shift > 0
  return {
    label: magnitude.label,
    sign: signSymbol(magnitude.negative),
    exponent: isRounded ? context.align.high.exponent : magnitude.exponent,
    bits: isRounded ? rounding.roundedBits : operandBits(magnitude),
    offset: 1,
  }
}

export const gridOperandsBoard = (context: AddBase): Board => {
  const [a, b] = context.operands
  return {
    ...baseBoard(context.add.columns),
    rows: [gridRowFor(context, a), gridRowFor(context, b)],
  }
}

const sumRow = (context: AddBase, point: number): StripRow => ({
  label: 'Result',
  sign: signSymbol(context.add.resultNegative),
  exponent: context.align.high.exponent + (1 - point),
  bits: toBinaryField(context.add.sum, context.add.columns),
  offset: 0,
})

// Board for the add step. `sweep` is how many columns of the sum have been revealed so far.
export const addBoard = (context: AddBase, sweep: number): Board => ({
  ...gridOperandsBoard(context),
  result: sumRow(context, 1),
  carry: {
    digits: context.add.carries,
    label: context.add.subtracting ? 'borrow' : 'carry',
  },
  sweep,
})

// Board after the sum has been shifted `placesDone` places to put a single 1 before the point.
export const normalizeBoard = (context: AddContext, placesDone: number): Board => {
  const { normalize } = context
  const sign = normalize.direction === 'right' ? -1 : 1
  const point = 1 + sign * placesDone
  const finished = placesDone === normalize.places
  return {
    ...gridOperandsBoard(context),
    result: sumRow(context, point),
    carry: null,
    sweep: context.add.columns,
    point,
    windowStart: finished ? normalize.leadingColumn : 1,
  }
}

// Board before and after rounding the sum to 24 bits.
export const roundedBoard = (context: AddContext, rounded: boolean): Board => {
  const { normalize, roundInfo } = context
  const settled = normalizeBoard(context, normalize.places)
  if (!rounded || settled.result === null) return settled
  return {
    ...settled,
    result: {
      ...settled.result,
      bits: roundInfo.roundedSignificand,
      offset: normalize.leadingColumn,
      exponent: context.finalExponent,
    },
  }
}
