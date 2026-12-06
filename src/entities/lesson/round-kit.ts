// Shared moves and wording for showing a rounding decision, used by the conversion, rounding and arithmetic lessons.
import { type MoveLog, row, significantDigitLimit } from '../../shared/lib/lesson'
import { type EncodeResult, exponentBias, toBinaryField } from '../ieee754'
import { modeLabels } from './mode-labels'

export type RoundInfo = {
  encoding: EncodeResult
  keptBits: string
  roundedSignificand: string
  carried: boolean
  preExponent: number
  finalExponent: number
}

export const roundedSignificandOf = (encoding: EncodeResult): string => {
  const { keptBits, incremented } = encoding
  const sum = BigInt(`0b${keptBits}`) + (incremented ? 1n : 0n)
  if (sum === 1n << BigInt(significantDigitLimit))
    return `1${'0'.repeat(significantDigitLimit - 1)}`
  return toBinaryField(sum, significantDigitLimit)
}

export const roundInfoOf = (encoding: EncodeResult): RoundInfo => ({
  encoding,
  keptBits: encoding.keptBits,
  roundedSignificand: roundedSignificandOf(encoding),
  carried: encoding.incremented && encoding.keptBits === '1'.repeat(significantDigitLimit),
  preExponent: encoding.unbiasedExponent,
  finalExponent: encoding.exponentField - exponentBias,
})

export const comparisonText = (remainderClass: string): string => {
  if (remainderClass === 'below-half') return 'less than half of the last kept digit'
  if (remainderClass === 'half') return 'exactly half of the last kept digit'
  return 'more than half of the last kept digit'
}

export const decisionText = (
  encoding: Pick<EncodeResult, 'mode' | 'incremented' | 'remainderClass'>,
): string => {
  const { mode, incremented, remainderClass } = encoding
  if (mode === 'chop') return 'Chop cuts the dropped digits. Keep the 24 digits.'
  if (mode === 'nearest') {
    if (remainderClass === 'below-half') return 'Below half, so round down. Keep the 24 digits.'
    if (remainderClass === 'above-half')
      return 'Above half, so round up. Add 1 to the last kept digit.'
    return incremented
      ? 'Exactly half. Ties go to the even result. Add 1 so the last digit is even.'
      : 'Exactly half. Ties go to the even result. The last digit is already even, so keep it.'
  }
  return incremented
    ? 'This mode rounds away from zero here. Add 1 to the last kept digit.'
    : 'This mode rounds toward zero here. Keep the 24 digits.'
}

export const significandText = (bits: string): string => `${bits[0]}.${bits.slice(1)}`

export const addRoundMoves = (log: MoveLog, info: RoundInfo): void => {
  const { encoding } = info
  const dropped = `0.${encoding.droppedBits}${encoding.droppedBitsTruncated ? '…' : ''}`
  log.add(`Keep ${significantDigitLimit} digits. The rest are dropped.`, [
    row(`kept ${significantDigitLimit} digits: ${significandText(info.keptBits)}`),
    row(`dropped digits: ${dropped}`),
  ])
  const decision = decisionText(encoding)
  const roundedRow = row(`rounded: ${significandText(info.roundedSignificand)}`, { result: true })
  const compareRows = [
    row(`mode: ${modeLabels[encoding.mode]}`),
    row(`the dropped part is ${comparisonText(encoding.remainderClass)}`),
    row(decision),
  ]
  log.add(decision, info.carried ? compareRows : [...compareRows, roundedRow])
  if (info.carried) {
    log.add('The digits were all 1, so adding 1 carries. The count goes up by 1.', [
      row(`${significandText(info.keptBits)} + 1 = 10.${'0'.repeat(significantDigitLimit - 1)}`),
      row(`count ${info.preExponent} → ${info.finalExponent}`),
      roundedRow,
    ])
  }
}
