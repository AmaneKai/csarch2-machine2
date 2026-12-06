// The example cases for Convert, shown on the Test cases page.
import { z } from 'zod'
import type { RoundingMode } from '../../../entities/ieee754'
import { roundingModeSchema } from '../../../shared/lib/validation'

export type ConvertCaseGroup = 'Convert (normal)' | 'Convert (special)'

export type ConvertExampleCase = {
  group: ConvertCaseGroup
  value: string
  mode: RoundingMode
  expected: string
  note?: string
}

const makeConvertCase = (
  group: ConvertCaseGroup,
  value: string,
  expected: string,
  mode: RoundingMode = 'nearest',
  note?: string,
): ConvertExampleCase => ({ group, value, mode, expected, note })

export const convertExampleCases: readonly ConvertExampleCase[] = [
  makeConvertCase(
    'Convert (normal)',
    '12.375',
    '0x41460000',
    'nearest',
    'exact, the reference lesson',
  ),
  makeConvertCase('Convert (normal)', '0.375', '0x3EC00000', 'nearest', 'the point moves right'),
  makeConvertCase('Convert (normal)', '-5.5', '0xC0B00000', 'nearest', 'negative'),
  makeConvertCase('Convert (normal)', '0.1', '0x3DCCCCCD', 'nearest', 'has a Round step'),
  makeConvertCase('Convert (normal)', '16777215.5', '0x4B800000', 'nearest', 'rounding carries'),
  makeConvertCase('Convert (normal)', '10000000000', '0x501502F9', 'nearest', 'long whole part'),
  makeConvertCase('Convert (special)', '0', '0x00000000'),
  makeConvertCase('Convert (special)', '-0', '0x80000000'),
  makeConvertCase('Convert (special)', 'Infinity', '0x7F800000'),
  makeConvertCase('Convert (special)', '-Infinity', '0xFF800000'),
  makeConvertCase('Convert (special)', 'NaN', '0x7FC00000'),
  makeConvertCase('Convert (special)', '1e-45', '0x00000001', 'nearest', 'subnormal'),
  makeConvertCase(
    'Convert (special)',
    '1.17549435e-38',
    '0x00800000',
    'nearest',
    'subnormal path with a carry',
  ),
  makeConvertCase('Convert (special)', '1e39', '0x7F800000', 'nearest', 'overflow'),
  makeConvertCase('Convert (special)', '1e39', '0x7F7FFFFF', 'chop', 'overflow'),
  makeConvertCase('Convert (special)', '1e-50', '0x00000000', 'nearest', 'underflow to zero'),
  makeConvertCase('Convert (special)', '1e-50', '0x00000001', 'up', 'underflow, rounded up'),
]

/** Parses URL query parameters for a conversion lesson using Zod with safe defaults. */
export const parseConvertQuery = (
  parameters: URLSearchParams,
  defaults: { value?: string; mode?: string } = {},
): { value: string; mode: RoundingMode } => {
  const fallbackValue = defaults.value ?? '12.375'
  const fallbackMode = roundingModeSchema.catch('nearest').parse(defaults.mode)
  const schema = z.object({
    value: z.string().catch(fallbackValue),
    mode: roundingModeSchema.catch(fallbackMode),
  })
  return schema.parse({
    value: parameters.get('value') ?? undefined,
    mode: parameters.get('mode') ?? undefined,
  })
}
