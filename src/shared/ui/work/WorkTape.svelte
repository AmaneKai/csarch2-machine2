<script lang="ts">
// Collapsible tape of the repeated halving or doubling rows, with copy support.
import {
  counterText,
  cycleVisible,
  inCycle,
  rowsAsText,
  stopVisible,
  type Tape,
  trayDigits,
} from '../../lib/lesson'
import Button from '../Button.svelte'

type Entry = { index: number; gap?: number; isNew: boolean }
type Props = { tape: Tape; entries: Entry[]; revealed: number }
const { tape, entries, revealed }: Props = $props()

const panelId = `tape-panel-${Math.random().toString(36).slice(2, 8)}`
let open = $state(false)
let copied = $state('')
let scroller: HTMLElement | undefined = $state()

const digits = $derived(trayDigits(tape, revealed))
const counter = $derived(counterText(tape, revealed))
const showCycle = $derived(cycleVisible(tape, revealed))
const showStop = $derived(stopVisible(tape, revealed))
const label = $derived(tape.kind === 'halving' ? 'Halving' : 'Doubling')

$effect(() => {
  entries.length
  if (!scroller) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  scroller.scrollTo({ top: scroller.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
})

const copyRows = async (): Promise<void> => {
  try {
    await navigator.clipboard.writeText(rowsAsText(tape))
    copied = `Copied ${tape.rows.length} rows.`
  } catch {
    copied = 'Copy is not available here. Use Show all rows and select the text.'
  }
}
</script>

<section class="tape" aria-label="{label} work tape">
  <div class="head">
    <span class="counter" data-testid="tape-counter">{counter}</span>
    <div class="tray" data-testid="tape-tray">
      <span class="tray-label">bits so far</span>
      {#if tape.kind === 'doubling'}
        <span class="point">.</span>
      {/if}
      {#each digits as digit, position (position)}
        <span
          class="cell"
          class:fresh={tape.digitOrder === 'newest-left'
            ? position === 0
            : position === digits.length - 1}
          >{digit}</span
        >
      {/each}
    </div>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <section
    class="scroll"
    tabindex="0"
    aria-label="{label} rows, newest at the bottom"
    bind:this={scroller}
    data-testid="tape-window"
  >
    <table>
      <thead>
        <tr>
          {#each tape.columns as column, columnIndex (column)}
            <th scope="col" class:number={columnIndex === 0 || columnIndex === 2}>{column}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each entries as entry, position (position)}
          {#if entry.gap !== undefined}
            <tr class="gap" data-testid="tape-gap">
              <td colspan={tape.columns.length}>… {entry.gap} more rows</td>
            </tr>
          {:else}
            {@const row = tape.rows[entry.index]}
            <tr
              class:cycle={showCycle && inCycle(tape, entry.index)}
              class:fresh={entry.isNew}
              class:old={position < entries.length - 1}
              data-testid="tape-row"
            >
              {#each row.cells as cell, columnIndex (columnIndex)}
                <td class:number={columnIndex === 0 || columnIndex === 2}>{cell}</td>
              {/each}
            </tr>
          {/if}
        {/each}
      </tbody>
    </table>
  </section>

  <p class="note" aria-live="polite">
    {#if showCycle && tape.cycle}
      <strong>{tape.cycle.digits}</strong>
      repeats forever. One full cycle is highlighted.
    {/if}
    {#if showStop}
      {tape.stopDetail}
    {/if}
  </p>

  <div class="actions">
    <Button size="small" expanded={open} controls={panelId} onclick={() => (open = !open)}>
      {open ? 'Hide all rows' : 'Show all rows'}
    </Button>
    <Button size="small" onclick={copyRows}>Copy rows</Button>
    <span class="status" role="status">{copied}</span>
  </div>

  {#if open}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <section
      id={panelId}
      class="all"
      tabindex="0"
      aria-label="All {tape.rows.length} {label.toLowerCase()} rows"
      data-testid="tape-all"
    >
      <table>
        <thead>
          <tr>
            {#each tape.columns as column, columnIndex (column)}
              <th scope="col" class:number={columnIndex === 0 || columnIndex === 2}>{column}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each tape.rows as row, rowIndex (rowIndex)}
            <tr class:cycle={inCycle(tape, rowIndex)}>
              {#each row.cells as cell, columnIndex (columnIndex)}
                <td class:number={columnIndex === 0 || columnIndex === 2}>{cell}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </section>
  {/if}
</section>

<style>
.tape {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  font-size: var(--text-small);
  color: var(--color-muted);
}
.counter {
  font-weight: 700;
  color: var(--color-ink-2);
}
.tray {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
  min-height: var(--tape-row-height);
}
.tray-label {
  margin-right: 6px;
}
.point {
  font-weight: 800;
  color: var(--color-ink);
}
.cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 24px;
  border: 1px solid var(--color-line-strong);
  border-radius: 4px;
  background: var(--color-card);
  color: var(--color-ink);
  font-weight: 700;
  font-size: var(--text-body);
}
.cell.fresh {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
  animation: drop var(--duration-tape-row) ease-out;
}
.scroll {
  box-sizing: border-box;
  height: calc(var(--tape-row-height) * (var(--tape-window-rows) + 1));
  overflow: auto;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-card);
}
.all {
  max-height: 320px;
  overflow: auto;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-card);
  background: var(--color-card);
}
.scroll:focus-visible,
.all:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--font-mono);
  font-size: var(--text-body);
  font-variant-numeric: tabular-nums;
}
th {
  position: sticky;
  top: 0;
  height: var(--tape-row-height);
  padding: 0 12px;
  background: var(--color-card);
  border-bottom: 1px solid var(--color-line);
  font-size: var(--text-small);
  font-weight: 700;
  color: var(--color-muted);
  text-align: left;
  white-space: nowrap;
}
td {
  height: var(--tape-row-height);
  padding: 0 12px;
  white-space: nowrap;
  text-align: left;
}
.number {
  text-align: right;
}
tbody tr:nth-child(even) {
  background: var(--color-bg);
}
tbody tr {
  border-bottom: 1px solid var(--color-line);
}
tr.old {
  color: var(--color-muted);
}
tr.cycle {
  background: var(--color-primary-soft);
  color: var(--color-ink);
  font-weight: 700;
}
tr.fresh {
  animation: rise var(--duration-tape-row) ease-out;
}
.gap td {
  color: var(--color-muted);
  text-align: center;
}
.note {
  margin: 0;
  min-height: 1.4em;
  font-size: var(--text-body);
  color: var(--color-ink);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.status {
  font-size: var(--text-small);
  color: var(--color-muted);
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
}
</style>
