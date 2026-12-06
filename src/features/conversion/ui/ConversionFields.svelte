<script lang="ts">
// Inputs for the conversion lessons: the value and the rounding mode.
import { normalizeFloatText } from '../../../shared/lib/text'
import { conversionModeOptions } from '../model/convert-dispatch'

type Props = {
  isSpecialLesson: boolean
  value: string
  mode: string
  onSpecialChange: (nextValue: string, nextMode: string) => void
}
let { isSpecialLesson, value = $bindable(), mode = $bindable(), onSpecialChange }: Props = $props()

const specialChoices = [
  { value: 'NaN', label: 'NaN' },
  { value: 'Infinity', label: '+Infinity' },
  { value: '-Infinity', label: '-Infinity' },
  { value: '0', label: '+0' },
  { value: '-0', label: '-0' },
] as const

const inputClass =
  'h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs w-[88px] min-w-[72px]'
const modeSelectClass =
  'h-[30px] px-1.5 border border-line-strong rounded-control bg-bg text-ink text-xs [field-sizing:content] min-w-[118px] max-w-[200px]'
const specialSelectClass =
  'h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs [field-sizing:content] min-w-[138px] max-w-[220px]'
const labelClass = 'inline-flex items-center gap-[5px] text-xs text-muted'
</script>

{#if isSpecialLesson}
  <label class={labelClass}>
    <span class="font-bold">Special value</span>
    <select class={specialSelectClass} bind:value onchange={() => onSpecialChange(value, mode)}>
      {#if !specialChoices.some((choice) => choice.value === value)}
        <option {value}>{value}</option>
      {/if}
      {#each specialChoices as choice (choice.value)}
        <option value={choice.value}>{choice.label}</option>
      {/each}
    </select>
  </label>
{:else}
  <label class={labelClass}>
    <span class="font-bold">Number</span>
    <input
      class={inputClass}
      type="text"
      bind:value
      onblur={() => (value = normalizeFloatText(value))}
      autocomplete="off"
      spellcheck="false"
    >
  </label>
  <label class={labelClass}>
    <span class="font-bold">Mode</span>
    <select class={modeSelectClass} bind:value={mode}>
      {#each conversionModeOptions as option (option.value)}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
  </label>
{/if}
