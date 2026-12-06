<script lang="ts">
// Clickable list of all steps for jumping around the lesson.
import type { Step } from '../../shared/lib/lesson'

type Props = {
  steps: Step[]
  stepIndex: number
  onjump: (index: number) => void
}
const { steps, stepIndex, onjump }: Props = $props()

const stepCount = $derived(steps.length)
const fillPercent = $derived((stepIndex / stepCount) * 100)
const insetPercent = $derived(50 / stepCount)
</script>

<section
  class="shrink-0 bg-card border border-line rounded-card shadow-card px-3 pt-2 pb-[8px]"
  aria-label="Lesson progress"
>
  <div class="flex items-center justify-between mb-1">
    <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted">
      IN THIS LESSON
    </span>
    <span class="text-xs font-bold text-ink-2">Step {stepIndex + 1} of {steps.length}</span>
  </div>

  <nav class="relative py-[2px] min-w-0" aria-label="Lesson steps">
    <div
      class="line absolute top-[18px] h-[3px] -mt-px rounded-[2px] bg-line"
      style:left="{insetPercent}%"
      style:right="{insetPercent}%"
    ></div>
    <div
      class="fill absolute top-[18px] h-[3px] -mt-px rounded-[2px] bg-primary"
      style:left="{insetPercent}%"
      style:width="{fillPercent}%"
    ></div>
    <ol class="relative flex m-0 p-0 list-none">
      {#each steps as step, index (index)}
        <li class="flex-1 flex flex-col items-center gap-[2px] min-w-0">
          <button
            type="button"
            class="w-full min-h-[34px] p-0 border-0 bg-transparent grid place-items-center cursor-pointer"
            class:done={index < stepIndex}
            class:current={index === stepIndex}
            aria-current={index === stepIndex ? 'step' : undefined}
            aria-label="Step {index + 1}: {step.name}"
            onclick={() => onjump(index)}
          >
            <span class="dot">{index + 1}</span>
          </button>
          <span class="name text-xs text-muted text-center wrap-anywhere">{step.name}</span>
        </li>
      {/each}
    </ol>
    <p class="current-name hidden mt-[2px] mb-0 text-center text-xs font-semibold text-ink">
      Step {stepIndex + 1}: {steps[stepIndex].name}
    </p>
  </nav>
</section>

<style>
.fill {
  transition: width 700ms cubic-bezier(0.65, 0, 0.35, 1);
}
.dot {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  max-width: 100%;
  border-radius: 50%;
  box-sizing: border-box;
  border: 2px solid var(--color-line);
  background: var(--color-card);
  color: var(--color-muted);
  font-size: 12px;
  transition:
    transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1),
    background-color 200ms ease,
    border-color 200ms ease;
}
button:hover .dot {
  transform: scale(1.1);
  border-color: var(--color-ink);
}
button.done .dot {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
  color: var(--color-ink);
}
button.current .dot {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
  transform: scale(1.15);
}
button:hover:not(.current) .dot {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
}
@media (max-width: 600px) {
  .name {
    display: none;
  }
  .current-name {
    display: block;
  }
  .dot {
    width: 28px;
    height: 28px;
    font-size: 12px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .fill,
  .dot {
    transition: none;
  }
}
</style>
