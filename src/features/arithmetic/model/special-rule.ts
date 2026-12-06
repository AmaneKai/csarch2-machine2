// Lesson for special operands (NaN, Infinity, zero): shows the rule that decides the result instead of doing bit arithmetic.
import {
  type ArithmeticResult,
  arithmetic,
  assertRoundingMode,
  decodeBits,
  type RoundingMode,
  toBinaryField,
} from '../../../entities/ieee754'
import {
  buildFieldExponentStep,
  buildSpecialResultStep,
  buildZeroLikeExponentStep,
  buildZeroLikeFractionStep,
  type PatternContext,
} from '../../../entities/lesson'
import {
  addFractionMoves,
  applyExponentLabels,
  createLog,
  draftFrom,
  fieldRowFor,
  fillTemplate,
  type Lesson,
  row,
  signBlocks,
  type StepDraft,
  type WorkItem,
} from '../../../shared/lib/lesson'
import { addChipDefinitions } from './add'
import { operandInputOf } from './add-context'
import { addChipList, addChips } from './add-steps'
import { decodeRows, summaryRow } from './operand-rows'
import { type ArithOperation, isSpecialPair, ruleIndexFor, rulesFor } from './operand-rules'

export type SpecialRuleLesson = Lesson & {
  a: string
  b: string
  op: ArithOperation
  mode: RoundingMode
  kind: 'special-rule'
  bits: string
  hex: string
}

export const specialRuleCopy = {
  operands: {
    title: 'Read both numbers',
    paragraphs: [
      'Each number has a sign, an exponent and a fraction.',
      'Match each number to a row of the table. Zero, infinity and NaN have their own rows.',
    ],
    why: 'The row tells us if the normal steps can be used at all.',
  },
  rule: {
    title: 'Check for special values',
    paragraphs: [
      'Zero, infinity and NaN follow fixed rules. They skip the normal steps.',
      'Find the rule in the table. It gives the result at once.',
    ],
    why: 'Fixed rules give the same result on every machine.',
  },
  copyExponent: {
    title: 'Copy the stored exponent',
    paragraphs: [
      'The result is exactly the other number. Its stored exponent is {biased}.',
      'Test each place value from 128 down to 1. If it fits, write 1 and subtract.',
    ],
    why: 'Adding zero changes nothing, so every bit of the other number is kept.',
  },
  copyFraction: {
    title: 'Copy the fraction',
    paragraphs: [
      'The fraction field of the result is the same as the fraction of the other number.',
      'Copy the digits into the 23-bit field. Fill the rest with zeros.',
    ],
    why: 'The result is exactly the other number, so no rounding is needed.',
  },
} as const

type RuleContext = {
  result: ArithmeticResult
  a: string
  b: string
  op: ArithOperation
  mode: RoundingMode
  ruleIndex: number
}

export type SpecialRuleClassification =
  | { kind: 'invalid'; error: string }
  | { kind: 'none' }
  | { kind: 'special'; context: RuleContext }

export const classifySpecialRule = (
  a: string,
  b: string,
  op: ArithOperation,
  mode: RoundingMode,
): SpecialRuleClassification => {
  assertRoundingMode(mode)
  const computed = arithmetic(operandInputOf(a), operandInputOf(b), op, mode, 'exact')
  if (!computed.ok) return { kind: 'invalid', error: computed.error }
  const [left, right] = computed.value.operands
  if (!isSpecialPair(op, left.decoded, right.decoded)) return { kind: 'none' }
  const ruleIndex = ruleIndexFor(op, left.decoded, right.decoded)
  return {
    kind: 'special',
    context: { result: computed.value, a: a.trim(), b: b.trim(), op, mode, ruleIndex },
  }
}

const patternOf = (context: RuleContext): PatternContext => {
  const { result } = context
  const decoded = decodeBits(result.bits)
  return {
    input: `${context.a} ${context.op === 'add' ? '+' : '×'} ${context.b}`,
    absoluteText: result.hex,
    mode: context.mode,
    sign: decoded.sign,
    negative: decoded.sign === 1,
    exponentField: decoded.exponentField,
    fractionBits: toBinaryField(decoded.fraction, 23),
    bits: result.bits.toString(2).padStart(32, '0'),
    hex: result.hex,
    spaced: result.spacedBinary,
    layout: {
      base: addChips(context, {}),
      toList: addChipList,
      names: { exponent: 'Store exp', fraction: 'Store frac', result: 'Result' },
    },
  }
}

const buildOperandsStep = (context: RuleContext): StepDraft => {
  const [a, b] = context.result.operands
  const log = createLog(0, addChips(context, {}), addChipList)
  const rowOfA = fieldRowFor(a.decoded.exponentField, a.decoded.fraction)
  const rowOfB = fieldRowFor(b.decoded.exponentField, b.decoded.fraction)
  log.add(`Read A. It is ${a.hex}.`, [...decodeRows(a), { kind: 'fields', active: rowOfA }], {
    chips: addChips(context, { b: false }),
  })
  const fieldsIndex = log.items.length - 1
  log.items[fieldsIndex] = { kind: 'fields', active: rowOfB, secondary: rowOfA }
  log.add(`Read B. It is ${b.hex}.`, decodeRows(b))
  log.add('Now we know what kind of number each one is.', [
    row(summaryRow(a)),
    row(summaryRow(b), { result: true }),
  ])
  return draftFrom('Operands', specialRuleCopy.operands, (template) => template, log.moves)
}

const resultWords = (context: RuleContext): string => {
  const kind = decodeBits(context.result.bits).kind
  if (kind === 'nan') return 'NaN'
  if (kind === 'inf') return 'infinity'
  if (kind === 'zero') return 'zero'
  return 'the other number'
}

const buildRuleStep = (context: RuleContext): StepDraft => {
  const rules = rulesFor(context.op)
  const rule = rules[context.ruleIndex]
  const log = createLog(0, addChips(context, {}), addChipList)
  const table = (active: number): WorkItem => ({ kind: 'rules', rows: [...rules], active })
  log.add('Look for the rule that fits both numbers.', [table(-1)])
  log.items[0] = table(context.ruleIndex)
  const notes: WorkItem[] = [row(`${rule.operands} → ${rule.result}`)]
  if (context.result.flags.invalid)
    notes.push(row('this sets the invalid operation flag', { muted: true }))
  log.add(`This rule fits. The result is ${resultWords(context)}.`, notes)
  log.add(`The core gives the result ${context.result.hex}.`, [
    row(context.result.hex, { result: true }),
  ])
  return draftFrom('Special', specialRuleCopy.rule, (template) => template, log.moves)
}

const buildCopyExponentStep = (pattern: PatternContext): StepDraft => {
  const exponent = buildFieldExponentStep(
    pattern,
    specialRuleCopy.copyExponent,
    'The result is the other number. Find its row in the table.',
  )
  const fill = (template: string) =>
    fillTemplate(template, { biased: String(pattern.exponentField) })
  return {
    ...exponent,
    title: fill(specialRuleCopy.copyExponent.title),
    paragraphs: [
      fill(specialRuleCopy.copyExponent.paragraphs[0]),
      fill(specialRuleCopy.copyExponent.paragraphs[1]),
    ],
    why: fill(specialRuleCopy.copyExponent.why),
  }
}

const buildCopyFractionStep = (pattern: PatternContext): StepDraft => {
  const copied = pattern.fractionBits.replace(/0+$/, '')
  const base = pattern.layout?.base ?? { sign: '', exponent: '', fraction: '', hex: '' }
  const chips = { ...base, exponent: String(pattern.exponentField) }
  const log = createLog(signBlocks + 8, chips, pattern.layout?.toList)
  addFractionMoves(log, {
    bits: pattern.fractionBits,
    base: signBlocks + 8,
    intro: {
      caption: 'Copy the fraction of the other number.',
      rows: [row(`fraction = ${copied === '' ? '(all zeros)' : pattern.fractionBits}`)],
    },
    chipsFor: () => chips,
  })
  return draftFrom('Store frac', specialRuleCopy.copyFraction, (template) => template, log.moves)
}

const storeSteps = (pattern: PatternContext): StepDraft[] => {
  const row = fieldRowFor(pattern.exponentField, Number.parseInt(pattern.fractionBits, 2))
  if (row === 'zero' || row === 'infinity' || row === 'nan') {
    const kind = row
    return [
      buildZeroLikeExponentStep(pattern, kind),
      buildZeroLikeFractionStep(pattern, kind),
      buildSpecialResultStep(pattern, false),
    ]
  }
  return [
    buildCopyExponentStep(pattern),
    buildCopyFractionStep(pattern),
    buildSpecialResultStep(pattern, false),
  ]
}

export const buildSpecialRuleLesson = (
  a: string,
  b: string,
  op: ArithOperation,
  mode: RoundingMode = 'nearest',
): SpecialRuleLesson => {
  const classification = classifySpecialRule(a, b, op, mode)
  if (classification.kind !== 'special') {
    throw new Error(`No special-rule lesson for "${a}" and "${b}".`)
  }
  const { context } = classification
  const pattern = patternOf(context)
  const drafts = [buildOperandsStep(context), buildRuleStep(context), ...storeSteps(pattern)]
  const lesson: SpecialRuleLesson = {
    steps: drafts.map((draft, index) => ({ ...draft, tag: `STEP ${index + 1}` })),
    chips: addChipDefinitions,
    a: context.a,
    b: context.b,
    op,
    mode,
    kind: 'special-rule',
    bits: pattern.bits,
    hex: context.result.hex,
  }
  applyExponentLabels(lesson, 'after-bias', 2)
  return lesson
}
