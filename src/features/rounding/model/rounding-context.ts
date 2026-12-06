// Everything a rounding lesson needs: the kept digits, the two neighbors and the exact position between them.
import {
  type DigitCountMode,
  formatDyadicDecimal,
  formatPlaced,
  type NumberFormat,
  type RemainderClass,
  type RoundDemo,
  type RoundingMode,
  roundDemo,
  roundingModes,
} from '../../../entities/ieee754'
import type { Tick } from './numberline'

export const defaultDigits = 2
const shownDroppedDigits = 12
const ratioPrecisionDigits = 15
const ticksEachSide = 4
const nearHalfMargin = 0.001

export type RoundingOptions = {
  format?: NumberFormat
  countMode?: DigitCountMode
}

export type RoundingContext = {
  demo: RoundDemo
  input: string
  format: NumberFormat
  countMode: DigitCountMode
  digits: number
  base: 2 | 10
  negative: boolean
  keptUnits: bigint
  quantumExponent: number
  droppedShown: string
  droppedMore: boolean
  droppedRatio: number
  relation: RemainderClass
  exact: boolean
  ticks: Tick[]
  valueCoordinate: number
  midpoint: number
}

export type RoundingClassification =
  | { kind: 'rounding'; context: RoundingContext }
  | { kind: 'invalid'; error: string }

type Grid = Pick<RoundingContext, 'base' | 'negative' | 'quantumExponent' | 'keptUnits'>

export const signedText = (grid: Grid, units: bigint): string =>
  formatPlaced(units, grid.quantumExponent, grid)

export const decimalTextOf = (grid: Grid, units: bigint): string =>
  grid.base === 10
    ? signedText(grid, units)
    : formatDyadicDecimal(grid.negative && units !== 0n, units, grid.quantumExponent)

export const middleTextOf = (grid: Grid): string => {
  const halfUnits = grid.keptUnits * BigInt(grid.base) + BigInt(grid.base / 2)
  return formatPlaced(halfUnits, grid.quantumExponent - 1, grid)
}

export const unitsAt = (grid: Grid, coordinate: number): bigint =>
  grid.keptUnits + BigInt(Math.round(grid.negative ? -coordinate : coordinate))

export const coordinateOf = (negative: boolean, offset: number): number =>
  negative && offset !== 0 ? -offset : offset

export const lowerUnits = (context: RoundingContext): bigint =>
  context.negative && !context.exact ? context.keptUnits + 1n : context.keptUnits

export const upperUnits = (context: RoundingContext): bigint =>
  context.negative || context.exact ? context.keptUnits : context.keptUnits + 1n

export const neighborLabelOf = (context: RoundingContext, mode: RoundingMode): 'L' | 'R' => {
  const movedAway = context.demo.results[mode].incremented
  return movedAway === context.negative ? 'L' : 'R'
}

const ratioOf = (droppedDigits: string, base: 2 | 10, relation: RemainderClass): number => {
  const shown = droppedDigits.slice(0, base === 2 ? 50 : ratioPrecisionDigits)
  const ratio = [...shown].reduce(
    (total, digit, index) => total + Number(digit) / base ** (index + 1),
    0,
  )
  if (relation === 'half') return 0.5
  if (relation === 'below-half') return Math.min(ratio, 0.5 - nearHalfMargin)
  if (relation === 'above-half') return Math.max(ratio, 0.5 + nearHalfMargin)
  return 0
}

const roleOf = (grid: Grid, offset: number, exact: boolean): Tick['role'] => {
  if (exact) return offset === 0 ? 'both' : null
  if (offset === 0) return grid.negative ? 'R' : 'L'
  if (offset === 1) return grid.negative ? 'L' : 'R'
  return null
}

const buildTicks = (grid: Grid, exact: boolean): Tick[] => {
  const below = grid.keptUnits < BigInt(ticksEachSide) ? Number(grid.keptUnits) : ticksEachSide
  const offsets = Array.from(
    { length: below + ticksEachSide + 2 },
    (_unused, index) => index - below,
  )
  const ticks = offsets.map((offset): Tick => {
    const units = grid.keptUnits + BigInt(offset)
    return {
      bits: offset,
      value: coordinateOf(grid.negative, offset),
      bitsLabel: `…${units.toString(grid.base).slice(-4)}`,
      valueLabel: signedText(grid, units),
      role: roleOf(grid, offset, exact),
    }
  })
  return ticks.sort((first, second) => first.value - second.value)
}

// Rounds the input at the chosen digit count with all four modes and classifies the outcome.
export const classifyRoundingInput = (
  input: string,
  digits: number,
  { format = 'decimal', countMode = 'frac' }: RoundingOptions = {},
): RoundingClassification => {
  const rounded = roundDemo(input, format, digits, countMode)
  if (!rounded.ok) return { kind: 'invalid', error: rounded.error }
  const demo = rounded.value
  const grid: Grid = {
    base: demo.base,
    negative: demo.negative && demo.parsedInput.startsWith('-'),
    quantumExponent: demo.quantumExponent,
    keptUnits: demo.keptUnits,
  }
  const relation = demo.relationToHalf
  const exact = relation === 'exact'
  const droppedRatio = ratioOf(demo.droppedDigits, demo.base, relation)
  const valueCoordinate = grid.negative ? -droppedRatio : droppedRatio
  return {
    kind: 'rounding',
    context: {
      ...grid,
      demo,
      input: input.trim(),
      format,
      countMode,
      digits,
      droppedShown: demo.droppedDigits.slice(0, shownDroppedDigits),
      droppedMore: demo.droppedDigits.length > shownDroppedDigits,
      droppedRatio,
      relation,
      exact,
      ticks: buildTicks(grid, exact),
      valueCoordinate,
      midpoint: grid.negative ? -0.5 : 0.5,
    },
  }
}

export const resultTexts = (context: RoundingContext): Record<RoundingMode, string> =>
  Object.fromEntries(
    roundingModes.map((mode) => [mode, context.demo.results[mode].result]),
  ) as Record<RoundingMode, string>
