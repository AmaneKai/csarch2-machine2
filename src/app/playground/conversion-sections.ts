import {
  convertDecimal,
  encodeDecimalText,
  formatHex,
  formatSpacedBinary,
} from '../../entities/ieee754'
import { convertPresets } from './preset-catalog'
import {
  type ControlValues,
  decimalControl,
  modeControl,
  type PlaygroundSection,
  readMode,
  valueOrThrow,
} from './section-types'

function showRounded(values: ControlValues) {
  const result = valueOrThrow(encodeDecimalText(values.input, readMode(values)))
  return {
    bits: result.bits,
    spacedBinary: formatSpacedBinary(result.bits),
    hex: formatHex(result.bits),
    keptBits: result.keptBits,
    droppedBits: result.droppedBits,
    droppedBitsTruncated: result.droppedBitsTruncated,
    remainderClass: result.remainderClass,
    tie: result.tie,
    incremented: result.incremented,
    flags: result.flags,
    steps: result.steps,
  }
}

function showConverted(values: ControlValues) {
  const result = valueOrThrow(convertDecimal(values.input, readMode(values)))
  return {
    bits: result.bits,
    spacedBinary: result.spacedBinary,
    groupedBinary: result.groupedBinary,
    nibbleBinary: result.nibbleBinary,
    hex: result.hex,
    class: result.kind,
    exactDecimal: result.exactDecimal,
    shortestDecimal: result.shortestDecimal,
    flags: result.flags,
    steps: result.steps,
  }
}

export const conversionSections: PlaygroundSection[] = [
  {
    title: 'roundToSingle',
    controls: [{ ...decimalControl, initial: '0.1' }, modeControl],
    run: showRounded,
  },
  {
    title: 'convertDecimal',
    controls: [decimalControl, modeControl],
    presets: convertPresets,
    run: showConverted,
  },
]
