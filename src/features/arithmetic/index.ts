export { type AddLesson, type AddPreparation, buildAddLesson, prepareAddLesson } from './model/add'
export { addCopy } from './model/add-copy'
export {
  type ArithPageLesson,
  type ArithPreparation,
  arithmeticModeOptions,
  parseArithmeticQuery,
  prepareArithLesson,
  type ResolvedArithmetic,
  resolveArithmeticLesson,
} from './model/arithmetic-dispatch'
export {
  type ArithmeticCaseGroup,
  type ArithmeticExampleCase,
  type ArithmeticVariant,
  arithmeticExampleCases,
  arithmeticExamplesFor,
} from './model/arithmetic-examples'
export {
  addTrace,
  alignTrace,
  normalizeTrace,
  operandOf,
  operandValueOf,
  signedValueOf,
} from './model/arithmetic-values'
export { boardSlots, collapsePlan, layoutSlots, slotStarts, zeroColumns } from './model/bitstrips'
export {
  buildMultiplyLesson,
  type MultiplyLesson,
  prepareMultiplyLesson,
} from './model/multiply'
export { multiplyOperandsBoard } from './model/multiply-board'
export { classifyMultiply } from './model/multiply-context'
export { multiplyCopy } from './model/multiply-copy'
export { addRules, multiplyRules, ruleIndexFor } from './model/operand-rules'
export { buildSpecialRuleLesson, classifySpecialRule, specialRuleCopy } from './model/special-rule'
export { default as ArithmeticFields } from './ui/ArithmeticFields.svelte'
export { default as BitStrips } from './ui/BitStrips.svelte'
export { operandFormatOf, toOperandText, withoutHexPrefix } from './model/operand-format'
