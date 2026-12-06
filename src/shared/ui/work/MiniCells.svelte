<script lang="ts">
// Small cells showing how many of the 23 fraction bits are filled.
type Props = { digits: string; filled: number; fresh: number }
const { digits, filled, fresh }: Props = $props()
</script>

<div class="minis" role="img" aria-label="Fraction field, {filled} of 23 bits filled">
  {#each digits.split('') as digit, index (index)}
    {#if index < filled}
      <span class="mini filled" class:hot={index >= fresh} class:new={index >= fresh}>{digit}</span>
    {:else}
      <span class="mini"></span>
    {/if}
  {/each}
</div>

<style>
.minis {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
}
.mini {
  width: 16px;
  height: 22px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-row);
  font-family: var(--font-mono);
  font-size: 12px;
  text-align: center;
  line-height: 20px;
  background: var(--color-bg);
  box-sizing: border-box;
}
.filled {
  background: color-mix(in srgb, var(--color-frac-fill) 33%, transparent);
  border-color: var(--color-frac-fill);
}
.hot {
  background: var(--color-primary-soft);
  color: var(--color-ink);
  border-color: var(--color-primary);
}
</style>
