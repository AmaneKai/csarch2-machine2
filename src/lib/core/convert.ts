import { infinityWithSign, quietNaN, roundToSingle, specialValueResult } from './encode'
import { parseDecimal } from './parse'
import type { Result } from './result'
import { succeed } from './result'
import type { EncodeResult, RoundingMode } from './types'

export function convertDecimal(text: string, mode: RoundingMode): Result<EncodeResult> {
  const parsed = parseDecimal(text)
  if (!parsed.ok) return parsed

  const decimal = parsed.value
  if (decimal.kind === 'nan') return succeed(specialValueResult(quietNaN(), mode))
  if (decimal.kind === 'infinity') {
    return succeed(specialValueResult(infinityWithSign(decimal.negative ? 1 : 0), mode))
  }
  const { negative, numerator, denominator } = decimal.value
  return succeed(roundToSingle(negative ? 1 : 0, numerator, denominator, mode))
}
