import { arithmetic, type ArithmeticOperation, type OperandFormat } from '../lib/core'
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
    ),
  )
  return {
    bits: result.bits,
    spacedBinary: result.spacedBinary,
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
    ],
    run: showArithmetic,
  },
]
