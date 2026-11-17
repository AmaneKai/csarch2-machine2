import { buildConversionSteps } from './conversion-steps'
import { infinityWithSign, quietNaN, roundToSingle, specialValueResult } from './encode'
import { formatExactDecimal, formatHex, formatShortestDecimal, formatSpacedBinary } from './format'
import { parseDecimal } from './parse'
import type { Result } from './result'
import { succeed } from './result'
import type { ConversionResult, EncodeResult, ParsedDecimal, RoundingMode } from './types'

function encodeParsedDecimal(parsed: ParsedDecimal, mode: RoundingMode): EncodeResult {
  if (parsed.kind === 'nan') return specialValueResult(quietNaN(), mode)
  if (parsed.kind === 'infinity') {
    return specialValueResult(infinityWithSign(parsed.negative ? 1 : 0), mode)
  }
  const { negative, numerator, denominator } = parsed.value
  return roundToSingle(negative ? 1 : 0, numerator, denominator, mode)
}

export function encodeDecimalText(text: string, mode: RoundingMode): Result<EncodeResult> {
  const parsed = parseDecimal(text)
  if (!parsed.ok) return parsed
  return succeed(encodeParsedDecimal(parsed.value, mode))
}

export function convertDecimal(
  text: string,
  mode: RoundingMode = 'nearest',
): Result<ConversionResult> {
  const parsed = parseDecimal(text)
  if (!parsed.ok) return parsed

  const encoding = encodeParsedDecimal(parsed.value, mode)
  return succeed({
    bits: encoding.bits,
    spacedBinary: formatSpacedBinary(encoding.bits),
    hex: formatHex(encoding.bits),
    kind: encoding.kind,
    exactDecimal: formatExactDecimal(encoding.bits),
    shortestDecimal: formatShortestDecimal(encoding.bits),
    flags: encoding.flags,
    encoding,
    steps: buildConversionSteps(parsed.value, encoding),
  })
}
