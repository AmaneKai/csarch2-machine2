<script lang="ts">
import type { Station } from '../../model/stations/station-plan'

type Props = { station: Station; moveIndex: number }
const { station, moveIndex }: Props = $props()
</script>

<section
  class="flex flex-col gap-1.5 min-h-0"
  aria-label="Calculation list"
  data-testid="calc-list"
>
  <div class="flex items-center justify-between gap-2">
    <span
      class="text-xs font-extrabold tracking-[0.06em] uppercase text-muted"
      data-testid="move-title"
    >
      {station.moves[moveIndex]}
    </span>
    <ol class="flex gap-1 m-0 p-0 list-none" aria-label="Moves of this station">
      {#each station.moves as move, index (index)}
        <li
          class="w-2.5 h-2.5 rounded-full border border-line-strong"
          class:bg-primary={index <= moveIndex}
          title={move}
        ></li>
      {/each}
    </ol>
  </div>
  <div class="calc overflow-y-auto max-h-[150px] flex flex-col gap-1.5 text-xs">
    {#each station.steps as step (step.id)}
      <div class="flex flex-col gap-0.5">
        <strong class="text-ink">{step.title}</strong>
        {#each step.lines as line, index (index)}
          <code class="block font-mono text-ink-2 break-all">{line}</code>
        {/each}
        {#if step.table}
          <details>
            <summary class="cursor-pointer text-muted">
              All {step.table.rows.length} partial-product rows
            </summary>
            <div class="overflow-x-auto">
              <table class="font-mono text-xs">
                <thead>
                  <tr>
                    {#each step.table.columns as column (column)}
                      <th class="text-left pr-2">{column}</th>
                    {/each}
                  </tr>
                </thead>
                <tbody>
                  {#each step.table.rows as tableRow, rowIndex (rowIndex)}
                    <tr>
                      {#each tableRow as cell, cellIndex (cellIndex)}
                        <td class="pr-2 whitespace-nowrap">{cell}</td>
                      {/each}
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </details>
        {/if}
      </div>
    {/each}
  </div>
</section>
