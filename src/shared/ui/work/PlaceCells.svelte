<script lang="ts">
// Place-value cells that light up as each power of two is tested.
import type { PlaceCell } from '../../lib/lesson'
import { popIn } from '../../lib/motion'

type Props = { cells: PlaceCell[] }
const { cells }: Props = $props()

let elements: HTMLElement[] = $state([])
const hotIndex = $derived(cells.findIndex((cell) => cell.state === 'hot'))

$effect(() => {
  const element = elements[hotIndex]
  if (hotIndex >= 0 && element) popIn(element)
})
</script>

<ol class="cells" aria-label="Place values from 128 down to 1">
  {#each cells as cell, index (cell.weight)}
    <li class="cell {cell.state}" bind:this={elements[index]}>
      <small>{cell.weight}</small>
      <b>{cell.bit === '' ? '·' : cell.bit}</b>
    </li>
  {/each}
</ol>

<style>
.cells {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.cell {
  flex: 1 1 0;
  min-width: 34px;
  text-align: center;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-row);
  padding: 3px 2px;
  background: var(--color-bg);
  transition:
    background 220ms,
    border-color 220ms;
}
small {
  display: block;
  font-size: 12px;
  color: var(--color-muted);
}
b {
  display: block;
  font-family: var(--font-mono);
  font-weight: 500;
  font-size: 14px;
  color: var(--color-muted);
  transition: color 220ms;
}
@media (prefers-reduced-motion: reduce) {
  .cell,
  b {
    transition: none;
  }
}
.on {
  background: color-mix(in srgb, var(--color-exp-fill) 33%, transparent);
  border-color: var(--color-exp-fill);
}
.on b,
.off b,
.hot b {
  color: var(--color-ink);
}
.hot {
  background: var(--color-primary-soft);
  color: var(--color-ink);
  border-color: var(--color-primary);
}
</style>
