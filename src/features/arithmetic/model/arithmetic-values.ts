// Plain data traces of the arithmetic (alignment, sum, normalize, partial products) used to draw the lessons.
// They are cross-checked against the engine in `entities/ieee754`.
import {
  type DecodedBinary32,
  type RemainderClass,
  type RoundingMode,
  roundQuotient,
  toBinaryField,
} from '../../../entities/ieee754'

export const significandBits = 24

export type OperandLabel = 'A' | 'B'

export type Magnitude = {
  label: OperandLabel
  negative: boolean
  significand: bigint
  exponent: number
  hidden: 0 | 1
}

export type AlignTrace = {
  high: Magnitude
  low: Magnitude
  shift: number
  width: number
  highAligned: bigint
  lowAligned: bigint
  gridExponent: number
}

export type AddTrace = {
  subtracting: boolean
  resultNegative: boolean
  topLabel: OperandLabel
  bottomLabel: OperandLabel
  top: bigint
  bottom: bigint
  sum: bigint
  columns: number
  carries: string
}

export type NormalizeTrace = {
  length: number
  shift: number
  direction: 'left' | 'right' | 'none'
  places: number
  leadingColumn: number
  exponent: number
}

export const operandOf = (label: OperandLabel, decoded: DecodedBinary32): Magnitude => {
  if (decoded.kind !== 'normal' && decoded.kind !== 'subnormal') {
    throw new Error(`Operand ${label} is not a finite non-zero number.`)
  }
  return {
    label,
    negative: decoded.sign === 1,
    significand: decoded.significand,
    exponent: decoded.unbiasedExponent,
    hidden: decoded.kind === 'normal' ? 1 : 0,
  }
}

// Orders the operands by exponent and works out the right shift for the smaller one.
export const alignTrace = (a: Magnitude, b: Magnitude): AlignTrace => {
  const [high, low] = a.exponent >= b.exponent ? [a, b] : [b, a]
  const shift = high.exponent - low.exponent
  return {
    high,
    low,
    shift,
    width: significandBits + shift,
    highAligned: high.significand << BigInt(shift),
    lowAligned: low.significand,
    gridExponent: low.exponent - (significandBits - 1),
  }
}

export type OperandRounding = {
  mode: RoundingMode
  label: OperandLabel
  shift: number
  kept: string
  dropped: string
  roundedBits: string
  chosen: bigint
  remainderClass: RemainderClass
  tie: boolean
  incremented: boolean
  inexact: boolean
}

export type RoundedAlignment = { rounding: OperandRounding; grid: AlignTrace }

// The spec machine keeps only 24 bits: no guard, round or sticky bits. The bits that fall off
// the shifted operand are rounded away with the mode, and the sum is built on a 24-bit grid.
export const roundShiftedOperand = (trace: AlignTrace, mode: RoundingMode): RoundedAlignment => {
  const { high, low, shift } = trace
  const rounded = roundQuotient(low.significand, 1n << BigInt(shift), low.negative, mode)
  const lowBits = toBinaryField(low.significand, significandBits + shift)
  const rounding: OperandRounding = {
    mode,
    label: low.label,
    shift,
    kept: toBinaryField(low.significand >> BigInt(shift), significandBits),
    dropped: lowBits.slice(significandBits),
    roundedBits: toBinaryField(rounded.chosen, significandBits),
    chosen: rounded.chosen,
    remainderClass: rounded.remainderClass,
    tie: rounded.tie,
    incremented: rounded.incremented,
    inexact: rounded.remainderClass !== 'exact',
  }
  const roundedLow: Magnitude = { ...low, significand: rounded.chosen, exponent: high.exponent }
  return {
    rounding,
    grid: {
      high,
      low: roundedLow,
      shift: 0,
      width: significandBits,
      highAligned: high.significand,
      lowAligned: rounded.chosen,
      gridExponent: high.exponent - (significandBits - 1),
    },
  }
}

const orderedOperands = (trace: AlignTrace) => {
  const { high, low, highAligned, lowAligned } = trace
  if (high.negative === low.negative) {
    return {
      subtracting: false,
      negative: high.negative,
      first: high,
      second: low,
      top: highAligned,
      bottom: lowAligned,
    }
  }
  if (highAligned >= lowAligned) {
    return {
      subtracting: true,
      negative: high.negative,
      first: high,
      second: low,
      top: highAligned,
      bottom: lowAligned,
    }
  }
  return {
    subtracting: true,
    negative: low.negative,
    first: low,
    second: high,
    top: lowAligned,
    bottom: highAligned,
  }
}

// Adds or subtracts the aligned significands. Different signs subtract the smaller magnitude from the larger.
export const addTrace = (trace: AlignTrace): AddTrace => {
  const ordered = orderedOperands(trace)
  const columns = trace.width + 1
  const topBits = toBinaryField(ordered.top, columns)
  const bottomBits = toBinaryField(ordered.bottom, columns)
  const carries: string[] = Array.from({ length: columns }, () => '0')
  let carry = 0
  let resultBits = ''
  for (let column = columns - 1; column >= 0; column -= 1) {
    const top = Number(topBits[column])
    const bottom = Number(bottomBits[column])
    let digit = ordered.subtracting ? top - bottom - carry : top + bottom + carry
    carry = 0
    if (digit < 0) {
      digit += 2
      carry = 1
    } else if (digit > 1) {
      digit -= 2
      carry = 1
    }
    resultBits = `${digit}${resultBits}`
    if (column > 0) carries[column - 1] = String(carry)
  }
  const sum = BigInt(`0b${resultBits}`)
  const expected = ordered.subtracting ? ordered.top - ordered.bottom : ordered.top + ordered.bottom
  if (sum !== expected || carry !== 0) throw new Error('Internal error: the column sum is wrong.')
  return {
    subtracting: ordered.subtracting,
    resultNegative: ordered.negative,
    topLabel: ordered.first.label,
    bottomLabel: ordered.second.label,
    top: ordered.top,
    bottom: ordered.bottom,
    sum,
    columns,
    carries: carries.join(''),
  }
}

export const normalizeTrace = (trace: AlignTrace, add: AddTrace): NormalizeTrace => {
  if (add.sum === 0n) throw new Error('A zero sum has no normalization.')
  const length = add.sum.toString(2).length
  const shift = trace.width - length
  return {
    length,
    shift,
    direction: shift === 0 ? 'none' : shift < 0 ? 'right' : 'left',
    places: Math.abs(shift),
    leadingColumn: add.columns - length,
    exponent: trace.gridExponent + length - 1,
  }
}

export const signedValueOf = (
  add: AddTrace,
  trace: AlignTrace,
): { numerator: bigint; exponent: number } => ({
  numerator: add.resultNegative ? -add.sum : add.sum,
  exponent: trace.gridExponent,
})

export const operandValueOf = (operand: Magnitude): { numerator: bigint; exponent: number } => ({
  numerator: operand.negative ? -operand.significand : operand.significand,
  exponent: operand.exponent - (significandBits - 1),
})

export const productWidth = significandBits * 2

export type PartialRow = { position: number; bit: 0 | 1; row: bigint }

export type MultiplyTrace = {
  negative: boolean
  multiplicand: Magnitude
  multiplier: Magnitude
  partials: PartialRow[]
  addedRows: PartialRow[]
  product: bigint
  length: number
  weightExponent: number
  exponent: number
  leadingColumn: number
  shift: number
  direction: 'left' | 'right' | 'none'
  places: number
}

// Shift-and-add multiplication: one shifted copy of A for every 1 bit of B.
export const multiplyTrace = (a: Magnitude, b: Magnitude): MultiplyTrace => {
  const partials: PartialRow[] = Array.from({ length: significandBits }, (_, position) => {
    const bit = Number((b.significand >> BigInt(position)) & 1n) as 0 | 1
    return { position, bit, row: bit === 1 ? a.significand << BigInt(position) : 0n }
  })
  const addedRows = partials.filter((partial) => partial.bit === 1)
  const product = addedRows.reduce((total, partial) => total + partial.row, 0n)
  if (product !== a.significand * b.significand)
    throw new Error('Internal error: the partial rows are wrong.')
  const length = product.toString(2).length
  const weightExponent = a.exponent - (significandBits - 1) + (b.exponent - (significandBits - 1))
  const leadingColumn = productWidth - length
  const places = Math.abs(leadingColumn - 1)
  return {
    negative: a.negative !== b.negative,
    multiplicand: a,
    multiplier: b,
    partials,
    addedRows,
    product,
    length,
    weightExponent,
    exponent: weightExponent + length - 1,
    leadingColumn,
    shift: productWidth - 1 - length,
    direction: leadingColumn === 1 ? 'none' : leadingColumn === 0 ? 'right' : 'left',
    places,
  }
}
