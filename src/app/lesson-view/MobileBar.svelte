<script lang="ts">
// Back/next bar shown on small screens.
import ArrowLeft from '@lucide/svelte/icons/arrow-left'
import ArrowRight from '@lucide/svelte/icons/arrow-right'

type Props = {
  canGoBack: boolean
  nextLabel: string
  onback: () => void
  onnext: () => void
}
const { canGoBack, nextLabel, onback, onnext }: Props = $props()

const handleBack = (): void => {
  if (canGoBack) onback()
}
</script>

<div
  class="mobile-bar fixed inset-x-0 bottom-0 z-[45] hidden gap-2 px-3 py-[10px] bg-card border-t border-line"
>
  <button
    type="button"
    class="btn back-btn inline-flex items-center gap-1.5 h-[40px] px-[14px] rounded-control text-[13px] font-bold cursor-pointer border border-line-strong bg-bg text-ink"
    aria-disabled={!canGoBack}
    onclick={handleBack}
  >
    <ArrowLeft size={14} aria-hidden="true" />
    Back
  </button>
  <button
    type="button"
    class="next-btn inline-flex items-center justify-center gap-1.5 flex-1 min-w-0 h-[40px] px-[14px] rounded-control text-[13px] font-bold cursor-pointer border-[1.5px] border-action-border bg-primary-soft text-ink"
    onclick={onnext}
  >
    <span class="truncate">{nextLabel}</span>
    <ArrowRight size={14} class="shrink-0" aria-hidden="true" />
  </button>
</div>

<style>
.back-btn[aria-disabled="true"] {
  opacity: 0.45;
  cursor: not-allowed;
}
@media (max-width: 1023px) {
  .mobile-bar {
    display: flex;
    box-shadow: var(--shadow-bar);
  }
  .next-btn {
    box-shadow: 1.5px 2.5px 0 var(--color-shadow-ink);
  }
}
</style>
