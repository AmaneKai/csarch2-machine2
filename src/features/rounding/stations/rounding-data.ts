// The data the rounding scene shows: kept and dropped digits, neighbors and each method's decision.
import {
  classifyRoundingInput,
  coordinateOf,
  decimalTextOf,
  middleTextOf,
  type RoundingContext,
  type RoundingOptions,
  signedText,
  unitsAt,
} from '../model/rounding-context'

export type Method = 'chop' | 'up' | 'down' | 'nearest'
export const methods: Method[] = ['chop', 'up', 'down', 'nearest']

export const keptCapacity = 5
export const droppedCells = 5
const labelCapacity = 12

export type Decision = { tv: number; isR: boolean; tie: boolean }

export type RoundingData = {
  base: 2 | 10
  quantumExponent: number
  negative: boolean
  sign: 1 | -1
  keptDigits: string
  droppedDigits: string
  endless: boolean
  sv: number
  d: number
  lo: number
  hi: number
  mid: number
  ticks: number[]
  exact: boolean
  tie: boolean
  relation: RoundingContext['relation']
  decisions: Record<Method, Decision>
  valueText: string
  midText: string
  labelOf: (coordinate: number) => string
  decimalOf: (coordinate: number) => string
  digitsOf: (coordinate: number) => string
  isEven: (coordinate: number) => boolean
}

const keptDigitsOf = (context: RoundingContext): string =>
  context.keptUnits.toString(context.base).padStart(Math.max(1, 1 - context.quantumExponent), '0')

const fitsDrawing = (context: RoundingContext, keptDigits: string): boolean =>
  keptDigits.length <= keptCapacity &&
  context.ticks.every((tick) => tick.valueLabel.length <= labelCapacity)

export const buildRoundingData = (
  input: string,
  digits: number,
  options: RoundingOptions = {},
): RoundingData | null => {
  const classified = classifyRoundingInput(input, digits, options)
  if (classified.kind !== 'rounding') return null
  const context = classified.context
  const keptDigits = keptDigitsOf(context)
  if (!fitsDrawing(context, keptDigits)) return null

  const { negative, exact, droppedRatio } = context
  const nearZero = 0
  const away = exact ? 0 : coordinateOf(negative, 1)
  const lo = negative ? away : nearZero
  const hi = negative ? nearZero : away
  const decide = (method: Method): Decision => {
    const result = context.demo.results[method]
    return {
      tv: result.incremented ? away : nearZero,
      isR: result.incremented,
      tie: method === 'nearest' && context.relation === 'half',
    }
  }
  return {
    base: context.base,
    quantumExponent: context.quantumExponent,
    negative,
    sign: negative ? -1 : 1,
    keptDigits,
    droppedDigits: context.demo.droppedDigits.slice(0, droppedCells).padEnd(droppedCells, '0'),
    endless: context.demo.droppedDigits.length > droppedCells,
    sv: context.valueCoordinate,
    d: droppedRatio,
    lo,
    hi,
    mid: (lo + hi) / 2,
    ticks: context.ticks.map((tick) => tick.value),
    exact,
    tie: context.relation === 'half',
    relation: context.relation,
    decisions: Object.fromEntries(methods.map((method) => [method, decide(method)])) as Record<
      Method,
      Decision
    >,
    valueText: context.demo.parsedInput,
    midText: middleTextOf(context),
    labelOf: (coordinate) => signedText(context, unitsAt(context, coordinate)),
    decimalOf: (coordinate) => decimalTextOf(context, unitsAt(context, coordinate)),
    digitsOf: (coordinate) =>
      unitsAt(context, coordinate).toString(context.base).padStart(keptDigits.length, '0'),
    isEven: (coordinate) => unitsAt(context, coordinate) % 2n === 0n,
  }
}
