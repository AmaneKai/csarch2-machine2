import {
  type AdditionMethod,
  type ArithmeticOperation,
  arithmetic,
  type OperandFormat,
} from '../../entities/ieee754'
import { arithmeticPresets } from './preset-catalog'
import {
  type Control,
  type ControlValues,
  modeControl,
  type PlaygroundSection,
  readMode,
  valueOrThrow,
} from './section-types'

const operandFormats = ['decimal', 'hex']

function operandControls(name: string, label: string, initial: string): Control[] {
  return [
    { name, label: `Operand ${label}`, initial },
    {
      name: `${name}Format`,
      label: `Format ${label}`,
      initial: 'decimal',
      options: operandFormats,
    },
  ]
}

function showArithmetic(values: ControlValues) {
  const result = valueOrThrow(
    arithmetic(
      { format: values.aFormat as OperandFormat, text: values.a },
      { format: values.bFormat as OperandFormat, text: values.b },
      values.operation as ArithmeticOperation,
      readMode(values),
      values.method as AdditionMethod,
    ),
  )
  return {
    bits: result.bits,
    method: result.method,
    spacedBinary: result.spacedBinary,
    groupedBinary: result.groupedBinary,
    nibbleBinary: result.nibbleBinary,
    hex: result.hex,
    class: result.kind,
    exactDecimal: result.exactDecimal,
    shortestDecimal: result.shortestDecimal,
    flags: result.flags,
    operands: result.operands.map((operand) => ({
      label: operand.label,
      format: operand.format,
      text: operand.text,
      hex: operand.hex,
      spacedBinary: operand.spacedBinary,
      exactDecimal: operand.exactDecimal,
      class: operand.kind,
      conversionExact: operand.conversionExact,
    })),
    steps: result.steps,
  }
}

export const arithmeticSections: PlaygroundSection[] = [
  {
    title: 'arithmetic',
    controls: [
      ...operandControls('a', 'A', '1.5'),
      ...operandControls('b', 'B', '2.25'),
      { name: 'operation', label: 'Operation', initial: 'add', options: ['add', 'mul'] },
      modeControl,
      {
        name: 'method',
        label: 'Addition method',
        initial: 'no-grs',
        options: ['no-grs', 'exact'],
      },
    ],
    presets: arithmeticPresets,
    run: showArithmetic,
  },
]
