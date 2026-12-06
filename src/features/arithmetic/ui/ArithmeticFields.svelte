<script lang="ts">
// Inputs for the arithmetic lessons: two operands (decimal or hex), rounding mode and addition method.
import { type OperandFormat, operandFormatSchema } from '../../../shared/lib/validation'
import { additionMethodOptions, arithmeticModeOptions } from '../model/arithmetic-dispatch'
import { withoutHexPrefix } from '../model/operand-format'

type Props = {
  operandA: string
  operandB: string
  formatA: OperandFormat
  formatB: OperandFormat
  mode: string
  method: string
  showMethod: boolean
}
let {
  operandA = $bindable(),
  operandB = $bindable(),
  formatA = $bindable(),
  formatB = $bindable(),
  mode = $bindable(),
  method = $bindable(),
  showMethod,
}: Props = $props()

const baseControl =
  'h-[30px] px-1.5 border border-line-strong rounded-control bg-bg text-ink text-xs'
const labelClass = 'inline-flex items-center gap-1 text-xs text-muted'
</script>

{#snippet operandField(
  label: string,
  value: string,
  format: OperandFormat,
  write: (nextValue: string, nextFormat: OperandFormat) => void,
)}
  <span class="inline-flex items-center gap-1">
    <label class={labelClass}>
      <span class="font-bold">{label}</span>
      <input
        class="{baseControl} w-[86px] min-w-[60px]"
        type="text"
        {value}
        oninput={(event) => write(event.currentTarget.value, format)}
        autocomplete="off"
        spellcheck="false"
      >
    </label>
    <select
      class="{baseControl} [field-sizing:content]"
      aria-label="Format of {label}"
      data-waits-for-submit
      value={format}
      onchange={(event) => {
        const picked = operandFormatSchema.catch('decimal').parse(event.currentTarget.value)
        write(picked === 'decimal' ? withoutHexPrefix(value) : value, picked)
      }}
    >
      <option value="decimal">Dec</option>
      <option value="hex">Hex</option>
    </select>
  </span>
{/snippet}

{@render operandField('A', operandA, formatA, (nextValue, nextFormat) => {
  operandA = nextValue
  formatA = nextFormat
})}
{@render operandField('B', operandB, formatB, (nextValue, nextFormat) => {
  operandB = nextValue
  formatB = nextFormat
})}
<label class={labelClass}>
  <span class="font-bold">Mode</span>
  <select
    class="{baseControl} [field-sizing:content] min-w-[116px] max-w-[200px]"
    bind:value={mode}
  >
    {#each arithmeticModeOptions as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
</label>
{#if showMethod}
  <label class={labelClass}>
    <span class="font-bold">Method</span>
    <select class="{baseControl} [field-sizing:content] max-w-[220px]" bind:value={method}>
      {#each additionMethodOptions as option (option.value)}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
  </label>
{/if}
