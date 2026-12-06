// Detects whether operand text is decimal or IEEE hexadecimal and strips an optional 0x prefix.
import type { OperandFormat } from '../../../shared/lib/validation'
import { normalizeFloatText } from '../../../shared/lib/text'

const hexPrefix = /^\s*0x/i

export const operandFormatOf = (text: string): OperandFormat =>
  hexPrefix.test(text) ? 'hex' : 'decimal'

export const withoutHexPrefix = (text: string): string => text.trim().replace(hexPrefix, '')

export const toOperandText = (draft: string, format: OperandFormat): string => {
  if (format === 'decimal') return normalizeFloatText(draft)
  return `0x${withoutHexPrefix(draft)}`
}
