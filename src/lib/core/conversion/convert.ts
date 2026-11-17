import {
  formatExactDecimal,
  formatGroupedBinary,
  formatHex,
  formatNibbleBinary,
  formatShortestDecimal,
  formatSpacedBinary,
  infinityWithSign,
  quietNaN,
  roundToSingle,
  specialValueResult,
} from '../binary32'
import { parseDecimal } from '../parsing'
import type { ConversionResult, EncodeResult, ParsedDecimal, Result, RoundingMode } from '../shared'
import { succeed } from '../shared'
import { buildConversionSteps } from './conversion-steps'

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
    groupedBinary: formatGroupedBinary(encoding.bits),
    nibbleBinary: formatNibbleBinary(encoding.bits),
    hex: formatHex(encoding.bits),
    kind: encoding.kind,
    exactDecimal: formatExactDecimal(encoding.bits),
    shortestDecimal: formatShortestDecimal(encoding.bits),
    flags: encoding.flags,
    encoding,
    steps: buildConversionSteps(parsed.value, encoding),
  })
}
