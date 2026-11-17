<script lang="ts">
import { convertDecimal, encodeDecimalText } from './lib/core/convert'
import { decodeBits } from './lib/core/decode'
import {
  formatExactDecimal,
  formatHex,
  formatShortestDecimal,
  formatSpacedBinary,
} from './lib/core/format'
import { parseDecimal, parseHex32 } from './lib/core/parse'
import type { Result } from './lib/core/result'
import { type DigitCountMode, type NumberFormat, roundDemo } from './lib/core/round-demo'
import { assertRoundingMode } from './lib/core/rounding'
import { type RoundingMode, roundingModes } from './lib/core/types'
import { featureFlags } from './shared/config/features'

type ControlValues = Record<string, string>

interface Control {
  name: string
  label: string
  initial: string
  options?: readonly string[]
}

interface PlaygroundSection {
  title: string
  controls: Control[]
  run: (values: ControlValues) => unknown
}

const decimalControl: Control = { name: 'input', label: 'Decimal text', initial: '12.375' }
const hexControl: Control = { name: 'input', label: 'Hex (8 digits)', initial: '41460000' }
const modeControl: Control = {
  name: 'mode',
  label: 'Mode',
  initial: 'nearest',
  options: roundingModes,
}

function valueOrThrow<Value>(result: Result<Value>): Value {
  if (!result.ok) throw new Error(result.error)
  return result.value
}

function toBinaryText(bits: number): string {
  return bits.toString(2).padStart(32, '0')
}

function readMode(values: ControlValues): RoundingMode {
  const mode = values.mode
  assertRoundingMode(mode)
  return mode
}

function parseDigitCount(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text)
}

function showParsedDecimal(values: ControlValues) {
  const parsed = valueOrThrow(parseDecimal(values.input))
  if (parsed.kind !== 'finite') return parsed
  const { negative, numerator, denominator } = parsed.value
  return { kind: parsed.kind, sign: negative ? '-' : '+', numerator, denominator }
}

function showParsedHex(values: ControlValues) {
  const bits = valueOrThrow(parseHex32(values.input))
  return { hex: formatHex(bits), binary: toBinaryText(bits), unsigned: bits }
}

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
    hex: result.hex,
    class: result.kind,
    exactDecimal: result.exactDecimal,
    shortestDecimal: result.shortestDecimal,
    flags: result.flags,
    steps: result.steps,
  }
}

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

function showRoundDemo(values: ControlValues) {
  const result = valueOrThrow(
    roundDemo(
      values.input,
      values.format as NumberFormat,
      parseDigitCount(values.digits),
      values.countMode as DigitCountMode,
    ),
  )
  return result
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

const sections: PlaygroundSection[] = [
  { title: 'parseDecimal', controls: [decimalControl], run: showParsedDecimal },
  { title: 'parseHex32', controls: [hexControl], run: showParsedHex },
  {
    title: 'roundToSingle',
    controls: [{ ...decimalControl, initial: '0.1' }, modeControl],
    run: showRounded,
  },
  { title: 'convertDecimal', controls: [decimalControl, modeControl], run: showConverted },
  {
    title: 'roundDemo',
    controls: [
      { name: 'input', label: 'Number', initial: '2.345' },
      { name: 'format', label: 'Format', initial: 'decimal', options: ['decimal', 'binary'] },
      { name: 'digits', label: 'Digits', initial: '2' },
      {
        name: 'countMode',
        label: 'Count mode',
        initial: 'frac',
        options: ['frac', 'sig'],
      },
    ],
    run: showRoundDemo,
  },
  { title: 'decode', controls: [hexControl], run: showDecoded },
  { title: 'format', controls: [hexControl], run: showFormatted },
]

function toJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, item) => (typeof item === 'bigint' ? item.toString() : item),
    2,
  )
}

function runSection(section: PlaygroundSection, values: ControlValues): string {
  try {
    return toJson(section.run(values))
  } catch (error) {
    return `ERROR: ${error instanceof Error ? error.message : String(error)}`
  }
}

function initialValues(section: PlaygroundSection): ControlValues {
  return Object.fromEntries(section.controls.map((control) => [control.name, control.initial]))
}

let controlValues = $state(sections.map(initialValues))
let outputs = $state(sections.map(() => ''))
</script>

{#if !featureFlags.playground}
  <p>The playground is off. Set VITE_FEATURE_PLAYGROUND=true to turn it on.</p>
{:else}
  <h1>Machine 2 playground</h1>
  <p>Try: 12.375, 0.1, 1e-45, 3.5e38, NaN, -0 (decimal inputs) and 3FC00000 (hex inputs).</p>

  {#each sections as section, index (section.title)}
    <section>
      <h2>{section.title}</h2>
      {#each section.controls as control (control.name)}
        <label for="{section.title}-{control.name}">{control.label}</label>
        {#if control.options}
          <select
            id="{section.title}-{control.name}"
            bind:value={controlValues[index][control.name]}
          >
            {#each control.options as option (option)}
              <option value={option}>{option}</option>
            {/each}
          </select>
        {:else}
          <input
            id="{section.title}-{control.name}"
            type="text"
            bind:value={controlValues[index][control.name]}
          >
        {/if}
      {/each}
      <button
        type="button"
        onclick={() => (outputs[index] = runSection(section, controlValues[index]))}
      >
        Run
      </button>
      <pre>{outputs[index]}</pre>
    </section>
  {/each}
{/if}
