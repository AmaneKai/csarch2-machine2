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
import { type RoundingMode, roundingModes } from './lib/core/types'
import { featureFlags } from './shared/config/features'

interface PlaygroundSection {
  title: string
  inputLabel: string
  initialInput: string
  usesMode: boolean
  run: (input: string, mode: RoundingMode) => unknown
}

function valueOrThrow<Value>(result: Result<Value>): Value {
  if (!result.ok) throw new Error(result.error)
  return result.value
}

function toBinaryText(bits: number): string {
  return bits.toString(2).padStart(32, '0')
}

function showParsedDecimal(input: string) {
  const parsed = valueOrThrow(parseDecimal(input))
  if (parsed.kind !== 'finite') return parsed
  const { negative, numerator, denominator } = parsed.value
  return { kind: parsed.kind, sign: negative ? '-' : '+', numerator, denominator }
}

function showParsedHex(input: string) {
  const bits = valueOrThrow(parseHex32(input))
  return { hex: formatHex(bits), binary: toBinaryText(bits), unsigned: bits }
}

function showRounded(input: string, mode: RoundingMode) {
  const result = valueOrThrow(encodeDecimalText(input, mode))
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

function showConverted(input: string, mode: RoundingMode) {
  const result = valueOrThrow(convertDecimal(input, mode))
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

function showDecoded(input: string) {
  const decoded = decodeBits(valueOrThrow(parseHex32(input)))
  return {
    sign: decoded.sign,
    exponentField: decoded.exponentField,
    fraction: decoded.fraction,
    class: decoded.kind,
    significand: decoded.significand,
    unbiasedExponent: decoded.unbiasedExponent,
  }
}

function showFormatted(input: string) {
  const bits = valueOrThrow(parseHex32(input))
  return {
    spacedBinary: formatSpacedBinary(bits),
    hex: formatHex(bits),
    exactDecimal: formatExactDecimal(bits),
    shortestDecimal: formatShortestDecimal(bits),
  }
}

const sections: PlaygroundSection[] = [
  {
    title: 'parseDecimal',
    inputLabel: 'Decimal text',
    initialInput: '12.375',
    usesMode: false,
    run: showParsedDecimal,
  },
  {
    title: 'parseHex32',
    inputLabel: 'Hex (8 digits)',
    initialInput: '41460000',
    usesMode: false,
    run: showParsedHex,
  },
  {
    title: 'roundToSingle',
    inputLabel: 'Decimal text',
    initialInput: '0.1',
    usesMode: true,
    run: showRounded,
  },
  {
    title: 'convertDecimal',
    inputLabel: 'Decimal text',
    initialInput: '12.375',
    usesMode: true,
    run: showConverted,
  },
  {
    title: 'decode',
    inputLabel: 'Hex (8 digits)',
    initialInput: '41460000',
    usesMode: false,
    run: showDecoded,
  },
  {
    title: 'format',
    inputLabel: 'Hex (8 digits)',
    initialInput: '41460000',
    usesMode: false,
    run: showFormatted,
  },
]

function toJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, item) => (typeof item === 'bigint' ? item.toString() : item),
    2,
  )
}

function runSection(section: PlaygroundSection, input: string, mode: RoundingMode): string {
  try {
    return toJson(section.run(input, mode))
  } catch (error) {
    return `ERROR: ${error instanceof Error ? error.message : String(error)}`
  }
}

let inputs = $state(sections.map((section) => section.initialInput))
let modes = $state<RoundingMode[]>(sections.map(() => 'nearest'))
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
      <label>{section.inputLabel} <input type="text" bind:value={inputs[index]}></label>
      {#if section.usesMode}
        <label>
          Mode
          <select bind:value={modes[index]}>
            {#each roundingModes as mode (mode)}
              <option value={mode}>{mode}</option>
            {/each}
          </select>
        </label>
      {/if}
      <button
        type="button"
        onclick={() => (outputs[index] = runSection(section, inputs[index], modes[index]))}
      >
        Run
      </button>
      <pre>{outputs[index]}</pre>
    </section>
  {/each}
{/if}
