<script lang="ts">
// Row of chips showing the running sign, exponent, fraction and hex values; a chip pulses when it changes.
import type { ChipDefinition } from '../../shared/lib/lesson'

type Props = {
  definitions: ChipDefinition[]
  values: string[]
  labels?: string[]
}
const { definitions, values, labels }: Props = $props()

let previousValues: string[] = []
let flashing = $state<boolean[]>([])

$effect(() => {
  const nextFlash = values.map((val, index) => {
    const prev = previousValues[index]
    return prev !== undefined && prev !== val && val !== ''
  })
  previousValues = [...values]
  if (nextFlash.some(Boolean)) {
    flashing = nextFlash
    const timer = setTimeout(() => {
      flashing = []
    }, 650)
    return () => clearTimeout(timer)
  }
})
</script>

<section class="chips grid grid-cols-4 gap-2" aria-label="Current values">
  {#each definitions as def, index (index)}
    {@const val = values[index] ?? ''}
    {@const filled = val !== ''}
    <div
      class="chip tone-{def.tone} relative py-[5px] pr-[10px] pl-[13px] border border-line rounded-control bg-bg flex flex-col gap-[2px] min-w-0"
      class:filled
      class:flash={flashing[index]}
    >
      <span
        class="text-xs font-bold tracking-[0.04em] uppercase text-muted whitespace-nowrap overflow-hidden text-ellipsis"
      >
        {labels?.[index] ?? def.label}
      </span>
      {#key val}
        <span
          class="value text-[15px] font-extrabold leading-[1.25] text-muted whitespace-nowrap overflow-hidden text-ellipsis"
          class:pop={filled && flashing[index]}
        >
          {filled ? val : '—'}
        </span>
      {/key}
    </div>
  {/each}
</section>

<style>
.chip {
  transition:
    background-color 280ms ease,
    border-color 220ms ease,
    transform 160ms ease,
    box-shadow 160ms ease;
}
.chip.filled {
  background: var(--color-card);
  border-color: var(--color-line-strong);
  box-shadow: 0 1px 0 color-mix(in srgb, var(--color-ink) 10%, transparent);
}
.chip:hover {
  transform: translateY(-1px);
}
.chip::before {
  content: "";
  position: absolute;
  left: 0;
  top: 4px;
  bottom: 4px;
  width: 4px;
  border-radius: 0 2px 2px 0;
  opacity: 0.45;
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}
.chip.filled::before {
  opacity: 1;
}
.tone-sign::before {
  background: var(--color-sign-strong);
}
.tone-exp::before {
  background: var(--color-exp-strong);
}
.tone-frac::before {
  background: var(--color-frac-strong);
}
.tone-hex::before {
  background: var(--color-primary);
}
.chip.flash {
  background: var(--color-warn-fill);
  border-color: var(--color-action-border);
}
.chip.filled .value {
  color: var(--color-ink);
}
.value.pop {
  animation: chip-value-pop 280ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes chip-value-pop {
  0% {
    opacity: 0.4;
    transform: translateY(4px) scale(0.96);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@media (max-width: 640px) {
  .chips {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (prefers-reduced-motion: reduce) {
  .chip,
  .chip::before {
    transition: none;
  }
  .chip:hover {
    transform: none;
  }
  .value.pop {
    animation: none;
  }
}
</style>
