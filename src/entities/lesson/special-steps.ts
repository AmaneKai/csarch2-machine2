// Steps for zero, Infinity and NaN, whose bit patterns are fixed rather than calculated.
import {
  addExponentTests,
  addFractionMoves,
  addResultMoves,
  createLog,
  draftFrom,
  exponentBlocks,
  type FieldRowId,
  fieldRowFor,
  fillTemplate,
  fractionFieldWidth,
  type NamedChips,
  row,
  type StepDraft,
  signBlocks,
  type WorkItem,
} from '../../shared/lib/lesson'
import { modeLabels } from './mode-labels'
import { resultStepCopy, signStepCopy, specialCopy } from './special-copy'
import type { PatternContext, SpecialContext } from './special-types'

type CopyBlock = { title: string; paragraphs: readonly [string, string]; why: string }

export const chipsOf = (
  context: PatternContext,
  changes: Partial<NamedChips> = {},
): NamedChips => ({
  ...(context.layout?.base ?? { sign: String(context.sign), exponent: '', fraction: '', hex: '' }),
  ...changes,
})

const fractionChange = (context: PatternContext, text: string): Partial<NamedChips> =>
  context.layout ? {} : { fraction: text }

export const fillFor =
  (context: PatternContext, extra: Record<string, string> = {}) =>
  (template: string): string =>
    fillTemplate(template, {
      value: context.input,
      abs: context.absoluteText,
      biased: String(context.exponentField),
      e: '0',
      mode: modeLabels[context.mode],
      ...extra,
    })

export const draftOfSpecial = (
  name: string,
  copy: CopyBlock,
  context: PatternContext,
  moves: StepDraft['moves'],
  extra: Record<string, string> = {},
  secondParagraph?: string,
): StepDraft => draftFrom(name, copy, fillFor(context, extra), moves, secondParagraph)

const plusOrMinus = (context: SpecialContext): 'minus' | 'plus' =>
  context.negative ? 'minus' : 'plus'

const signCaption = (context: SpecialContext): string => {
  const sign = context.sign
  if (context.kind === 'zero') {
    return `${context.input} is ${plusOrMinus(context)} zero. The sign bit is ${sign}. Place it.`
  }
  if (context.kind === 'infinity') {
    return `${context.input} is ${plusOrMinus(context)} infinity. The sign bit is ${sign}. Place it.`
  }
  if (context.kind === 'nan') {
    return `NaN has no sign. The core stores sign bit ${sign}. Place it.`
  }
  return context.negative
    ? 'The number has a minus sign, so the sign bit is 1. Place it.'
    : 'The number has no minus sign, so the sign bit is 0. Place it.'
}

const signSecondParagraph = (context: SpecialContext): string | undefined => {
  const copy = specialCopy.signSecond
  if (context.kind === 'zero') return context.negative ? copy.zeroMinus : copy.zeroPlus
  if (context.kind === 'infinity') return context.negative ? copy.infinityMinus : copy.infinityPlus
  if (context.kind === 'nan') return copy.nan
  return context.negative ? signStepCopy.negativeSecond : undefined
}

const signNotes = (context: SpecialContext): WorkItem[] => {
  if (context.kind === 'zero') {
    return [
      row('+0 is 0x00000000. −0 is 0x80000000. They are different bit patterns.', { muted: true }),
    ]
  }
  if (context.kind === 'nan') return [row('the core reports sign bit 0 for NaN', { muted: true })]
  return []
}

export const buildSpecialSignStep = (context: SpecialContext): StepDraft => {
  const log = createLog(signBlocks, chipsOf(context))
  log.add(signCaption(context), [
    row(context.input),
    row(`sign bit = ${context.sign}`),
    ...signNotes(context),
  ])
  return draftOfSpecial('Sign', signStepCopy, context, log.moves, {}, signSecondParagraph(context))
}

const meaningOf: Record<FieldRowId, string> = {
  zero: 'zero',
  subnormal: 'subnormal',
  normal: 'normal',
  infinity: 'infinity',
  nan: 'NaN',
}

export const activeFieldRow = (context: PatternContext): FieldRowId =>
  fieldRowFor(context.exponentField, Number.parseInt(context.fractionBits, 2))

export const buildFieldExponentStep = (
  context: PatternContext,
  copy: CopyBlock,
  intro?: string,
): StepDraft => {
  const active = activeFieldRow(context)
  const log = createLog(signBlocks, chipsOf(context), context.layout?.toList)
  log.add(intro ?? `Find the ${meaningOf[active]} row in the table.`, [{ kind: 'fields', active }])
  addExponentTests(log, context.exponentField, (litSum) => chipsOf(context, { exponent: litSum }))
  return draftOfSpecial(context.layout?.names.exponent ?? 'Store exp', copy, context, log.moves)
}

export const buildFieldFractionStep = (
  context: PatternContext,
  copy: CopyBlock,
  intro: { caption: string; rows: WorkItem[] },
): StepDraft => {
  const base = chipsOf(context, { exponent: String(context.exponentField) })
  const log = createLog(signBlocks + exponentBlocks, base, context.layout?.toList)
  addFractionMoves(log, {
    bits: context.fractionBits,
    base: signBlocks + exponentBlocks,
    intro,
    chipsFor: (filled) => ({
      ...base,
      ...fractionChange(context, `${filled} / ${fractionFieldWidth}`),
    }),
  })
  return draftOfSpecial(context.layout?.names.fraction ?? 'Store frac', copy, context, log.moves)
}

export const buildSpecialResultStep = (context: PatternContext, assemble: boolean): StepDraft => {
  const chips = chipsOf(context, {
    exponent: String(context.exponentField),
    ...fractionChange(context, `${fractionFieldWidth} / ${fractionFieldWidth}`),
  })
  const log = createLog(assemble ? signBlocks + exponentBlocks : 32, chips, context.layout?.toList)
  if (assemble) {
    log.add('Place all the bits next to each other.', [row(context.spaced)], { placed: 32, chips })
  }
  addResultMoves(log, { bits: context.bits, hex: context.hex, chips, placed: 32 })
  return draftFrom(
    context.layout?.names.result ?? 'Result',
    resultStepCopy,
    fillFor(context),
    log.moves,
  )
}

export type ZeroLikeKind = 'zero' | 'infinity' | 'nan'

const zeroLikeFractionRows: Record<ZeroLikeKind, WorkItem[]> = {
  zero: [row('zero: the fraction is all zeros')],
  infinity: [row('infinity: the fraction is all zeros')],
  nan: [row('NaN: the fraction is not all zeros'), row('first bit 1: a quiet NaN')],
}

const zeroLikeFractionCaption: Record<ZeroLikeKind, string> = {
  zero: 'Zero has no digits. Its fraction field is all zeros.',
  infinity: 'Infinity has no digits. Its fraction field is all zeros.',
  nan: 'NaN needs a fraction that is not all zeros. The first bit is 1.',
}

export const buildZeroLikeExponentStep = (context: PatternContext, kind: ZeroLikeKind): StepDraft =>
  buildFieldExponentStep(context, specialCopy.exponentField[kind])

export const buildZeroLikeFractionStep = (context: PatternContext, kind: ZeroLikeKind): StepDraft =>
  buildFieldFractionStep(context, specialCopy.fractionField[kind], {
    caption: zeroLikeFractionCaption[kind],
    rows: zeroLikeFractionRows[kind],
  })

export const buildZeroLikeSteps = (context: SpecialContext): StepDraft[] => {
  const kind = context.kind
  if (kind !== 'zero' && kind !== 'infinity' && kind !== 'nan') {
    throw new Error(`${kind} is not a zero, infinity or NaN lesson.`)
  }
  return [
    buildSpecialSignStep(context),
    buildZeroLikeExponentStep(context, kind),
    buildZeroLikeFractionStep(context, kind),
    buildSpecialResultStep(context, false),
  ]
}
