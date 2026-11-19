<script lang="ts">
import { arithmetic } from '../../entities/ieee754'
import { buildStationPlan, parseArithmeticQuery } from '../../features/arithmetic'
import { allLessons, type LessonMeta, shellLessonHref } from '../model'
import ExamplesPopover from './ExamplesPopover.svelte'
import LessonHeader from './LessonHeader.svelte'
import NumberFields from './NumberFields.svelte'
import StationsBody from './StationsBody.svelte'

type Props = { meta: LessonMeta; params: URLSearchParams }
const { meta, params }: Props = $props()

const operation = $derived(meta.lesson === 'multiply' ? 'mul' : 'add')
const inputs = $derived(parseArithmeticQuery(params, meta.defaults))
const hexPattern = /^(0x)?[0-9a-f]{8}$/i
const operandOf = (text: string) => ({
  format: hexPattern.test(text.trim()) ? ('hex' as const) : ('decimal' as const),
  text,
})

// "Round once, after normalizing" is the engine's exact method; the guard-bit method is not used.
const computed = $derived(
  arithmetic(operandOf(inputs.a), operandOf(inputs.b), operation, inputs.mode, 'exact'),
)
let resetCount = $state(0)
const planKey = $derived(`${meta.id}|${inputs.a}|${inputs.b}|${inputs.mode}|${resetCount}`)

const operationHref = (lesson: 'add' | 'multiply'): string =>
  shellLessonHref('arithmetic', lesson, 1, { a: inputs.a, b: inputs.b, mode: inputs.mode })

/** New or re-submitted inputs always rebuild the stations from step 1. */
const updateInputs = (next: Record<string, string>): void => {
  resetCount += 1
  window.location.hash = shellLessonHref('arithmetic', meta.lesson, 1, next)
}

const nextLesson = $derived.by(() => {
  const index = allLessons.findIndex((entry) => entry.id === meta.id)
  return allLessons[(index + 1) % allLessons.length]
})
const goNext = (): void => {
  window.location.hash = shellLessonHref(
    nextLesson.folder,
    nextLesson.lesson,
    1,
    nextLesson.defaults,
  )
}
</script>

<div class="flex flex-col gap-2 min-w-0">
  <LessonHeader {meta} stepCount={4} />
  <div
    class="flex items-center gap-2 flex-wrap bg-card border border-line rounded-card px-2.5 py-1.5"
  >
    <span class="text-xs font-bold text-muted">Operation</span>
    <fieldset class="flex gap-1 border-0 m-0 p-0" aria-label="Operation">
      {#each [
        ['add', 'Add'],
        ['multiply', 'Multiply'],
      ] as [lesson, label] (lesson)}
        <a
          href={operationHref(lesson as 'add' | 'multiply')}
          class="h-[30px] px-3 inline-flex items-center rounded-control border text-xs font-bold {meta.lesson ===
          lesson
            ? 'border-action-border bg-primary-soft text-ink'
            : 'border-line-strong bg-bg text-ink'}"
          aria-current={meta.lesson === lesson ? 'true' : undefined}
          data-testid="operation-{lesson}"
        >
          {label}
        </a>
      {/each}
    </fieldset>
    <NumberFields {meta} {params} onupdate={updateInputs} />
    <ExamplesPopover examples={meta.examples} onpick={() => (resetCount += 1)} />
  </div>
  {#if !computed.ok}
    <p class="p-3 border border-danger-ink rounded-card bg-danger-fill text-ink m-0" role="alert">
      {computed.error}
    </p>
  {:else}
    {#key planKey}
      <StationsBody plan={buildStationPlan(computed.value)} onnextlesson={goNext} />
    {/key}
  {/if}
</div>
