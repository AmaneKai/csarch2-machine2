import type { FieldRowId } from './lesson-types'

export type FieldRow = { id: FieldRowId; exponent: string; fraction: string; meaning: string }

export const fieldTableColumns = ['Exponent field', 'Fraction field', 'Meaning'] as const

export const fieldRows: readonly FieldRow[] = [
  { id: 'zero', exponent: '00000000', fraction: 'all 0', meaning: 'zero' },
  { id: 'subnormal', exponent: '00000000', fraction: 'not all 0', meaning: 'subnormal' },
  { id: 'normal', exponent: '00000001 to 11111110', fraction: 'any', meaning: 'normal' },
  { id: 'infinity', exponent: '11111111', fraction: 'all 0', meaning: 'infinity' },
  { id: 'nan', exponent: '11111111', fraction: 'not all 0', meaning: 'NaN' },
]

const maximumExponentField = 255
const maximumFraction = 2 ** 23 - 1

export const fieldRowFor = (exponentField: number, fraction: number): FieldRowId => {
  if (
    !Number.isInteger(exponentField) ||
    exponentField < 0 ||
    exponentField > maximumExponentField
  ) {
    throw new RangeError('The exponent field is an integer from 0 to 255.')
  }
  if (!Number.isInteger(fraction) || fraction < 0 || fraction > maximumFraction) {
    throw new RangeError('The fraction field is an integer from 0 to 8388607.')
  }
  if (exponentField === 0) return fraction === 0 ? 'zero' : 'subnormal'
  if (exponentField === maximumExponentField) return fraction === 0 ? 'infinity' : 'nan'
  return 'normal'
}
