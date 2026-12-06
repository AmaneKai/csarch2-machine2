<script lang="ts">
// Inputs for the rounding lessons: value, digit count, decimal or binary format and counting mode.
import { normalizeFloatText } from '../../../shared/lib/text'

type Props = {
  value: string
  digits: string
  format: string
  countMode: string
}
let {
  value = $bindable(),
  digits = $bindable(),
  format = $bindable(),
  countMode = $bindable(),
}: Props = $props()

const baseControl = 'h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs'
const labelClass = 'inline-flex items-center gap-[5px] text-xs text-muted'
</script>

<label class={labelClass}>
  <span class="font-bold">Number</span>
  <input
    class="{baseControl} min-w-[78px] w-[86px]"
    type="text"
    bind:value
    onblur={() => (value = format === 'binary' ? value.trim() : normalizeFloatText(value))}
    autocomplete="off"
    spellcheck="false"
  >
</label>
<label class={labelClass}>
  <span class="font-bold">Format</span>
  <select class="{baseControl} [field-sizing:content]" data-waits-for-submit bind:value={format}>
    <option value="decimal">Dec</option>
    <option value="binary">Bin</option>
  </select>
</label>
<label class={labelClass}>
  <span class="font-bold">Digits</span>
  <input
    class="{baseControl} w-[48px] min-w-[44px]"
    type="text"
    inputmode="numeric"
    bind:value={digits}
    autocomplete="off"
    spellcheck="false"
  >
</label>
<label class={labelClass}>
  <span class="font-bold">Count</span>
  <select class="{baseControl} [field-sizing:content]" bind:value={countMode}>
    <option value="frac">After the point</option>
    <option value="sig">Significant</option>
  </select>
</label>
