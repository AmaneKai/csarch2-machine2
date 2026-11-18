import {
  decodeBits,
  formatExactDecimal,
  formatHex,
  formatShortestDecimal,
  formatSpacedBinary,
  parseHex32,
} from '../../entities/ieee754'
import {
  type ControlValues,
  hexControl,
  type PlaygroundSection,
  valueOrThrow,
} from './section-types'

function showDecoded(values: ControlValues) {
  const decoded = decodeBits(valueOrThrow(parseHex32(values.input)))
  return {
    sign: decoded.sign,
    exponentField: decoded.exponentField,
    fraction: decoded.fraction,
    class: decoded.kind,
    significand: decoded.significand,
    unbiasedExponent: decoded.unbiasedExponent,
  }
}

function showFormatted(values: ControlValues) {
  const bits = valueOrThrow(parseHex32(values.input))
  return {
    spacedBinary: formatSpacedBinary(bits),
    hex: formatHex(bits),
    exactDecimal: formatExactDecimal(bits),
    shortestDecimal: formatShortestDecimal(bits),
  }
}

export const binary32Sections: PlaygroundSection[] = [
  { title: 'decode', controls: [hexControl], run: showDecoded },
  { title: 'format', controls: [hexControl], run: showFormatted },
]
