import {
  assertRoundingMode,
  type Result,
  type RoundingMode,
  roundingModes,
} from '../../entities/ieee754'

export type ControlValues = Record<string, string>

export interface Control {
  name: string
  label: string
  initial: string
  options?: readonly string[]
}

export interface Preset {
  id: string
  label: string
  values: ControlValues
}

export interface PlaygroundSection {
  title: string
  controls: Control[]
  presets?: Preset[]
  run: (values: ControlValues) => unknown
}

export const decimalControl: Control = { name: 'input', label: 'Decimal text', initial: '12.375' }
export const hexControl: Control = { name: 'input', label: 'Hex (8 digits)', initial: '41460000' }
export const modeControl: Control = {
  name: 'mode',
  label: 'Mode',
  initial: 'nearest',
  options: roundingModes,
}

export function valueOrThrow<Value>(result: Result<Value>): Value {
  if (!result.ok) throw new Error(result.error)
  return result.value
}

export function readMode(values: ControlValues): RoundingMode {
  const mode = values.mode
  assertRoundingMode(mode)
  return mode
}
