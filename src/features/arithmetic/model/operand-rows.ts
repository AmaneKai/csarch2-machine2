// Rows that decode an operand into sign, exponent and fraction for display.
import { type ConvertedOperand, toBinaryField } from '../../../entities/ieee754'
import { row, type WorkItem } from '../../../shared/lib/lesson'
import { superscript } from '../../../shared/lib/text'

const significandWidth = 24

const kindWords: Record<string, string> = {
  normal: 'a normal number',
  subnormal: 'a subnormal number',
  zero: 'zero',
  inf: 'infinity',
  nan: 'NaN',
}

export const kindWord = (operand: ConvertedOperand): string => kindWords[operand.kind]

export const significandText = (significand: bigint, hidden: 0 | 1): string => {
  const bits = toBinaryField(significand, significandWidth)
  return `${hidden}.${bits.slice(1)}`
}

export const decodeRows = (operand: ConvertedOperand): WorkItem[] => {
  const { label, decoded } = operand
  const fraction = toBinaryField(decoded.fraction, 23)
  const stored = decoded.exponentField
  const intro =
    operand.format === 'decimal'
      ? `${operand.text} → ${operand.hex} (${operand.conversionExact ? 'exact' : 'rounded by the mode'})`
      : `${label} = ${operand.hex}`
  const rows: WorkItem[] = [
    row(intro),
    row(`${label}: sign = ${decoded.sign}, stored exponent = ${stored}`),
  ]
  if (decoded.kind === 'normal') {
    rows.push(
      row(`${label}: true exponent = ${stored} − 127 = ${decoded.unbiasedExponent}`),
      row(`${label}: fraction = ${fraction}`),
      row(`${label}: significand = ${significandText(decoded.significand, 1)}`),
    )
  } else if (decoded.kind === 'subnormal') {
    rows.push(
      row(`${label}: stored exponent 0 means no hidden 1. The true exponent is −126.`),
      row(`${label}: fraction = ${fraction}`),
      row(`${label}: significand = ${significandText(decoded.significand, 0)}`),
    )
  } else {
    rows.push(
      row(`${label}: fraction = ${fraction}`),
      row(`${label} is ${kindWords[operand.kind]}`),
    )
  }
  return rows
}

export const summaryRow = (operand: ConvertedOperand): string => {
  const { label, decoded } = operand
  if (decoded.kind !== 'normal' && decoded.kind !== 'subnormal') {
    return `${label} = ${decoded.sign === 1 ? '−' : '+'}${kindWords[operand.kind]}`
  }
  const sign = decoded.sign === 1 ? '−' : '+'
  const hidden = decoded.kind === 'normal' ? 1 : 0
  return `${label} = ${sign}${significandText(decoded.significand, hidden)} × 2${superscript(decoded.unbiasedExponent)}`
}
