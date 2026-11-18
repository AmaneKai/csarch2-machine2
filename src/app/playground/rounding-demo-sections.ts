import { type DigitCountMode, type NumberFormat, roundDemo } from '../../entities/ieee754'
import { roundingPresets } from './preset-catalog'
import { type ControlValues, type PlaygroundSection, valueOrThrow } from './section-types'

function parseDigitCount(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text)
}

function showRoundDemo(values: ControlValues) {
  return valueOrThrow(
    roundDemo(
      values.input,
      values.format as NumberFormat,
      parseDigitCount(values.digits),
      values.countMode as DigitCountMode,
    ),
  )
}

export const roundingDemoSections: PlaygroundSection[] = [
  {
    title: 'roundDemo',
    controls: [
      { name: 'input', label: 'Number', initial: '2.345' },
      { name: 'format', label: 'Format', initial: 'decimal', options: ['decimal', 'binary'] },
      { name: 'digits', label: 'Digits', initial: '2' },
      { name: 'countMode', label: 'Count mode', initial: 'frac', options: ['frac', 'sig'] },
    ],
    presets: roundingPresets,
    run: showRoundDemo,
  },
]
