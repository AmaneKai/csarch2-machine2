<script lang="ts">
// Input fields for the current lesson; validates the entry and writes it back to the URL.
import {
  ArithmeticFields,
  operandFormatOf,
  parseArithmeticQuery,
  toOperandText,
} from '../../features/arithmetic'
import { ConversionFields, parseConvertQuery } from '../../features/conversion'
import { parseRoundingQuery, RoundingFields } from '../../features/rounding'
import { normalizeFloatText } from '../../shared/lib/text'
import type { OperandFormat } from '../../shared/lib/validation'
import type { LessonMeta } from '../model'

type Props = {
  meta: LessonMeta
  params: URLSearchParams
  onupdate: (nextParams: Record<string, string>) => void
}
const { meta, params, onupdate }: Props = $props()

let draftValue = $state('')
let draftMode = $state('nearest')
let draftMethod = $state('no-grs')
let draftDigits = $state('2')
let draftNumberFormat = $state('decimal')
let draftCountMode = $state('frac')
let draftA = $state('')
let draftB = $state('')
let draftFormatA = $state<OperandFormat>('decimal')
let draftFormatB = $state<OperandFormat>('decimal')

$effect.pre(() => {
  if (meta.kind === 'convert') {
    const parsed = parseConvertQuery(params, meta.defaults)
    draftValue = parsed.value
    draftMode = parsed.mode
  } else if (meta.kind === 'rounding') {
    const parsed = parseRoundingQuery(params, meta.defaults)
    draftValue = parsed.value
    draftDigits = String(parsed.digits)
    draftNumberFormat = parsed.format
    draftCountMode = parsed.countMode
  } else if (meta.kind === 'arithmetic') {
    const parsed = parseArithmeticQuery(params, meta.defaults)
    draftA = parsed.a
    draftB = parsed.b
    draftFormatA = operandFormatOf(parsed.a)
    draftFormatB = operandFormatOf(parsed.b)
    draftMode = parsed.mode
    draftMethod = parsed.method
  }
})

// Picking a new mode or digit count applies it at once; typing a number still waits for Enter.
const applyChoice = (event: Event): void => {
  const target = event.target
  if (!(target instanceof HTMLSelectElement) || meta.id === 'convert/special') return
  if (target.hasAttribute('data-waits-for-submit')) return
  target.form?.requestSubmit()
}
// Focusing a number selects it, so typing replaces the old value instead of appending to it.
const selectOnFocus = (event: FocusEvent): void => {
  const target = event.target
  if (target instanceof HTMLInputElement && target.type === 'text') target.select()
}

const blurActive = (): void => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

const submit = (event: SubmitEvent): void => {
  event.preventDefault()
  blurActive()
  if (meta.id === 'convert/special') {
    onupdate({ value: draftValue.trim(), mode: draftMode })
  } else if (meta.kind === 'convert') {
    draftValue = normalizeFloatText(draftValue)
    onupdate({ value: draftValue, mode: draftMode })
  } else if (meta.kind === 'rounding') {
    draftValue = draftNumberFormat === 'binary' ? draftValue.trim() : normalizeFloatText(draftValue)
    onupdate({
      value: draftValue,
      digits: draftDigits.trim(),
      format: draftNumberFormat,
      count: draftCountMode,
    })
  } else if (meta.kind === 'arithmetic') {
    draftA = toOperandText(draftA, draftFormatA)
    draftB = toOperandText(draftB, draftFormatB)
    const operands = { a: draftA, b: draftB, mode: draftMode }
    onupdate(meta.lesson === 'add' ? { ...operands, method: draftMethod } : operands)
  }
}
</script>

{#if meta.kind !== 'reference'}
  <form
    class="flex items-center gap-1.5 flex-wrap"
    onsubmit={submit}
    onchange={applyChoice}
    onfocusin={selectOnFocus}
  >
    {#if meta.kind === 'convert'}
      <ConversionFields
        isSpecialLesson={meta.id === 'convert/special'}
        bind:value={draftValue}
        bind:mode={draftMode}
        onSpecialChange={(value, mode) => {
          blurActive()
          onupdate({ value, mode })
        }}
      />
    {:else if meta.kind === 'rounding'}
      <RoundingFields
        bind:value={draftValue}
        bind:digits={draftDigits}
        bind:format={draftNumberFormat}
        bind:countMode={draftCountMode}
      />
    {:else if meta.kind === 'arithmetic'}
      <ArithmeticFields
        bind:operandA={draftA}
        bind:operandB={draftB}
        bind:formatA={draftFormatA}
        bind:formatB={draftFormatB}
        bind:mode={draftMode}
        bind:method={draftMethod}
        showMethod={meta.lesson === 'add'}
      />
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
