import {
  formatDyadicDecimal,
  formatExactDecimal,
  formatShortestDecimal,
  type RoundingMode,
  roundingModes,
} from '../../../entities/ieee754'
import {
  type ChipDefinition,
  type DigitsItem,
  fillTemplate,
  type LineState,
  type Move,
  type RowItem,
  type Step,
  type TableItem,
  type WorkItem,
} from '../../../shared/lib/lesson'
import { superscript } from '../../../shared/lib/text'
import type { MethodResult, RoundingContext } from './rounding-context'
import { methodLabels, roundingCopy } from './rounding-copy'

export type StepDraft = Omit<Step, 'tag'>

export const roundingChips: ChipDefinition[] = [
  { label: 'Value', tone: 'hex' },
  { label: 'Digits kept', tone: 'exp' },
  { label: 'Dropped part', tone: 'sign' },
  { label: 'Result', tone: 'frac' },
]

const relationLabels: Record<string, string> = {
  exact: 'none',
  'below-half': 'below half',
  half: 'exactly half',
  'above-half': 'above half',
}

const longDecimalLimit = 18
const noLine: LineState = { marks: 'none', midpoint: false, selected: null, mode: null }

const row = (text: string, options: { result?: boolean; muted?: boolean } = {}): RowItem => ({
  kind: 'row',
  text,
  ...options,
})

const valuesOf = (context: RoundingContext): Record<string, string> => ({
  abs: context.absoluteText,
  value: context.input,
  digits: String(context.digits),
  digitWord: context.digits === 1 ? 'digit' : 'digits',
  e: String(context.exponent),
  q: String(context.quantumExponent),
})

const draftOf = (
  name: string,
  copy: { title: string; paragraphs: readonly [string, string]; why: string },
  context: RoundingContext,
  moves: Move[],
): StepDraft => {
  const values = valuesOf(context)
  return {
    name,
    title: fillTemplate(copy.title, values),
    paragraphs: [
      fillTemplate(copy.paragraphs[0], values),
      fillTemplate(copy.paragraphs[1], values),
    ],
    why: fillTemplate(copy.why, values),
    moves,
  }
}

const decimalOf = (bits: number): string => {
  const exact = formatExactDecimal(bits)
  return exact.length <= longDecimalLimit ? exact : `≈ ${formatShortestDecimal(bits)}`
}

const sigText = (context: RoundingContext, bits: number): string => {
  const exponentField = Math.floor((bits % 2 ** 31) / 2 ** 23)
  const fraction = bits % 2 ** 23
  const kept = Math.floor(fraction / 2 ** (23 - context.digits))
    .toString(2)
    .padStart(context.digits, '0')
  const sign = bits >= 2 ** 31 ? '-' : ''
  return `${sign}1.${kept} × 2${superscript(exponentField - 127)}`
}

const neighborText = (context: RoundingContext, bits: number): string =>
  `${sigText(context, bits)} = ${decimalOf(bits)}`

const labelOf = (context: RoundingContext, bits: number): 'L' | 'R' =>
  bits === context.lowerBits ? 'L' : 'R'

const createLog = (context: RoundingContext) => {
  const items: WorkItem[] = []
  const moves: Move[] = []
  const chipsFor = (dropped: string, result: string): string[] => [
    context.input,
    String(context.digits),
    dropped,
    result,
  ]
  return {
    items,
    moves,
    chipsFor,
    add(
      caption: string,
      added: WorkItem[],
      options: { line?: Partial<LineState>; dropped?: string; result?: string } = {},
    ) {
      items.push(...added)
      moves.push({
        caption,
        items: [...items],
        placed: 0,
        chips: chipsFor(options.dropped ?? '', options.result ?? ''),
        line: { ...noLine, ...options.line },
      })
    },
  }
}

const binaryText = (context: RoundingContext): string =>
  `1.${context.keptFraction}${context.droppedDigits}${context.droppedMore ? '…' : ''} × 2${superscript(context.exponent)}`

const digitsItem = (context: RoundingContext): DigitsItem => ({
  kind: 'digits',
  sign: context.negative ? '-' : '',
  kept: context.keptFraction,
  dropped: context.droppedDigits,
  more: context.droppedMore,
  exponent: context.exponent,
})

export const buildBinaryStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  log.add(`Write ${context.absoluteText} in binary.`, [
    row(`${context.absoluteText} = ${binaryText(context)}`),
  ])
  const caption = context.exact
    ? `Nothing is dropped. All ${context.digits} digits fit.`
    : `Keep ${context.digits} ${context.digits === 1 ? 'digit' : 'digits'} after the point. The rest are dropped.`
  log.add(caption, [digitsItem(context)], { dropped: context.exact ? 'none' : '' })
  return draftOf('Binary', roundingCopy.binary, context, log.moves)
}

const stepDecimal = (context: RoundingContext): string =>
  formatDyadicDecimal(false, 1n, context.quantumExponent)

const carryRows = (context: RoundingContext): WorkItem[] =>
  context.carry
    ? [
        row('The kept digits were all 1, so adding 1 carries into a new leading digit.'),
        row(`The exponent goes up by 1: ${context.exponent} → ${context.exponent + 1}`),
      ]
    : []

export const buildNeighborsStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  log.add(
    `Cut after ${context.digits} digits. That gives the neighbor nearer zero.`,
    [row(neighborText(context, context.nearZeroBits))],
    { line: { marks: 'toward-zero' } },
  )
  const stepRow = `step = 2^-${context.digits} × 2^${context.exponent} = 2^${context.quantumExponent} = ${stepDecimal(context)}`
  log.add(
    `Add one step to get the neighbor farther from zero. The step is 2^${context.quantumExponent}.`,
    [
      row(stepRow),
      row(`other neighbor = ${neighborText(context, context.farBits)}`),
      ...carryRows(context),
    ],
    { line: { marks: 'both' } },
  )
  log.add(
    'On the line, the lower neighbor is L and the higher neighbor is R.',
    [row(`L = ${decimalOf(context.lowerBits)}`), row(`R = ${decimalOf(context.upperBits)}`)],
    { line: { marks: 'both' } },
  )
  return draftOf('Neighbors', roundingCopy.neighbors, context, log.moves)
}

export const buildMiddleStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const middle = formatDyadicDecimal(
    context.negative,
    2n * context.reference.floor + 1n,
    context.quantumExponent - 1,
  )
  log.add('The middle M is halfway between L and R.', [row(`M = (L + R) ÷ 2 = ${middle}`)], {
    line: { marks: 'both', midpoint: true },
  })
  const relation = relationLabels[context.relation]
  log.add(
    `Compare the dropped digits with half. They are ${relation}.`,
    [
      row(`dropped = 0.${context.droppedDigits}${context.droppedMore ? '…' : ''}`),
      row('half = 0.1000…'),
      row(relation, { result: true }),
    ],
    { line: { marks: 'both', midpoint: true }, dropped: relation },
  )
  return draftOf('Middle', roundingCopy.middle, context, log.moves)
}

const methodIntro: Record<'chop' | 'up' | 'down', string> = {
  chop: 'Chopping cuts off the dropped digits. The value moves toward zero.',
  up: 'Round up moves toward plus infinity. The result is never below the exact value.',
  down: 'Round down moves toward minus infinity. The result is never above the exact value.',
}

const methodRule: Record<'chop' | 'up' | 'down', string> = {
  chop: 'rule: toward zero',
  up: 'rule: toward +∞',
  down: 'rule: toward −∞',
}

const lineAt = (mode: RoundingMode, selected: 'L' | 'R' | null): Partial<LineState> => ({
  marks: 'both',
  midpoint: true,
  selected,
  mode,
})

const relationOf = (context: RoundingContext): string => relationLabels[context.relation]

const resultRows = (context: RoundingContext, result: MethodResult): WorkItem[] => [
  row(`${result.neighbor} = ${neighborText(context, result.bits)}`),
  row(result.hex, { result: true }),
]

export const buildDirectionStep = (
  context: RoundingContext,
  mode: 'chop' | 'up' | 'down',
): StepDraft => {
  const log = createLog(context)
  const result = context.results[mode]
  const introRows: WorkItem[] = [row(methodRule[mode])]
  if (context.negative) {
    introRows.push(
      row('The number is negative, so the direction is mirrored on the line.', { muted: true }),
    )
  }
  const dropped = relationOf(context)
  log.add(methodIntro[mode], introRows, { line: lineAt(mode, null), dropped })
  log.add(`The value moves to ${result.neighbor}.`, resultRows(context, result), {
    line: lineAt(mode, result.neighbor),
    dropped,
    result: result.hex,
  })
  const names = { chop: 'Chop', up: 'Round up', down: 'Round down' } as const
  return draftOf(names[mode], roundingCopy[mode], context, log.moves)
}

const lastKeptBit = (context: RoundingContext, label: 'L' | 'R'): number => {
  const nearZeroBit = Number(context.reference.floor % 2n)
  const nearZeroLabel = labelOf(context, context.nearZeroBits)
  return label === nearZeroLabel ? nearZeroBit : 1 - nearZeroBit
}

export const buildNearestStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const result = context.results.nearest
  const dropped = relationOf(context)
  log.add(
    `Compare with the middle. The dropped digits are ${dropped}.`,
    [row(`dropped part is ${dropped}`)],
    {
      line: lineAt('nearest', null),
      dropped,
    },
  )
  if (context.relation === 'half') {
    log.add(
      'A tie. Look at the last kept bit of L and of R.',
      [
        row(`last bit of L = ${lastKeptBit(context, 'L')}`),
        row(`last bit of R = ${lastKeptBit(context, 'R')}`),
      ],
      { line: lineAt('nearest', null), dropped },
    )
    log.add(
      `The even neighbor, whose last bit is 0, wins: ${result.neighbor}.`,
      resultRows(context, result),
      {
        line: lineAt('nearest', result.neighbor),
        dropped,
        result: result.hex,
      },
    )
  } else {
    log.add(
      `The value is closer to ${result.neighbor}, so it goes there.`,
      resultRows(context, result),
      {
        line: lineAt('nearest', result.neighbor),
        dropped,
        result: result.hex,
      },
    )
  }
  return draftOf('Nearest', roundingCopy.nearest, context, log.moves)
}

export const buildNearMissStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const nearest = context.results.nearest
  const even = nearest.neighbor
  const odd = even === 'L' ? 'R' : 'L'
  const dropped = relationOf(context)
  log.add(
    `Nudge the value a hair past half, toward ${odd}.`,
    [
      row('The dropped part is now just past half.'),
      row(`${odd} is closer now, even though its last bit is 1.`),
    ],
    { line: lineAt('nearest', null), dropped },
  )
  log.add(
    `No longer a tie. The nearer neighbor wins: ${odd}.`,
    [
      row(`${odd} wins because it is closer.`, { result: true }),
      row(`The real input ${context.input} was exact half, so it still rounds to ${even}.`, {
        muted: true,
      }),
    ],
    { line: lineAt('nearest', odd), dropped, result: nearest.hex },
  )
  return draftOf('Near miss', roundingCopy.nearMiss, context, log.moves)
}

export const buildNothingStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const nearest = context.results.nearest
  log.add(
    'The value fits exactly. No digits are dropped.',
    [row('dropped digits: none'), row(`L = R = ${neighborText(context, context.lowerBits)}`)],
    { line: { marks: 'toward-zero' }, dropped: 'none' },
  )
  log.add(
    'Every method keeps the value. All four agree.',
    [row(`chop = up = down = nearest = ${nearest.hex}`, { result: true })],
    {
      line: { marks: 'toward-zero', selected: 'L', mode: 'nearest' },
      dropped: 'none',
      result: nearest.hex,
    },
  )
  return draftOf('Exact', roundingCopy.nothing, context, log.moves)
}

const tableOf = (context: RoundingContext): TableItem => {
  const nearest = context.results.nearest
  return {
    kind: 'table',
    columns: ['Method', 'Result (binary)', 'Hex', 'Decimal'],
    rows: roundingModes.map((mode) => {
      const result = context.results[mode]
      return {
        cells: [methodLabels[mode], result.spaced, result.hex, result.decimal],
        differs: result.bits !== nearest.bits,
      }
    }),
  }
}

export const buildCompareStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const nearest = context.results.nearest
  log.add('All four methods side by side.', [tableOf(context)], {
    line: {
      marks: 'both',
      midpoint: !context.exact,
      selected: context.exact ? 'L' : nearest.neighbor,
      mode: 'nearest',
    },
    dropped: relationOf(context),
    result: nearest.hex,
  })
  return draftOf('Compare', roundingCopy.compare, context, log.moves)
}
