// The numbers shown at each conversion station, taken from the exact engine.
import { decimalText, decimalTextWithPoint, exponentTests } from '../../../shared/lib/lesson'
import { classifyConvertInput } from '../model/convert-context'
import type { PlanItem } from './convert-stations'
import type { RoundingMode } from '../../../entities/ieee754'

export type HalvingStep = { n: string; q: string; r: number | '…'; skipped?: number }
export type DoublingStep = { v: string; p: string; d: number | '…'; skipped?: number }
export type PlaceTest = { pv: number; rem: number; fit: boolean; bit: number }
export type HexGroup = { b: string; hexd: string; sum: string }

/**
 * Every number the six stations show. It mirrors the sample lesson's data object, but each value
 * comes from the exact BigInt engine instead of floating point.
 */
export type ConvertData = {
  eFinal: number
  sg: 0 | 1
  a: string
  w: string
  f: string
  hv: HalvingStep[]
  wb: string
  db: DoublingStep[]
  fb: string
  cells: string[]
  P0: number
  L: number
  e: number
  swaps: number
  shiftCounts: number[]
  shiftTotal: number
  rounded?: string[]
  dirn: -1 | 1
  lz: number
  ss: string[][]
  sh: string[]
  trm: string[]
  fd: string
  frac: string
  E: number
  eb: string
  bits: string
  hex: string
  tests: PlaceTest[]
  groups: HexGroup[]
}

export const gapMark = '…'
const displayLimit = 10
export const display = (cells: string[]): string[] =>
  cells.length > displayLimit ? [...cells.slice(0, displayLimit - 1), gapMark] : cells

const shownDoublingRows = 6
const wholeBitLimit = 8
const shiftLimit = 7
const wholeHeadBits = 3
const wholeTailBits = 4
const shownLeadingZeros = 2
const shownRowsFromFirstOne = 3

type Elision<Row> = { rows: Row[]; digits: string[]; hidden: number }

const elideWhole = (rows: HalvingStep[], bits: string): Elision<HalvingStep> => {
  if (bits.length <= wholeBitLimit) return { rows, digits: bits.split(''), hidden: 0 }
  const hidden = bits.length - wholeHeadBits - wholeTailBits
  return {
    rows: [
      ...rows.slice(0, wholeTailBits),
      { n: gapMark, q: gapMark, r: gapMark, skipped: hidden },
      ...rows.slice(-wholeHeadBits),
    ],
    digits: [...bits.slice(0, wholeHeadBits), gapMark, ...bits.slice(-wholeTailBits)],
    hidden,
  }
}

const elideFraction = (
  rows: DoublingStep[],
  bits: string,
  leadingZeros: number,
): Elision<DoublingStep> => {
  if (leadingZeros < shiftLimit) {
    return { rows: rows.slice(0, shownDoublingRows), digits: bits.split(''), hidden: 0 }
  }
  const hidden = leadingZeros - shownLeadingZeros
  return {
    rows: [
      ...rows.slice(0, shownLeadingZeros),
      { v: gapMark, p: gapMark, d: gapMark, skipped: hidden },
      ...rows.slice(leadingZeros, leadingZeros + shownRowsFromFirstOne),
    ],
    digits: [...'0'.repeat(shownLeadingZeros), gapMark, ...bits.slice(leadingZeros)],
    hidden,
  }
}

const keptPrefix = (cells: string[]): string => {
  const gap = cells.indexOf(gapMark)
  return cells.slice(2, gap === -1 ? cells.length : gap).join('')
}

export const buildDecimalScene = (
  input: string,
  mode: RoundingMode,
): { data: ConvertData; plan: PlanItem[] | undefined } | null => {
  const classified = classifyConvertInput(input, mode)
  if (classified.kind !== 'normal') return null
  const context = classified.context
  const encoding = context.conversion.encoding

  const allHalving: HalvingStep[] = context.halving.map((row) => ({
    n: String(row.number),
    q: String(row.quotient),
    r: row.remainder,
  }))
  const allDoubling: DoublingStep[] = context.doubling.skipped
    ? []
    : context.doubling.rows.map((row) => ({ v: row.before, p: row.product, d: row.digit }))
  const fractionBits = context.doubling.skipped ? '' : context.doubling.digits

  const whole = context.whole > 0n
  const leadingZeros = whole ? 0 : fractionBits.indexOf('1')
  const wholePart = elideWhole(allHalving, context.wholeBits)
  const fractionPart = elideFraction(allDoubling, fractionBits, leadingZeros)
  const hidden = wholePart.hidden + fractionPart.hidden

  const wb = wholePart.digits.join('')
  const fb = fractionPart.digits.join('')
  const cellsFull = [...wholePart.digits, '.', ...fractionPart.digits]
  const P0 = wholePart.digits.length
  const L = cellsFull.indexOf('1')
  const e = whole ? context.wholeBits.length - 1 : -(leadingZeros + 1)
  if (e !== context.plan.exponent)
    throw new Error('Internal error: station exponent differs from the core')
  const swaps = whole ? P0 - 1 : L - 1
  const dirn = whole ? -1 : 1
  const lz = whole ? 0 : L - 1

  const ss: string[][] = [cellsFull.slice()]
  const shifted = cellsFull.slice()
  const shiftCounts: number[] = []
  let point = P0
  let shifts = 0
  for (let step = 0; step < swaps; step += 1) {
    const next = point + dirn
    const held = shifted[point]
    shifts += shifted[next] === gapMark ? hidden : 1
    shifted[point] = shifted[next]
    shifted[next] = held
    point = next
    ss.push(shifted.slice())
    shiftCounts.push(shifts)
  }
  const shownTrimmed = display(shifted.slice(lz))
  const fd = keptPrefix(shownTrimmed)
  const frac = context.fractionBits
  const rounded = context.carried
    ? shownTrimmed.map((cell, index) => (index < 2 || cell === gapMark ? cell : '0'))
    : undefined

  const biased = context.biased
  const tests: PlaceTest[] = exponentTests(biased).map((test) => ({
    pv: test.place,
    rem: test.before,
    fit: test.bit === 1,
    bit: test.bit,
  }))
  const bits = context.bits
  const groups: HexGroup[] = Array.from({ length: 8 }, (_unused, index) => {
    const group = bits.slice(index * 4, index * 4 + 4)
    const parts = [8, 4, 2, 1].map((weight, position) => (group[position] === '1' ? weight : 0))
    const value = Number.parseInt(group, 2)
    return {
      b: group,
      hexd: value.toString(16).toUpperCase(),
      sum: `${parts.join(' + ')} = ${value}`,
    }
  })

  const fractionText = decimalTextWithPoint(context.fractionNumerator, context.value.denominator)
  const data: ConvertData = {
    eFinal: context.finalExponent,
    sg: encoding.sign,
    a: decimalText(context.value.numerator, context.value.denominator),
    w: String(context.whole),
    f: fractionText.startsWith('0') ? fractionText : `0${fractionText}`,
    hv: wholePart.rows,
    wb,
    db: fractionPart.rows,
    fb,
    cells: display(cellsFull),
    P0,
    L,
    e,
    swaps,
    shiftCounts,
    shiftTotal: Math.abs(e),
    rounded,
    dirn,
    lz,
    ss,
    sh: display(shifted),
    trm: shownTrimmed,
    fd: rounded ? keptPrefix(rounded) : fd,
    frac,
    E: biased,
    eb: biased.toString(2).padStart(8, '0'),
    bits,
    hex: context.conversion.hex.replace(/^0x/i, ''),
    tests,
    groups,
  }

  // An inexact number gets a short Round machine, because the engine has a Round step for it.
  const inexact = encoding.remainderClass !== 'exact'
  if (!inexact) return { data, plan: undefined }
  const dropped = encoding.droppedBits.slice(0, 8)
  const dropVerdict = encoding.tie
    ? 'a tie: the even neighbor wins'
    : encoding.remainderClass === 'above-half'
      ? 'above half: round up'
      : 'below half: round down'
  const lines = context.carried
    ? ['round up: the 1s carry into 0s', `n rises from ${e} to ${context.finalExponent}`]
    : [
        `dropped 0.${dropped}${encoding.droppedBitsTruncated || dropped.length < encoding.droppedBits.length ? gapMark : ''}`,
        dropVerdict,
      ]
  const plan: PlanItem[] = [
    'sign',
    'binary',
    'normalize',
    {
      note: 'Cut to 24 digits',
      label: 'round',
      lines,
    },
    'exponent',
    'fraction',
    'hex',
  ]
  return { data, plan }
}

export const buildConvertData = (input: string, mode: RoundingMode): ConvertData | null =>
  buildDecimalScene(input, mode)?.data ?? null
