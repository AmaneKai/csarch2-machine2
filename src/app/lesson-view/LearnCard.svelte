<script lang="ts">
// Checklist of what the lesson teaches, ticked off as the steps advance.
import Check from '@lucide/svelte/icons/check'

type Props = {
  items: readonly string[]
  stepIndex: number
  stepCount: number
}
const { items, stepIndex, stepCount }: Props = $props()

const tickedCount = $derived.by(() => {
  if (stepCount <= 1) return items.length
  const ratio = stepIndex / (stepCount - 1)
  return Math.round(ratio * items.length)
})
</script>

<section
  class="learn-card shrink-0 bg-card border border-line rounded-card shadow-card px-[14px] py-[10px] flex flex-col gap-2"
  aria-label="You will learn"
>
  <span class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted">YOU'LL LEARN</span>
  <ul class="m-0 p-0 list-none flex flex-col gap-[6px]">
    {#each items as item, index (item)}
      {@const done = index < tickedCount}
      <li class="item flex items-start gap-2 text-xs leading-[1.35] text-muted" class:done>
        <span class="box" aria-hidden="true">
          {#if done}
            <Check size={10} strokeWidth={3} />
          {/if}
        </span>
        <span>{item}</span>
      </li>
    {/each}
  </ul>
</section>

<style>
.item {
  transition: color 220ms ease;
}
.item.done {
  color: var(--color-ink);
}
.box {
  width: 15px;
  height: 15px;
  flex: none;
  margin-top: 1px;
  border-radius: 4px;
  border: 1.5px solid var(--color-line-strong);
  display: grid;
  place-items: center;
  transition:
    background-color 220ms ease,
    border-color 220ms ease,
    transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
.item.done .box {
  background: var(--color-frac-fill);
  border-color: var(--color-frac-strong);
  color: var(--color-ok-ink);
  animation: box-tick 280ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes box-tick {
  0% {
    transform: scale(0.7);
  }
  100% {
    transform: scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .item.done .box {
    animation: none;
  }
}
</style>
