// Builds each rounding step: digits, neighbors, middle, one step per method, ties and the comparison table.
import { type RoundingMode, roundingModes } from '../../../entities/ieee754'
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
import {
  decimalTextOf,
  lowerUnits,
  middleTextOf,
  neighborLabelOf,
  type RoundingContext,
  signedText,
  upperUnits,
} from './rounding-context'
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

const noLine: LineState = { marks: 'none', midpoint: false, selected: null, mode: null }

const row = (text: string, options: { result?: boolean; muted?: boolean } = {}): RowItem => ({
  kind: 'row',
  text,
  ...options,
})

export const unitWordOf = (context: RoundingContext, count: number): string => {
  const unit = context.base === 2 ? 'bit' : 'digit'
  return count === 1 ? unit : `${unit}s`
}

export const keptRuleOf = (context: RoundingContext): string => {
  const unit = unitWordOf(context, context.digits)
  return context.countMode === 'frac'
    ? `${context.digits} ${unit} after the point`
    : `${context.digits} significant ${unit}`
}

const valuesOf = (context: RoundingContext): Record<string, string> => ({
  value: context.demo.parsedInput,
  rule: keptRuleOf(context),
  format: context.format,
  unit: unitWordOf(context, 1),
  step: `${context.base}${superscript(context.quantumExponent)}`,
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
    moves,
  }
}

const droppedText = (context: RoundingContext): string =>
  context.exact ? '' : `${context.droppedShown}${context.droppedMore ? '…' : ''}`

const digitsItem = (context: RoundingContext): DigitsItem => ({
  kind: 'digits',
  kept: context.demo.kept,
  dropped: droppedText(context),
  ratio: context.droppedRatio,
  relation: relationLabels[context.relation],
})

const neighborText = (context: RoundingContext, units: bigint): string => {
  const text = signedText(context, units)
  return context.base === 2 ? `${text} = ${decimalTextOf(context, units)} in decimal` : text
}

export const buildDigitsStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const inputRows = [row(`input (${context.format}) = ${context.demo.parsedInput}`)]
  if (context.demo.inputDecimal !== null) {
    inputRows.push(row(`decimal value = ${context.demo.inputDecimal}`))
  }
  log.add(`Read the input as a ${context.format} number.`, inputRows)
  const caption = context.exact
    ? 'Nothing is dropped. The value already fits.'
    : `Keep ${keptRuleOf(context)}. The rest is dropped.`
  log.add(caption, [digitsItem(context)], { dropped: context.exact ? 'none' : '' })
  return draftOf('Digits', roundingCopy.digits, context, log.moves)
}

export const buildNeighborsStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  log.add(
    'Cut off the dropped part. That gives the neighbor nearer zero.',
    [row(neighborText(context, context.keptUnits))],
    { line: { marks: 'toward-zero' } },
  )
  log.add(
    'Add one step to the size to get the neighbor farther from zero.',
    [
      row(`step = ${context.base}${superscript(context.quantumExponent)}`),
      row(`other neighbor = ${neighborText(context, context.keptUnits + 1n)}`),
    ],
    { line: { marks: 'both' } },
  )
  log.add(
    'On the line, the lower neighbor is L and the higher neighbor is R.',
    [
      row(`L = ${signedText(context, lowerUnits(context))}`),
      row(`R = ${signedText(context, upperUnits(context))}`),
    ],
    { line: { marks: 'both' } },
  )
  return draftOf('Neighbors', roundingCopy.neighbors, context, log.moves)
}

export const buildMiddleStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  log.add(
    'The middle M is halfway between L and R.',
    [row(`M = (L + R) ÷ 2 = ${middleTextOf(context)}`)],
    { line: { marks: 'both', midpoint: true } },
  )
  const relation = relationLabels[context.relation]
  log.add(
    `Compare the dropped part with half. It is ${relation}.`,
    [
      row(`dropped = 0.${droppedText(context)} of one step`),
      row(`half = ${context.base === 2 ? '0.1' : '0.5'} of one step`),
      row(relation, { result: true }),
    ],
    { line: { marks: 'both', midpoint: true }, dropped: relation },
  )
  return draftOf('Middle', roundingCopy.middle, context, log.moves)
}

type DirectionMode = 'chop' | 'up' | 'down'

const methodIntro: Record<DirectionMode, string> = {
  chop: 'Chopping cuts off the dropped digits. The value moves toward zero.',
  up: 'Round up moves toward plus infinity. The result is never below the exact value.',
  down: 'Round down moves toward minus infinity. The result is never above the exact value.',
}

const methodRule: Record<DirectionMode, string> = {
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

const resultRows = (context: RoundingContext, mode: RoundingMode): WorkItem[] => {
  const { result, exactDecimal } = context.demo.results[mode]
  const decimalRows = exactDecimal === null ? [] : [row(`decimal value = ${exactDecimal}`)]
  return [
    row(`${neighborLabelOf(context, mode)} = ${result}`),
    ...decimalRows,
    row(result, { result: true }),
  ]
}

const chosenOptions = (context: RoundingContext, mode: RoundingMode) => ({
  line: lineAt(mode, neighborLabelOf(context, mode)),
  dropped: relationLabels[context.relation],
  result: context.demo.results[mode].result,
})

export const buildDirectionStep = (context: RoundingContext, mode: DirectionMode): StepDraft => {
  const log = createLog(context)
  const introRows: WorkItem[] = [row(methodRule[mode])]
  if (context.negative) {
    introRows.push(
      row('The number is negative, so the direction is mirrored on the line.', { muted: true }),
    )
  }
  log.add(methodIntro[mode], introRows, {
    line: lineAt(mode, null),
    dropped: relationLabels[context.relation],
  })
  log.add(
    `The value moves to ${neighborLabelOf(context, mode)}.`,
    resultRows(context, mode),
    chosenOptions(context, mode),
  )
  const names = { chop: 'Chop', up: 'Round up', down: 'Round down' } as const
  return draftOf(names[mode], roundingCopy[mode], context, log.moves)
}

const lastKeptDigit = (context: RoundingContext, label: 'L' | 'R'): string => {
  const units = label === 'L' ? lowerUnits(context) : upperUnits(context)
  return (units % BigInt(context.base)).toString(context.base)
}

// Round to nearest: pick the closer neighbor; on an exact tie pick the one with an even last digit.
export const buildNearestStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const label = neighborLabelOf(context, 'nearest')
  const dropped = relationLabels[context.relation]
  const waiting = { line: lineAt('nearest', null), dropped }
  log.add(
    `Compare with the middle. The dropped part is ${dropped}.`,
    [row(`dropped part is ${dropped}`)],
    waiting,
  )
  if (context.relation === 'half') {
    const unit = unitWordOf(context, 1)
    log.add(
      `A tie. Look at the last kept ${unit} of L and of R.`,
      [
        row(`last ${unit} of L = ${lastKeptDigit(context, 'L')}`),
        row(`last ${unit} of R = ${lastKeptDigit(context, 'R')}`),
      ],
      waiting,
    )
    log.add(
      `The neighbor with the even last ${unit} wins: ${label}.`,
      resultRows(context, 'nearest'),
      chosenOptions(context, 'nearest'),
    )
  } else {
    log.add(
      `The value is closer to ${label}, so it goes there.`,
      resultRows(context, 'nearest'),
      chosenOptions(context, 'nearest'),
    )
  }
  return draftOf('Nearest', roundingCopy.nearest, context, log.moves)
}

export const buildNearMissStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const even = neighborLabelOf(context, 'nearest')
  const odd = even === 'L' ? 'R' : 'L'
  const dropped = relationLabels[context.relation]
  log.add(
    `Nudge the value a hair past half, toward ${odd}.`,
    [
      row('The dropped part is now just past half.'),
      row(`${odd} is closer now, even though its last ${unitWordOf(context, 1)} is odd.`),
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
    {
      line: lineAt('nearest', odd),
      dropped,
      result: context.demo.results.nearest.result,
    },
  )
  return draftOf('Near miss', roundingCopy.nearMiss, context, log.moves)
}

export const buildNothingStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  const { result } = context.demo.results.nearest
  log.add(
    'The value fits exactly. Nothing is dropped.',
    [row('dropped digits: none'), row(`L = R = ${neighborText(context, context.keptUnits)}`)],
    { line: { marks: 'toward-zero' }, dropped: 'none' },
  )
  log.add(
    'Every method keeps the value. All four agree.',
    [row(`chop = up = down = nearest = ${result}`, { result: true })],
    { line: { marks: 'toward-zero', selected: 'L', mode: 'nearest' }, dropped: 'none', result },
  )
  return draftOf('Exact', roundingCopy.nothing, context, log.moves)
}

const tableOf = (context: RoundingContext): TableItem => {
  const nearest = context.demo.results.nearest.result
  const binary = context.base === 2
  return {
    kind: 'table',
    columns: ['Method', 'Result', ...(binary ? ['Decimal value'] : [])],
    rows: roundingModes.map((mode) => {
      const { result, exactDecimal } = context.demo.results[mode]
      return {
        cells: [methodLabels[mode], result, ...(binary ? [exactDecimal ?? ''] : [])],
        differs: result !== nearest,
      }
    }),
  }
}

export const buildCompareStep = (context: RoundingContext): StepDraft => {
  const log = createLog(context)
  log.add('All four methods side by side.', [tableOf(context)], {
    line: {
      marks: 'both',
      midpoint: !context.exact,
      selected: context.exact ? 'L' : neighborLabelOf(context, 'nearest'),
      mode: 'nearest',
    },
    dropped: relationLabels[context.relation],
    result: context.demo.results.nearest.result,
  })
  return draftOf('Compare', roundingCopy.compare, context, log.moves)
}
