<script lang="ts">
// Buttons that copy the result as spaced binary, hexadecimal or decimal.
import Check from '@lucide/svelte/icons/check'
import Copy from '@lucide/svelte/icons/copy'
import type { CopyableResult } from './resolve-lesson'

type Props = {
  copyResult: CopyableResult
}
const { copyResult }: Props = $props()

let copiedKey = $state<string | null>(null)

const copyText = (key: string, value: string): void => {
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    void navigator.clipboard.writeText(value)
  }
  copiedKey = key
  setTimeout(() => {
    if (copiedKey === key) copiedKey = null
  }, 1500)
}

const buttons = $derived([
  {
    key: 'bin',
    idleLabel: 'Copy binary',
    copiedLabel: 'Copied binary!',
    value: copyResult.spacedBinary,
  },
  {
    key: 'hex',
    idleLabel: `Copy hex (${copyResult.hex})`,
    copiedLabel: 'Copied hex!',
    value: copyResult.hex,
  },
  {
    key: 'dec',
    idleLabel: `Copy decimal (${copyResult.decimal})`,
    copiedLabel: 'Copied decimal!',
    value: copyResult.decimal,
  },
])
</script>

<div class="copy-bar shrink-0 flex items-center gap-[6px] flex-wrap">
  {#each buttons as button (button.key)}
    {@const copied = copiedKey === button.key}
    <button
      type="button"
      class="copy-btn inline-flex items-center gap-1.5 h-[28px] px-[9px] border border-line-strong rounded-control bg-bg text-ink text-xs font-bold cursor-pointer hover:border-action-border hover:bg-primary-soft"
      onclick={() => copyText(button.key, button.value)}
    >
      {#if copied}
        <Check size={12} aria-hidden="true" />
      {:else}
        <Copy size={12} aria-hidden="true" />
      {/if}
      {copied ? button.copiedLabel : button.idleLabel}
    </button>
  {/each}
</div>
