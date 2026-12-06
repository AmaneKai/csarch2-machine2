// Builds each conversion step: sign, to binary, normalize, round, exponent, fraction, result.
import { exponentBias } from '../../../entities/ieee754'
import { addRoundMoves, roundInfoOf } from '../../../entities/lesson'
import {
  addDoublingRows,
  addExponentTests,
  addFractionMoves,
  addHalvingRows,
  addResultMoves,
  createLog,
  decimalText,
  decimalTextWithPoint,
  doublingTape,
  draftFrom,
  exponentBlocks,
  fractionFieldWidth,
  gapRow,
  type Move,
  maximumNormalizeMoves,
  type NamedChips,
  row,
  shiftedText,
  signBlocks,
  type StepDraft,
} from '../../../shared/lib/lesson'
import { superscript } from '../../../shared/lib/text'
import type { ConvertContext } from './convert-context'
import { convertCopy, type CopyValues, fillCopy } from './convert-copy'

export const copyValuesOf = (context: ConvertContext): CopyValues => ({
  value: context.input,
  abs: decimalText(context.value.numerator, context.value.denominator),
  e: context.plan.exponent,
  biased: context.biased,
  n: context.plan.places,
  mode: context.mode,
})

const draftOf = (
  name: string,
  copy: { title: string; paragraphs: readonly [string, string]; why: string },
  values: CopyValues,
  moves: Move[],
  secondParagraph?: string,
): StepDraft =>
  draftFrom(name, copy, (template) => fillCopy(template, values), moves, secondParagraph)

const chipsOf = (context: ConvertContext, changes: Partial<NamedChips> = {}): NamedChips => ({
  sign: String(context.conversion.encoding.sign),
  exponent: '',
  fraction: '',
  hex: '',
  ...changes,
})

export const buildSignStep = (context: ConvertContext): StepDraft => {
  const sign = context.conversion.encoding.sign
  const caption = context.negative
    ? 'The number has a minus sign, so the sign bit is 1. Place it.'
    : 'The number has no minus sign, so the sign bit is 0. Place it.'
  const log = createLog(signBlocks, chipsOf(context))
  log.add(caption, [row(context.input), row(`sign bit = ${sign}`)])
  const second = context.negative ? convertCopy.sign.negativeSecond : undefined
  return draftOf('Sign', convertCopy.sign, copyValuesOf(context), log.moves, second)
}

const isPowerOfTwo = (value: bigint): boolean => value > 0n && (value & (value - 1n)) === 0n

const greatestCommonDivisor = (a: bigint, b: bigint): bigint =>
  b === 0n ? a : greatestCommonDivisor(b, a % b)

const fractionEndsLater = (context: ConvertContext): boolean => {
  const divisor = greatestCommonDivisor(context.fractionNumerator, context.value.denominator)
  return isPowerOfTwo(context.value.denominator / divisor)
}

const addWholePartMoves = (context: ConvertContext, log: ReturnType<typeof createLog>): void => {
  if (context.halving.length === 0) {
    log.add('The whole part is 0, so its binary is 0.', [row('whole part = 0, so its binary is 0')])
    return
  }
  addHalvingRows(log, context.halving)
  const bits = context.wholeBits
  log.add(`Read the remainders from the bottom up. That gives ${bits}.`, [
    row(`remainders, bottom to top: ${bits}`),
  ])
}

const addFractionPartMoves = (context: ConvertContext, log: ReturnType<typeof createLog>): void => {
  const { doubling } = context
  if (context.fractionNumerator === 0n) {
    log.add('The fraction part is 0, so it has no digits.', [
      row('fraction part = 0, so no digits'),
    ])
    return
  }
  if (doubling.skipped) {
    const message = 'The whole part already gives 24 digits. The rest is rounded later.'
    log.add(message, [row('24 digits are already enough')])
    return
  }
  const closing = row(
    doubling.endedExactly
      ? 'the fraction is now 0, so we stop'
      : fractionEndsLater(context)
        ? '…and more digits follow'
        : '…and it never ends',
    { muted: true },
  )
  addDoublingRows(log, doubling.rows, doublingTape(doubling), closing)
  log.add(`Read the digits from the top down. That gives .${doubling.digits}.`, [
    row(`digits, top to bottom: .${doubling.digits}`),
  ])
}

// Converts the whole part by repeated division by 2 and the fractional part by repeated multiplication by 2.
export const buildToBinaryStep = (context: ConvertContext): StepDraft => {
  const values = copyValuesOf(context)
  const log = createLog(signBlocks, chipsOf(context))
  const fractionText = decimalTextWithPoint(
    context.fractionNumerator,
    context.value.denominator,
  ).replace(/^(\d+)\.0$/, '$1')
  const split = `${values.abs} = ${context.whole} + ${fractionText}`
  log.add(`Split ${values.abs} into a whole part and a fraction part.`, [row(split)])
  addWholePartMoves(context, log)
  addFractionPartMoves(context, log)
  const { wholeBits, doubling } = context
  const joined = doubling.digits === '' ? wholeBits : `${wholeBits}.${doubling.digits}`
  log.add(`Put the parts together: ${joined}.`, [row(joined, { result: true })])
  return draftOf('To binary', convertCopy.toBinary, values, log.moves)
}

const normalizeShifts = (places: number): (number | 'jump')[] => {
  const singles = Array.from({ length: places }, (_, index) => index + 1)
  if (places + 1 <= maximumNormalizeMoves) return singles
  return [1, 2, 3, 'jump', places]
}

// Shifts the binary point until the number reads 1.xxx x 2^e.
export const buildNormalizeStep = (context: ConvertContext): StepDraft => {
  const { plan } = context
  const log = createLog(signBlocks, chipsOf(context))
  const sign = plan.direction === 'left' ? 1 : -1
  const direction = plan.direction
  const startText = shiftedText(plan, 0)
  if (plan.places === 0) {
    log.add('One 1 is already in front of the point. The count is 0.', [
      row(`${startText} × 2⁰`, { result: true }),
    ])
    return draftOf('Normalize', convertCopy.normalize, copyValuesOf(context), log.moves)
  }
  log.add(`Start from the binary number ${startText}.`, [row(startText)])
  for (const shift of normalizeShifts(plan.places)) {
    if (shift === 'jump') {
      const skipped = plan.places - 4
      log.add(`Slide the point ${skipped} more places at once.`, [gapRow(skipped, 'places')])
      continue
    }
    const text = `${shiftedText(plan, shift)} × 2${superscript(sign * shift)}`
    const isFinal = shift === plan.places
    const caption = isFinal
      ? `One 1 is now in front of the point. The count is ${plan.exponent}.`
      : `Move the point one place ${direction}. That is × 2${superscript(sign * shift)}.`
    log.add(caption, [row(text, { result: isFinal })])
  }
  return draftOf('Normalize', convertCopy.normalize, copyValuesOf(context), log.moves)
}

export const buildRoundStep = (context: ConvertContext): StepDraft => {
  const log = createLog(signBlocks, chipsOf(context))
  addRoundMoves(log, roundInfoOf(context.conversion.encoding))
  return draftOf('Round', convertCopy.round, copyValuesOf(context), log.moves)
}

// Adds the bias 127 to e and writes the 8-bit exponent field.
export const buildExponentStep = (context: ConvertContext): StepDraft => {
  const values = { ...copyValuesOf(context), e: context.finalExponent }
  const log = createLog(signBlocks, chipsOf(context))
  const biasText = `${context.finalExponent} + ${exponentBias} = ${context.biased}`
  log.add(`Add the bias ${exponentBias} to the count ${context.finalExponent}.`, [row(biasText)])
  addExponentTests(log, context.biased, (litSum) => chipsOf(context, { exponent: litSum }))
  return draftOf('Store exp', convertCopy.exponent, values, log.moves)
}

export const exponentBlockCount = exponentBlocks

export const buildFractionStep = (context: ConvertContext): StepDraft => {
  const copied = context.fractionBits.replace(/0+$/, '')
  const baseChips = chipsOf(context, { exponent: String(context.biased) })
  const log = createLog(signBlocks + exponentBlocks, baseChips)
  const significand = copied === '' ? '1' : `1.${copied}`
  addFractionMoves(log, {
    bits: context.fractionBits,
    base: signBlocks + exponentBlocks,
    intro: {
      caption: 'The number starts with 1. We hide it, because it is always there.',
      rows: [
        row(`significand = ${significand}`),
        row(`hide the 1 → ${copied === '' ? '(no digits)' : copied}`),
      ],
    },
    chipsFor: (filled) => ({ ...baseChips, fraction: `${filled} / ${fractionFieldWidth}` }),
  })
  return draftOf('Store frac', convertCopy.fraction, copyValuesOf(context), log.moves)
}

export const buildResultStep = (context: ConvertContext): StepDraft => {
  const chips = chipsOf(context, {
    exponent: String(context.biased),
    fraction: `${fractionFieldWidth} / ${fractionFieldWidth}`,
  })
  const log = createLog(32, chips)
  addResultMoves(log, { bits: context.bits, hex: context.conversion.hex, chips })
  return draftOf('Result', convertCopy.result, copyValuesOf(context), log.moves)
}
