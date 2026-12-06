// Bit-strip boards for the multiplication lesson: operands, partial products and the 48-bit product.
import { toBinaryField } from '../../../entities/ieee754'
import type { Board, StripRow } from '../../../shared/lib/lesson'
import { type Magnitude, productWidth } from './arithmetic-values'
import type { MultiplyContext } from './multiply-context'

const significandWidth = 24
export const shownPartialRows = 3

const signSymbol = (negative: boolean): '+' | '−' => (negative ? '−' : '+')

const operandRow = (magnitude: Magnitude): StripRow => ({
  label: magnitude.label,
  sign: signSymbol(magnitude.negative),
  exponent: magnitude.exponent,
  bits: toBinaryField(magnitude.significand, significandWidth),
  offset: significandWidth,
})

const baseBoard = (): Board => ({
  columns: productWidth,
  rows: [],
  result: null,
  carry: null,
  sweep: 0,
  point: 1,
  gridPoint: null,
  windowStart: 1,
})

export const multiplyOperandsBoard = (context: MultiplyContext, showB: boolean): Board => {
  const [a, b] = context.operands
  return { ...baseBoard(), rows: [operandRow(a), ...(showB ? [operandRow(b)] : [])] }
}

const partialRow = (context: MultiplyContext, index: number): StripRow => {
  const partial = context.trace.addedRows[index]
  return {
    label: `row ${index + 1}`,
    sign: '',
    exponent: null,
    bits: toBinaryField(context.operands[0].significand, significandWidth),
    offset: significandWidth - partial.position,
  }
}

export const partialsBoard = (context: MultiplyContext, shown: number): Board => ({
  ...multiplyOperandsBoard(context, true),
  rows: [
    ...multiplyOperandsBoard(context, true).rows,
    ...Array.from(
      { length: Math.min(shown, shownPartialRows, context.trace.addedRows.length) },
      (_, index) => partialRow(context, index),
    ),
  ],
})

const productRow = (context: MultiplyContext, point: number): StripRow => ({
  label: 'Result',
  sign: signSymbol(context.trace.negative),
  exponent: context.operands[0].exponent + context.operands[1].exponent + (1 - point),
  bits: toBinaryField(context.trace.product, productWidth),
  offset: 0,
})

export const productBoard = (context: MultiplyContext, sweep: number): Board => ({
  ...partialsBoard(context, shownPartialRows),
  result: productRow(context, 1),
  sweep,
})

export const normalizeProductBoard = (context: MultiplyContext, done: number): Board => {
  const { trace } = context
  const sign = trace.direction === 'right' ? -1 : 1
  const point = 1 + sign * done
  return {
    ...multiplyOperandsBoard(context, true),
    result: productRow(context, point),
    sweep: productWidth,
    point,
    windowStart: done === trace.places ? trace.leadingColumn : 1,
  }
}
