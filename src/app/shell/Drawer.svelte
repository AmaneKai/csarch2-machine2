<script lang="ts">
// Slide-in lesson menu for small screens.
import X from '@lucide/svelte/icons/x'
import type { ProgressMap } from '../model'
import Sidebar from './Sidebar.svelte'

type Props = {
  open: boolean
  activeLessonId: string | null
  progress: ProgressMap
  onclose: () => void
}
const { open, activeLessonId, progress, onclose }: Props = $props()

const handleKey = (event: KeyboardEvent): void => {
  if (open && event.key === 'Escape') onclose()
}
</script>

<svelte:window onkeydown={handleKey} />

{#if open}
  <div class="fixed inset-0 z-[60] flex">
    <button
      type="button"
      class="backdrop-btn fixed inset-0 border-0 p-0 cursor-pointer"
      aria-label="Close menu"
      onclick={onclose}
    ></button>
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      class="relative z-[1] w-[280px] max-w-[85vw] h-full bg-card flex flex-col shadow-card"
      role="dialog"
      aria-modal="true"
      aria-label="Lesson navigation"
      tabindex="-1"
      onkeydown={handleKey}
    >
      <div
        class="flex items-center justify-between px-[14px] py-[12px] border-b border-line text-[13px] font-extrabold"
      >
        <span>Lessons &amp; Navigation</span>
        <button
          type="button"
          class="border border-line rounded-control bg-bg text-ink w-[28px] h-[28px] grid place-items-center cursor-pointer"
          aria-label="Close menu"
          onclick={onclose}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div class="flex items-center gap-2 px-3 py-2 border-b border-line bg-bg text-xs font-bold">
        <a
          class="flex-1 text-center py-1.5 rounded-control border border-line bg-card text-ink no-underline"
          href="#/convert/decimal/1?value=12.375&mode=nearest"
          onclick={onclose}
        >
          Learn
        </a>
        <a
          class="flex-1 text-center py-1.5 rounded-control border border-line bg-card text-ink no-underline"
          href="#/cases"
          onclick={onclose}
        >
          Test cases
        </a>
      </div>
      <div class="flex-1 min-h-0">
        <Sidebar {activeLessonId} {progress} onnavigate={onclose} />
      </div>
    </div>
  </div>
{/if}

<style>
.backdrop-btn {
  background: color-mix(in srgb, var(--color-ink) 45%, transparent);
}
</style>
