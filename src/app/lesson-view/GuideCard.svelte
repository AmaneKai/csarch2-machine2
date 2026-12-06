<script lang="ts">
// Side card that explains the current step: text, what changed, watch-outs and back/next buttons.
import ArrowLeft from '@lucide/svelte/icons/arrow-left'
import ArrowRight from '@lucide/svelte/icons/arrow-right'
import { untrack } from 'svelte'
import { cubicOut } from 'svelte/easing'
import { fly } from 'svelte/transition'
import { type Step, type StepChange, stepCategoryOf } from '../../shared/lib/lesson'
import { prefersReducedMotion } from '../../shared/lib/motion'

type Props = {
  step: Step
  stepIndex: number
  stepCount: number
  changes: StepChange[]
  watchOut: string[]
  canGoBack: boolean
  nextLabel: string
  onback: () => void
  onnext: () => void
}
const {
  step,
  stepIndex,
  stepCount,
  changes,
  watchOut,
  canGoBack,
  nextLabel,
  onback,
  onnext,
}: Props = $props()

const category = $derived(stepCategoryOf(step.name))

let lastStep = untrack(() => stepIndex)
let direction = $state<1 | -1>(1)

$effect.pre(() => {
  if (stepIndex !== lastStep) {
    direction = stepIndex >= lastStep ? 1 : -1
    lastStep = stepIndex
  }
})
const slideDuration = () => (prefersReducedMotion() ? 0 : 280)

const handleBack = (): void => {
  if (canGoBack) onback()
}
</script>

<section
  class="guide-card flex-1 min-h-0 bg-card border border-line rounded-card shadow-card flex flex-col overflow-hidden"
  aria-label="Lesson guide"
  data-testid="guide-card"
>
  <div
    class="shrink-0 px-[14px] pt-[8px] pb-[6px] flex items-center justify-between border-b border-line"
  >
    <span class="text-xs font-extrabold tracking-[0.04em] text-muted">
      STEP {stepIndex + 1} / {stepCount}
    </span>
    <span class="tag tag-{category.toLowerCase()}">{category}</span>
  </div>

  <div
    class="guide-body flex-1 min-h-0 overflow-x-hidden overflow-y-auto px-[14px] py-2.5 grid items-start"
  >
    {#key stepIndex}
      <div
        class="content min-w-0 flex flex-col gap-2"
        in:fly={{ x: 56 * direction, duration: slideDuration(), easing: cubicOut }}
        out:fly={{ x: -56 * direction, duration: slideDuration(), easing: cubicOut }}
      >
        <h2 class="m-0 text-[16px] font-extrabold leading-[1.3] text-ink">{step.title}</h2>
        <p class="m-0 text-[13px] leading-[1.45] text-ink-2">{step.paragraphs[0]}</p>
        <p class="m-0 text-[13px] leading-[1.45] text-ink-2">{step.paragraphs[1]}</p>

        <div
          class="rounded-callout px-[10px] py-2 flex flex-col gap-1 border border-line bg-primary-soft"
        >
          <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted"
            >KEY IDEA</span
          >
          <p class="m-0 text-xs text-ink">{step.why}</p>
        </div>

        {#if watchOut.length > 0 && stepIndex === stepCount - 1}
          <div
            class="rounded-callout px-[10px] py-2 flex flex-col gap-1 border border-line bg-warn-fill"
          >
            <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted"
              >WATCH OUT</span
            >
            {#each watchOut as note (note)}
              <p class="m-0 text-xs text-ink">{note}</p>
            {/each}
          </div>
        {/if}

        {#if changes.length > 0}
          <div class="flex flex-col gap-1">
            <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted">
              WHAT CHANGED
            </span>
            <ul class="m-0 p-0 list-none flex flex-col gap-[3px]">
              {#each changes as change (change.text)}
                <li class="change-{change.tone} flex items-baseline gap-[6px] text-xs text-ink-2">
                  <span class="sym font-extrabold w-3 shrink-0" aria-hidden="true">
                    {change.symbol}
                  </span>
                  <span>{change.text}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </div>
    {/key}
  </div>

  <footer
    class="guide-foot shrink-0 px-[14px] py-2 border-t border-line bg-card flex flex-col gap-[5px]"
  >
    <div class="flex gap-2">
      <button
        type="button"
        class="btn back-btn inline-flex items-center gap-1.5 h-[36px] px-3 rounded-control text-xs font-bold cursor-pointer border border-line-strong bg-bg text-ink"
        aria-disabled={!canGoBack}
        onclick={handleBack}
      >
        <ArrowLeft size={13} aria-hidden="true" />
        Back
      </button>
      <button
        type="button"
        class="btn next-btn inline-flex items-center justify-center gap-1.5 flex-1 min-w-0 h-[36px] px-3 rounded-control text-xs font-bold cursor-pointer border-[1.5px] border-action-border bg-primary-soft text-ink"
        onclick={onnext}
      >
        <span class="truncate">{nextLabel}</span>
        <ArrowRight size={13} class="shrink-0" aria-hidden="true" />
      </button>
    </div>
    <p class="m-0 text-center text-xs text-muted">← → step · Home/End · R replay · Space pause</p>
  </footer>
</section>

<style>
.tag {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1.5px solid var(--color-card-border);
  color: var(--color-ink);
}
.tag-input {
  background: var(--color-sign-fill);
}
.tag-work {
  background: var(--color-exp-fill);
}
.tag-round {
  background: var(--color-warn-fill);
}
.tag-result {
  background: var(--color-frac-fill);
}
.content {
  grid-area: 1 / 1;
}
.change-add .sym {
  color: var(--color-ok-ink);
}
.change-remove .sym {
  color: var(--color-danger-ink);
}
.change-change .sym {
  color: var(--color-exp-strong);
}
.btn {
  transition:
    transform 120ms ease,
    box-shadow 120ms ease,
    background-color 150ms ease,
    border-color 150ms ease;
}
.back-btn[aria-disabled="false"]:hover {
  border-color: var(--color-action-border);
  transform: translateY(-1px);
}
.back-btn[aria-disabled="false"]:active {
  transform: translateY(1px);
}
.back-btn[aria-disabled="true"] {
  opacity: 0.45;
  cursor: not-allowed;
}
.next-btn {
  box-shadow: 1.5px 2.5px 0 var(--color-shadow-ink);
}
.next-btn:hover {
  transform: translate(-0.5px, -1px);
  box-shadow: 2px 3.5px 0 var(--color-shadow-ink);
}
.next-btn:active {
  transform: translate(1.5px, 2px);
  box-shadow: none;
}
@media (max-width: 1023px) {
  .guide-card {
    flex: none;
    overflow: visible;
  }
  .guide-body {
    overflow: visible;
  }
  .guide-foot {
    display: none;
  }
}
</style>
