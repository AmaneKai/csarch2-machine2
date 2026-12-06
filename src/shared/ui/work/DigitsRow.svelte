<script lang="ts">
// Row of digits split into kept and dropped parts, for the rounding steps.
import type { DigitsItem } from '../../lib/lesson'

type Props = { item: DigitsItem; isNew: boolean }
const { item, isNew }: Props = $props()

const keptChars = $derived(item.kept.split(''))
const droppedChars = $derived(item.dropped.split(''))
const keptCount = $derived(keptChars.filter((character) => /[0-9]/.test(character)).length)
</script>

<div class="digits" class:new={isNew}>
  <div
    class="cells"
    role="img"
    aria-label="Kept digits {item.kept}, dropped digits {item.dropped || 'none'}"
  >
    {#each keptChars as character, index (index)}
      {#if character === '.'}
        <span class="dpt">.</span>
      {:else if character === '-'}
        <span class="cell sign">−</span>
      {:else}
        <span class="cell kept">{character}</span>
      {/if}
    {/each}
    {#each droppedChars as character, index (index)}
      <span class="cell drop">{character}</span>
    {/each}
  </div>

  <div class="legend">
    <span class="leg-kept">Green = kept ({keptCount} shown)</span>
    <span class="leg-drop">Dashed = dropped</span>
  </div>

  <div class="bar-wrap">
    <div class="bar">
      <div
        class="bar-fill"
        class:over={item.ratio >= 0.5}
        style:width="{Math.round(item.ratio * 1000) / 10}%"
      ></div>
      <div class="half-mark" aria-hidden="true"></div>
    </div>
    <div class="axis">
      <span>0</span>
      <span>half a step</span>
      <span>1 step</span>
    </div>
    <div class="bar-label">Dropped part: {item.relation}</div>
  </div>
</div>

<style>
.digits {
  background: var(--color-bg);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-row);
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cells {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
}
.cell {
  display: inline-flex;
  min-width: 26px;
  height: 30px;
  padding: 0 5px;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid var(--color-line-strong);
  background: var(--color-card);
  font-size: 14px;
  font-weight: 700;
}
.cell.sign {
  background: var(--color-sign-fill);
  border-color: var(--color-sign-strong);
  color: var(--color-ink);
}
.cell.kept {
  background: var(--color-frac-fill);
  border-color: var(--color-frac-strong);
  color: var(--color-ink);
}
.cell.drop {
  border-style: dashed;
  color: var(--color-muted);
}
.dpt {
  font-size: 18px;
  font-weight: 700;
  padding: 0 1px;
  color: var(--color-ink);
}
.legend {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--color-muted);
}
.leg-kept {
  color: var(--color-ok-ink);
  font-weight: 700;
}
.bar-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.bar {
  position: relative;
  height: 12px;
  border-radius: 6px;
  background: var(--color-card);
  border: 1px solid var(--color-line-strong);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: var(--color-exp-strong);
  transition: width 350ms ease;
}
.bar-fill.over {
  background: var(--color-sign-strong);
}
.half-mark {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  background: var(--color-ink);
}
.axis {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--color-muted);
}
.bar-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--color-ink);
}
</style>
