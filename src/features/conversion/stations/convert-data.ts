import { decimalText, decimalTextWithPoint, exponentTests } from '../../../shared/lib/lesson'
import { classifyConvertInput } from '../model/convert-context'
import type { PlanItem } from './convert-stations'
import type { RoundingMode } from '../../../entities/ieee754'

export type HalvingStep = { n: string; q: string; r: number }
export type DoublingStep = { v: string; p: string; d: number }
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

/** The strip and belts of the sample scene have room for this many cells. */
export const stripCapacity = 9
export const beltCapacity = 8
const fractionWidth = 23

/**
 * Returns the station data when the stage can draw the number as the sample does: an exact
 * conversion that fits the strip and the belts. Longer or rounded numbers return null, and the
 * lesson falls back to the general player that collapses long rows.
 */
/** The strip shows at most this many cells; a longer number ends in a "…" cell. */
const displayLimit = 10
export const display = (cells: string[]): string[] =>
  cells.length > displayLimit ? [...cells.slice(0, displayLimit - 1), '…'] : cells
const shownDoublingRows = 6
const wholeBitLimit = 8
const shiftLimit = 7

/**
 * Returns the station data for a normal decimal number. Long digit strings are shortened for the
 * drawing only (the first digits and a "…" cell); the exact bits, hex and exponent come from the
 * engine. Numbers whose whole part needs more than 8 binary digits, or that are smaller than 2^-8,
 * still use the general player, because the point would travel across too many hidden digits.
 */
export const buildDecimalScene = (
  input: string,
  mode: RoundingMode,
): { data: ConvertData; plan: PlanItem[] | undefined } | null => {
  const classified = classifyConvertInput(input, mode)
  if (classified.kind !== 'normal') return null
  const context = classified.context
  const encoding = context.conversion.encoding
  if (context.carried) return null

  const hv: HalvingStep[] = context.halving.map((row) => ({
    n: String(row.number),
    q: String(row.quotient),
    r: row.remainder,
  }))
  if (hv.length > beltCapacity + 1) return null
  const db: DoublingStep[] = context.doubling.skipped
    ? []
    : context.doubling.rows
        .slice(0, shownDoublingRows)
        .map((row) => ({ v: row.before, p: row.product, d: row.digit }))

  const wb = context.wholeBits
  const fb = context.doubling.skipped ? '' : context.doubling.digits
  const cellsFull = `${wb}.${fb}`.split('')
  const P0 = wb.length
  const L = cellsFull.indexOf('1')
  const whole = context.whole > 0n
  const e = whole ? wb.length - 1 : -(L - 1)
  if (e !== context.plan.exponent)
    throw new Error('Internal error: station exponent differs from the core')
  const swaps = whole ? P0 - 1 : L - 1
  const dirn = whole ? -1 : 1
  const lz = whole ? 0 : L - 1
  if (P0 > wholeBitLimit || swaps > shiftLimit) return null

  const ss: string[][] = [cellsFull.slice()]
  const shifted = cellsFull.slice()
  let point = P0
  for (let step = 0; step < swaps; step += 1) {
    const next = point + dirn
    const held = shifted[point]
    shifted[point] = shifted[next]
    shifted[next] = held
    point = next
    ss.push(shifted.slice())
  }
  const trimmed = shifted.slice(lz)
  const shownTrimmed = display(trimmed)
  const fd = shownTrimmed
    .slice(2)
    .filter((cell) => cell !== '…')
    .join('')
  const frac = context.fractionBits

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
    hv,
    wb,
    db,
    fb,
    cells: display(cellsFull),
    P0,
    L,
    e,
    swaps,
    dirn,
    lz,
    ss,
    sh: display(shifted),
    trm: shownTrimmed,
    fd,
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
  const verdict = encoding.tie
    ? 'a tie: the even neighbor wins'
    : encoding.remainderClass === 'above-half'
      ? 'above half: round up'
      : 'below half: round down'
  const plan: PlanItem[] = [
    'sign',
    'binary',
    'normalize',
    {
      note: 'Cut to 24 digits',
      label: 'round',
      lines: [
        `dropped 0.${dropped}${encoding.droppedBitsTruncated || dropped.length < encoding.droppedBits.length ? '…' : ''}`,
        verdict,
      ],
    },
    'exponent',
    'fraction',
    'hex',
  ]
  return { data, plan }
}

export const buildConvertData = (input: string, mode: RoundingMode): ConvertData | null =>
  buildDecimalScene(input, mode)?.data ?? null
