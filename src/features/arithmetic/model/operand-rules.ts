// Tables of the special-value rules for addition and multiplication, and which row applies to a pair of operands.
import type { DecodedBinary32 } from '../../../entities/ieee754'
import type { RuleRow } from '../../../shared/lib/lesson'

export type ArithOperation = 'add' | 'mul'

export const addRules: readonly RuleRow[] = [
  { operands: 'NaN + anything', result: 'NaN' },
  { operands: 'Infinity + Infinity of the same sign', result: 'that infinity' },
  { operands: 'Infinity + its opposite', result: 'NaN' },
  { operands: 'Infinity + a finite number', result: 'that infinity' },
  { operands: 'Zero + x', result: 'x' },
  { operands: '+0 + −0', result: '+0 (−0 in round down mode)' },
  { operands: 'Two zeros of the same sign, such as −0 + −0', result: 'that zero' },
]

export const multiplyRules: readonly RuleRow[] = [
  { operands: 'NaN × anything', result: 'NaN' },
  { operands: 'Infinity × 0', result: 'NaN' },
  { operands: 'Infinity × a nonzero finite number', result: 'infinity, with the XOR sign' },
  { operands: 'Zero × a finite number', result: 'zero, with the XOR sign' },
  { operands: 'Infinity × Infinity', result: 'infinity, with the XOR sign' },
]

export const rulesFor = (operation: ArithOperation): readonly RuleRow[] =>
  operation === 'add' ? addRules : multiplyRules

const addRuleIndex = (a: DecodedBinary32, b: DecodedBinary32): number => {
  if (a.kind === 'nan' || b.kind === 'nan') return 0
  if (a.kind === 'inf' && b.kind === 'inf') return a.sign === b.sign ? 1 : 2
  if (a.kind === 'inf' || b.kind === 'inf') return 3
  if (a.kind === 'zero' && b.kind === 'zero') return a.sign === b.sign ? 6 : 5
  if (a.kind === 'zero' || b.kind === 'zero') return 4
  return -1
}

const multiplyRuleIndex = (a: DecodedBinary32, b: DecodedBinary32): number => {
  if (a.kind === 'nan' || b.kind === 'nan') return 0
  const infinities = Number(a.kind === 'inf') + Number(b.kind === 'inf')
  const zeros = Number(a.kind === 'zero') + Number(b.kind === 'zero')
  if (infinities > 0 && zeros > 0) return 1
  if (infinities === 2) return 4
  if (infinities === 1) return 2
  if (zeros > 0) return 3
  return -1
}

export const ruleIndexFor = (
  operation: ArithOperation,
  a: DecodedBinary32,
  b: DecodedBinary32,
): number => (operation === 'add' ? addRuleIndex(a, b) : multiplyRuleIndex(a, b))

export const isSpecialPair = (
  operation: ArithOperation,
  a: DecodedBinary32,
  b: DecodedBinary32,
): boolean => ruleIndexFor(operation, a, b) !== -1
