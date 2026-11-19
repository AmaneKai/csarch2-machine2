import { toBinaryField } from '../../../../entities/ieee754'
import type { Station, StationPlan } from './station-plan'

export type AssetRow = {
  label: 'A' | 'B' | 'result'
  sign: '+' | '−' | null
  exponent: number | null
  /** Digits with the point already placed, for example "1.011". Null while the row has no digits. */
  significand: string | null
}

export type Cursor = { stationIndex: number; moveIndex: number }

const signText = (negative: boolean): '+' | '−' => (negative ? '−' : '+')

/** Places the binary point after `before` digits. */
export const withPoint = (bits: string, before: number): string =>
  before >= bits.length ? bits : `${bits.slice(0, before)}.${bits.slice(before)}`

const significandOf = (significand: bigint): string => withPoint(toBinaryField(significand, 24), 1)

const readValue = (station: Station, key: string): string | number | boolean | undefined =>
  station.steps.find((step) => key in step.values)?.values[key]

const find = (plan: StationPlan, id: Station['id']): { station: Station; index: number } | null => {
  const index = plan.stations.findIndex((candidate) => candidate.id === id)
  return index < 0 ? null : { station: plan.stations[index], index }
}

/** True once the cursor has reached `moveIndex` of the station, or passed the station. */
const reached = (
  plan: StationPlan,
  cursor: Cursor,
  id: Station['id'],
  moveIndex: number,
): boolean => {
  const found = find(plan, id)
  if (!found) return false
  if (cursor.stationIndex !== found.index) return cursor.stationIndex > found.index
  return cursor.moveIndex >= moveIndex
}

/**
 * Builds the three rows of the main asset for one position of the lesson. Every number comes from
 * the core's step data, so the rows can never disagree with the engine.
 */
export const assetRowsAt = (plan: StationPlan, cursor: Cursor): [AssetRow, AssetRow, AssetRow] => {
  const [operandA, operandB] = plan.result.operands
  const rows: [AssetRow, AssetRow, AssetRow] = [
    {
      label: 'A',
      sign: signText(operandA.decoded.sign === 1),
      exponent: operandA.decoded.unbiasedExponent,
      significand: significandOf(operandA.decoded.significand),
    },
    {
      label: 'B',
      sign: signText(operandB.decoded.sign === 1),
      exponent: operandB.decoded.unbiasedExponent,
      significand: significandOf(operandB.decoded.significand),
    },
    { label: 'result', sign: null, exponent: null, significand: null },
  ]
  const result = rows[2]

  if (plan.operation === 'add') {
    const align = find(plan, 'align')
    const add = find(plan, 'add')
    if (align && reached(plan, cursor, 'align', 1)) {
      const shifted = readValue(align.station, 'shiftedOperand') === 'A' ? rows[0] : rows[1]
      shifted.exponent = Number(readValue(align.station, 'commonExponent'))
      shifted.significand = null
    }
    if (align && reached(plan, cursor, 'align', 2)) {
      rows[0].exponent = Number(readValue(align.station, 'commonExponent'))
      rows[1].exponent = rows[0].exponent
      rows[0].significand = withPoint(String(readValue(align.station, 'alignedA')), 1)
      rows[1].significand = withPoint(String(readValue(align.station, 'alignedB')), 1)
    }
    if (add && align && reached(plan, cursor, 'add', 2)) {
      const sum = String(readValue(add.station, 'sumBits'))
      const carry = readValue(add.station, 'carryOut') === true
      result.sign = signText(Number(readValue(add.station, 'resultSign')) === 1)
      result.exponent = Number(readValue(align.station, 'commonExponent'))
      result.significand = carry ? withPoint(sum, 2) : withPoint(sum.slice(1), 1)
    }
  } else {
    const head = find(plan, 'sign-exponent')
    const multiply = find(plan, 'multiply')
    if (head && reached(plan, cursor, 'sign-exponent', 0)) {
      result.sign = signText(Number(readValue(head.station, 'resultSign')) === 1)
    }
    if (head && reached(plan, cursor, 'sign-exponent', 1)) {
      result.exponent = Number(readValue(head.station, 'unbiasedExponentSum'))
    }
    if (multiply && reached(plan, cursor, 'multiply', 2)) {
      result.significand = withPoint(String(readValue(multiply.station, 'productBits')), 2)
    }
  }

  const normalize = find(plan, 'normalize')
  if (normalize && reached(plan, cursor, 'normalize', 1)) {
    const bits = String(readValue(normalize.station, 'exactIntegerBits'))
    result.significand = withPoint(bits, 1)
    result.exponent = Number(readValue(normalize.station, 'exponentAfter'))
  }
  const round = find(plan, 'round')
  if (round && reached(plan, cursor, 'round', 2)) {
    result.significand = withPoint(String(readValue(round.station, 'roundedBits')), 1)
    result.exponent = Number(readValue(round.station, 'exponentAfterRound'))
  }
  return rows
}
