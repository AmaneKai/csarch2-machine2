// Steps for values at the edges of the range: subnormals, underflow to zero and overflow.
import type { EncodeResult, RoundingMode } from '../ieee754'
import {
  addExponentTests,
  addHalvingRows,
  bitsFromHalving,
  createLog,
  draftFrom,
  fractionFieldWidth,
  halvingRows,
  type MoveLog,
  row,
  type StepDraft,
  signBlocks,
  type WorkItem,
} from '../../shared/lib/lesson'
import { modeLabels } from './mode-labels'
import { exponentStepCopy, specialCopy } from './special-copy'
import {
  buildFieldExponentStep,
  buildFieldFractionStep,
  chipsOf,
  draftOfSpecial,
  fillFor,
} from './special-steps'
import type { SpecialContext } from './special-types'

export const largestNormalText = '3.4028235 × 10³⁸'
export const smallestNormalText = '1.1754944 × 10⁻³⁸'
const smallestSubnormalText = '1.4012985 × 10⁻⁴⁵'
const exponentBias = 127

export type ModeRule = { outcome: boolean; text: string }

export const overflowRule = (mode: RoundingMode, negative: boolean): ModeRule => {
  if (mode === 'nearest') {
    return { outcome: true, text: 'Round to nearest always goes to infinity.' }
  }
  if (mode === 'chop') {
    return { outcome: false, text: 'Chopping never goes past the largest number.' }
  }
  if (mode === 'up') {
    return negative
      ? {
          outcome: false,
          text: 'Round up moves toward +∞. For a negative number that is toward zero, so it stops at the largest number.',
        }
      : { outcome: true, text: 'Round up moves toward +∞, so a positive number goes to infinity.' }
  }
  return negative
    ? { outcome: true, text: 'Round down moves toward −∞, so a negative number goes to infinity.' }
    : {
        outcome: false,
        text: 'Round down moves toward −∞. For a positive number that is toward zero, so it stops at the largest number.',
      }
}

export const underflowRule = (mode: RoundingMode, negative: boolean): ModeRule => {
  if (mode === 'nearest') {
    return { outcome: false, text: 'Round to nearest picks the closer one, which is 0.' }
  }
  if (mode === 'chop') {
    return { outcome: false, text: 'Chopping goes toward zero, so the result is zero.' }
  }
  if (mode === 'up') {
    return negative
      ? {
          outcome: false,
          text: 'Round up moves toward +∞. For a negative number that is toward zero, so the result is −0.',
        }
      : {
          outcome: true,
          text: 'Round up moves toward +∞, so a positive number goes up to the smallest subnormal.',
        }
  }
  return negative
    ? {
        outcome: true,
        text: 'Round down moves toward −∞, so a negative number goes down to the smallest negative subnormal.',
      }
    : {
        outcome: false,
        text: 'Round down moves toward −∞. For a positive number that is toward zero, so the result is 0.',
      }
}

const crossCheck = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(`Internal error: ${message}`)
}

const signWord = (context: SpecialContext): string => (context.negative ? '−' : '')

export const buildTooBigStep = (context: SpecialContext): StepDraft => {
  const log = createLog(signBlocks, chipsOf(context))
  log.add(`The largest normal number is about ${largestNormalText}.`, [
    row(`largest normal number ≈ ${largestNormalText}`),
  ])
  log.add(`${context.absoluteText} is larger than that.`, [
    row(`${context.absoluteText} > ${largestNormalText}`),
  ])
  return draftOfSpecial('Too big', specialCopy.tooBig, context, log.moves)
}

export const addChooseByModeMoves = (
  log: MoveLog,
  options: { mode: RoundingMode; negative: boolean; toInfinity: boolean },
): void => {
  const { mode, negative, toInfinity } = options
  const rule = overflowRule(mode, negative)
  crossCheck(rule.outcome === toInfinity, 'the overflow rule differs from the core')
  log.add('Overflow has two possible answers.', [
    row('answers: infinity or the largest normal number'),
  ])
  log.add(`The mode and the sign decide. The mode is ${modeLabels[mode]}.`, [
    row(`mode: ${modeLabels[mode]}, sign: ${negative ? 'minus' : 'plus'}`),
    row(rule.text),
  ])
  const answer = toInfinity ? 'infinity' : 'the largest number'
  const sign = negative ? '−' : ''
  const resultText = toInfinity ? `${sign}Infinity` : `${sign}${largestNormalText}`
  log.add(`The core applied this rule. The result is ${answer}.`, [
    row(resultText, { result: true }),
  ])
}

export const buildChooseByModeStep = (context: SpecialContext): StepDraft => {
  const log = createLog(signBlocks, chipsOf(context))
  addChooseByModeMoves(log, {
    mode: context.mode,
    negative: context.negative,
    toInfinity: context.conversion.kind === 'inf',
  })
  return draftOfSpecial('By mode', specialCopy.chooseByMode, context, log.moves)
}

export const buildOverflowExponentStep = (context: SpecialContext): StepDraft => {
  if (context.conversion.kind === 'inf') {
    return buildFieldExponentStep(context, specialCopy.exponentField.infinity)
  }
  const log = createLog(signBlocks, chipsOf(context))
  const count = context.exponentField - exponentBias
  log.add(`The largest number has count ${count}. Add the bias ${exponentBias}.`, [
    row(`${count} + ${exponentBias} = ${context.exponentField}`),
  ])
  addExponentTests(log, context.exponentField, (litSum) => chipsOf(context, { exponent: litSum }))
  return draftFrom('Store exp', exponentStepCopy, fillFor(context, { e: String(count) }), log.moves)
}

export const buildOverflowFractionStep = (context: SpecialContext): StepDraft => {
  if (context.conversion.kind === 'inf') {
    return buildFieldFractionStep(context, specialCopy.fractionField.infinity, {
      caption: 'Infinity has no digits. Its fraction field is all zeros.',
      rows: [row('infinity: the fraction is all zeros')],
    })
  }
  return buildFieldFractionStep(context, specialCopy.fractionField.largest, {
    caption: 'The largest number has a fraction of all ones.',
    rows: [row('largest number: the fraction is all ones')],
  })
}

export const buildTooSmallStep = (context: SpecialContext): StepDraft => {
  const log = createLog(signBlocks, chipsOf(context))
  log.add(`The smallest normal number is about ${smallestNormalText}.`, [
    row(`smallest normal number ≈ ${smallestNormalText}`),
  ])
  log.add(`${context.absoluteText} is smaller than that.`, [
    row(`${context.absoluteText} < ${smallestNormalText}`),
  ])
  log.add('Below it, the exponent field is 0 and there is no hidden 1.', [
    row('exponent field = 00000000, no hidden 1'),
  ])
  return draftOfSpecial('Too small', specialCopy.tooSmall, context, log.moves)
}

const requireScale = (context: SpecialContext) => {
  if (context.scale === null) throw new Error('A subnormal lesson needs the scaled count.')
  return context.scale
}

export const buildScaleStep = (context: SpecialContext): StepDraft => {
  const scale = requireScale(context)
  const log = createLog(signBlocks, chipsOf(context))
  log.add(`The smallest step is 2⁻¹⁴⁹, about ${smallestSubnormalText}.`, [
    row(`step = 2⁻¹⁴⁹ ≈ ${smallestSubnormalText}`),
  ])
  log.add('Divide the value by the step. That gives the count.', [
    row(`${context.absoluteText} ÷ 2⁻¹⁴⁹ = ${scale.countText}`),
  ])
  return draftOfSpecial('Scale', specialCopy.scale, context, log.moves)
}

const countDecision = (encoding: EncodeResult): string => {
  const { mode, incremented, remainderClass } = encoding
  if (mode === 'chop') return 'Chop drops the part after the point. Keep the whole count.'
  if (mode === 'nearest') {
    if (remainderClass === 'below-half') return 'Below half, so round down. Keep the whole count.'
    if (remainderClass === 'above-half') return 'Above half, so round up. Add 1 to the count.'
    return incremented
      ? 'Exactly half. Ties go to the even count. Add 1 so the count is even.'
      : 'Exactly half. Ties go to the even count. The count is already even, so keep it.'
  }
  return incremented
    ? 'This mode rounds away from zero here. Add 1 to the count.'
    : 'This mode rounds toward zero here. Keep the whole count.'
}

const countComparison = (remainderClass: string): string => {
  if (remainderClass === 'below-half') return 'less than half of one step'
  if (remainderClass === 'half') return 'exactly half of one step'
  return 'more than half of one step'
}

export type CountRound = {
  encoding: EncodeResult
  floor: bigint
  chosen: bigint
  carried: boolean
}

export const countRoundOf = (encoding: EncodeResult): CountRound => {
  const floor = BigInt(`0b${encoding.keptBits}`)
  const chosen = floor + (encoding.incremented ? 1n : 0n)
  return { encoding, floor, chosen, carried: chosen === 1n << BigInt(fractionFieldWidth) }
}

export const addCountRoundMoves = (log: MoveLog, round: CountRound): void => {
  const { encoding } = round
  const dropped = `0.${encoding.droppedBits}${encoding.droppedBitsTruncated ? '…' : ''}`
  log.add('Keep the whole count. The rest is dropped.', [
    row(`whole count = ${round.floor}`),
    row(`dropped part = ${dropped}`),
  ])
  const decision = countDecision(encoding)
  const rounded = row(`rounded count = ${round.chosen}`, { result: true })
  const decisionRows = [
    row(`mode: ${modeLabels[encoding.mode]}`),
    row(`the dropped part is ${countComparison(encoding.remainderClass)}`),
    row(decision),
  ]
  log.add(decision, round.carried ? decisionRows : [...decisionRows, rounded])
  if (round.carried) {
    log.add('The count reached 2²³. That is the smallest normal number.', [
      row('2²³ = 8388608'),
      row('exponent field = 00000001, fraction = all 0'),
      rounded,
    ])
  }
}

export const buildRoundCountStep = (context: SpecialContext): StepDraft => {
  const scale = requireScale(context)
  const log = createLog(signBlocks, chipsOf(context))
  addCountRoundMoves(log, {
    encoding: context.conversion.encoding,
    floor: scale.rounding.floor,
    chosen: scale.chosen,
    carried: scale.carried,
  })
  return draftOfSpecial('Round', specialCopy.roundCount, context, log.moves)
}

export const addHalvingMoves = (log: MoveLog, count: bigint, fractionBits: string): void => {
  const rows = halvingRows(count)
  addHalvingRows(log, rows)
  const bits = bitsFromHalving(rows)
  log.add(`Read the remainders from the bottom up. That gives ${bits}.`, [
    row(`remainders, bottom to top: ${bits}`),
  ])
  const padding = fractionFieldWidth - bits.length
  const caption =
    padding === 0
      ? 'The count already has 23 bits.'
      : `Pad on the left with ${padding} zeros to make 23 bits.`
  log.add(caption, [{ kind: 'minis', digits: fractionBits, filled: fractionFieldWidth, fresh: 0 }])
}

export type SubnormalFractionVariant = 'subnormal' | 'subnormalCarry' | 'subnormalZero'

export const addSubnormalFractionMoves = (
  log: MoveLog,
  count: { chosen: bigint; carried: boolean },
  fractionBits: string,
): SubnormalFractionVariant => {
  const fullMinis: WorkItem = {
    kind: 'minis',
    digits: fractionBits,
    filled: fractionFieldWidth,
    fresh: 0,
  }
  if (count.carried) {
    log.add('The count reached 2²³ = 8388608. It does not fit in 23 bits.', [
      row('count = 8388608'),
    ])
    log.add('The fraction field is all zeros. The carry goes into the exponent field.', [fullMinis])
    return 'subnormalCarry'
  }
  if (count.chosen === 0n) {
    log.add('The rounded count is 0, so there are no steps to store.', [row('count = 0')])
    log.add('Fill all 23 places with zeros.', [fullMinis])
    return 'subnormalZero'
  }
  log.add(`The count to store is ${count.chosen}.`, [row(`count = ${count.chosen}`)])
  addHalvingMoves(log, count.chosen, fractionBits)
  return 'subnormal'
}

export const buildSubnormalFractionStep = (context: SpecialContext): StepDraft => {
  const scale = requireScale(context)
  const base = chipsOf(context)
  const log = createLog(signBlocks, {
    ...base,
    fraction: `0 / ${fractionFieldWidth}`,
  })
  const variant = addSubnormalFractionMoves(log, scale, context.fractionBits)
  const last = log.moves.at(-1)
  if (last) last.chips = [base.sign, '', `${fractionFieldWidth} / ${fractionFieldWidth}`, '']
  return draftOfSpecial('Store frac', specialCopy.fractionField[variant], context, log.moves)
}

export const buildSubnormalExponentStep = (context: SpecialContext): StepDraft => {
  const scale = requireScale(context)
  let copy: keyof typeof specialCopy.exponentField = 'subnormal'
  let intro = 'A subnormal number has exponent field 0. Find the subnormal row in the table.'
  if (scale.carried) {
    copy = 'subnormalCarry'
    intro = 'The carry makes the exponent field 1. Find the normal row in the table.'
  } else if (scale.chosen === 0n) {
    copy = 'subnormalZero'
    intro = 'The result is zero, so the exponent field is 0. Find the zero row.'
  }
  return buildFieldExponentStep(context, specialCopy.exponentField[copy], intro)
}

export const buildTooSmallEvenStep = (context: SpecialContext): StepDraft => {
  const rule = underflowRule(context.mode, context.negative)
  const smallest = context.fractionBits.endsWith('1') && context.exponentField === 0
  crossCheck(rule.outcome === smallest, 'the underflow rule differs from the core')
  const log = createLog(signBlocks, chipsOf(context))
  log.add(`The smallest subnormal number is about ${smallestSubnormalText}.`, [
    row(`smallest subnormal ≈ ${smallestSubnormalText}`),
  ])
  log.add(`${context.absoluteText} is at most half of that.`, [
    row(`${context.absoluteText} ≤ ${smallestSubnormalText} ÷ 2`),
  ])
  const resultText = smallest ? 'the smallest subnormal' : 'zero'
  log.add(`The mode decides between 0 and the smallest subnormal. The core chose ${resultText}.`, [
    row(`mode: ${modeLabels[context.mode]}`),
    row(rule.text),
    row(`${context.hex} = ${signWord(context)}${smallest ? smallestSubnormalText : '0'}`, {
      result: true,
    }),
  ])
  return draftOfSpecial('Too small', specialCopy.tooSmallEvenSubnormal, context, log.moves)
}
