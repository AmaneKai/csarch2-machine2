import { formatHex, parseDecimal, parseHex32 } from '../../entities/ieee754'
import {
  type ControlValues,
  decimalControl,
  hexControl,
  type PlaygroundSection,
  valueOrThrow,
} from './section-types'

function showParsedDecimal(values: ControlValues) {
  const parsed = valueOrThrow(parseDecimal(values.input))
  if (parsed.kind !== 'finite') return parsed
  const { negative, numerator, denominator } = parsed.value
  return { kind: parsed.kind, sign: negative ? '-' : '+', numerator, denominator }
}

function showParsedHex(values: ControlValues) {
  const bits = valueOrThrow(parseHex32(values.input))
  return { hex: formatHex(bits), binary: bits.toString(2).padStart(32, '0'), unsigned: bits }
}

export const parsingSections: PlaygroundSection[] = [
  { title: 'parseDecimal', controls: [decimalControl], run: showParsedDecimal },
  { title: 'parseHex32', controls: [hexControl], run: showParsedHex },
]
