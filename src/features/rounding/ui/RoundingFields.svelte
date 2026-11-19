<script lang="ts">
import { normalizeFloatText } from '../../../shared/lib/text'

type Props = {
  value: string
  digits: string
}
let { value = $bindable(), digits = $bindable() }: Props = $props()

const baseControl = 'h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs'
const labelClass = 'inline-flex items-center gap-[5px] text-xs text-muted'
</script>

<label class={labelClass}>
  <span class="font-bold">Number</span>
  <input
    class="{baseControl} min-w-[78px] w-[86px]"
    type="text"
    bind:value
    onblur={() => (value = normalizeFloatText(value))}
    autocomplete="off"
    spellcheck="false"
  >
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
