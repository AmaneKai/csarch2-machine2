<script lang="ts">
import { normalizeFloatText } from '../../../shared/lib/text'
import { arithmeticModeOptions } from '../model/arithmetic-dispatch'

type Props = {
  operandA: string
  operandB: string
  mode: string
}
let { operandA = $bindable(), operandB = $bindable(), mode = $bindable() }: Props = $props()

const baseControl =
  'h-[30px] px-1.5 border border-line-strong rounded-control bg-bg text-ink text-xs'
const labelClass = 'inline-flex items-center gap-1 text-xs text-muted'
</script>

<label class={labelClass}>
  <span class="font-bold">A</span>
  <input
    class="{baseControl} w-[56px] min-w-[50px]"
    type="text"
    bind:value={operandA}
    onblur={() => (operandA = normalizeFloatText(operandA))}
    autocomplete="off"
    spellcheck="false"
  >
</label>
<label class={labelClass}>
  <span class="font-bold">B</span>
  <input
    class="{baseControl} w-[56px] min-w-[50px]"
    type="text"
    bind:value={operandB}
    onblur={() => (operandB = normalizeFloatText(operandB))}
    autocomplete="off"
    spellcheck="false"
  >
</label>
<label class={labelClass}>
  <span class="font-bold">Mode</span>
  <select class="{baseControl} w-[116px] min-w-[92px]" bind:value={mode}>
    {#each arithmeticModeOptions as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
</label>
