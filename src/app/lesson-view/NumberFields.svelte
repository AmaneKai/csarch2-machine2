<script lang="ts">
import { ArithmeticFields, parseArithmeticQuery } from '../../features/arithmetic'
import { ConversionFields, parseConvertQuery } from '../../features/conversion'
import { parseRoundingQuery, RoundingFields } from '../../features/rounding'
import { normalizeFloatText } from '../../shared/lib/text'
import type { LessonMeta } from '../model'

type Props = {
  meta: LessonMeta
  params: URLSearchParams
  onupdate: (nextParams: Record<string, string>) => void
}
const { meta, params, onupdate }: Props = $props()

let draftValue = $state('')
let draftMode = $state('nearest')
let draftDigits = $state('2')
let draftA = $state('')
let draftB = $state('')

$effect.pre(() => {
  if (meta.kind === 'convert') {
    const parsed = parseConvertQuery(params, meta.defaults)
    draftValue = parsed.value
    draftMode = parsed.mode
  } else if (meta.kind === 'rounding') {
    const parsed = parseRoundingQuery(params, meta.defaults)
    draftValue = parsed.value
    draftDigits = String(parsed.digits)
  } else if (meta.kind === 'arithmetic') {
    const parsed = parseArithmeticQuery(params, meta.defaults)
    draftA = parsed.a
    draftB = parsed.b
    draftMode = parsed.mode
  }
})

const submit = (event: SubmitEvent): void => {
  event.preventDefault()
  if (meta.id === 'convert/special') {
    onupdate({ value: draftValue.trim(), mode: draftMode })
  } else if (meta.kind === 'convert') {
    draftValue = normalizeFloatText(draftValue)
    onupdate({ value: draftValue, mode: draftMode })
  } else if (meta.kind === 'rounding') {
    draftValue = normalizeFloatText(draftValue)
    onupdate({ value: draftValue, digits: draftDigits.trim() })
  } else if (meta.kind === 'arithmetic') {
    draftA = normalizeFloatText(draftA)
    draftB = normalizeFloatText(draftB)
    onupdate({ a: draftA, b: draftB, mode: draftMode })
  }
}
</script>

{#if meta.kind !== 'reference'}
  <form class="flex items-center gap-1.5 flex-wrap min-[1280px]:flex-nowrap" onsubmit={submit}>
    {#if meta.kind === 'convert'}
      <ConversionFields
        isSpecialLesson={meta.id === 'convert/special'}
        bind:value={draftValue}
        bind:mode={draftMode}
        onSpecialChange={(value, mode) => onupdate({ value, mode })}
      />
    {:else if meta.kind === 'rounding'}
      <RoundingFields bind:value={draftValue} bind:digits={draftDigits} />
    {:else if meta.kind === 'arithmetic'}
      <ArithmeticFields bind:operandA={draftA} bind:operandB={draftB} bind:mode={draftMode} />
    {/if}
    <button
      type="submit"
      class="update-btn h-[30px] px-2.5 rounded-control border-[1.5px] border-action-border bg-primary-soft text-ink text-xs font-bold cursor-pointer active:translate-x-px active:translate-y-px"
    >
      Update
    </button>
  </form>
{/if}

<style>
.update-btn {
  box-shadow: 1.5px 2px 0 var(--color-shadow-ink);
}
.update-btn:active {
  box-shadow: none;
}
</style>
