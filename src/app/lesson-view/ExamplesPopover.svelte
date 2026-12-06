<script lang="ts">
// Dropdown of preset examples; picking one loads it into the input fields.
import ChevronDown from '@lucide/svelte/icons/chevron-down'
import X from '@lucide/svelte/icons/x'
import { cubicOut } from 'svelte/easing'
import { scale } from 'svelte/transition'
import { prefersReducedMotion } from '../../shared/lib/motion'
import { type ExamplePreset, shellLessonHref } from '../model'

type Props = {
  examples: readonly ExamplePreset[]
  onpick?: (example: ExamplePreset) => void
}
const { examples, onpick }: Props = $props()

let open = $state(false)
</script>

{#if examples.length > 0}
  <div class="relative">
    <button
      type="button"
      class="examples-btn h-[30px] px-2 border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer inline-flex items-center gap-1 hover:border-action-border"
      aria-expanded={open}
      onclick={() => (open = !open)}
    >
      Examples
      <ChevronDown size={13} aria-hidden="true" />
    </button>

    {#if open}
      <div
        class="popover absolute top-[calc(100%+6px)] left-0 w-[264px] p-2 bg-card border-[1.5px] border-card-border rounded-card z-[30]"
        role="dialog"
        aria-label="Example inputs"
        transition:scale={{
          start: 0.95,
          duration: prefersReducedMotion() ? 0 : 140,
          easing: cubicOut,
        }}
      >
        <div class="flex items-center justify-between text-xs font-bold text-muted mb-[6px]">
          <span>Try an example</span>
          <button
            type="button"
            class="border-0 bg-transparent text-muted cursor-pointer p-0.5 grid place-items-center"
            aria-label="Close examples"
            onclick={() => (open = false)}
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
        <ul class="m-0 p-0 list-none flex flex-col gap-[3px]">
          {#each examples as example (example.label + example.lesson)}
            <li>
              <a
                class="flex flex-col px-2 py-[6px] rounded-control no-underline text-ink hover:bg-primary-soft"
                href={shellLessonHref(example.folder, example.lesson, 1, example.params)}
                onclick={() => {
                  open = false
                  onpick?.(example)
                }}
              >
                <span class="text-xs font-bold">{example.label}</span>
                <span class="text-xs text-muted">{example.description}</span>
              </a>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
{/if}

<style>
.popover {
  box-shadow: 2px 3px 0 var(--color-shadow-ink);
}
</style>
