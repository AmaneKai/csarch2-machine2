<script lang="ts">
// Test cases page: lists every example case grouped by topic, each linking to its lesson.
import ArrowRight from '@lucide/svelte/icons/arrow-right'
import { caseLabelOf, expectedLabelOf, groupedCases, shellHrefForCase } from '../model'

const groups = groupedCases()
</script>

<div class="flex-1 min-h-0 flex flex-col gap-[10px]">
  <header>
    <h1 class="m-0 text-[24px] font-extrabold outline-none" tabindex="-1">Test cases</h1>
    <p class="mt-1 mb-0 text-[13px] text-muted">
      Every example from the specification and test suite. Open any case directly in its lesson.
    </p>
  </header>

  <div class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pr-1">
    {#each groups as { group, entries } (group)}
      <section class="bg-card border border-line rounded-card shadow-card p-3">
        <h2 class="m-0 mb-2 text-[14px] font-extrabold">{group}</h2>
        <table class="w-full border-collapse text-xs">
          <thead>
            <tr>
              <th scope="col">Input</th>
              <th scope="col">Expected</th>
              <th scope="col">Lesson</th>
            </tr>
          </thead>
          <tbody>
            {#each entries as entry (`${entry.function}|${caseLabelOf(entry)}`)}
              <tr>
                <td class="font-mono">
                  {caseLabelOf(entry)}
                  {#if entry.note}
                    <span class="block text-xs text-muted">{entry.note}</span>
                  {/if}
                </td>
                <td class="font-mono">{expectedLabelOf(entry)}</td>
                <td>
                  <a
                    class="inline-flex items-center gap-1 px-2 py-[3px] rounded-control bg-primary-soft border border-action-border text-ink no-underline font-bold whitespace-nowrap hover:bg-bg"
                    href={shellHrefForCase(entry)}
                  >
                    Open lesson
                    <ArrowRight size={12} aria-hidden="true" />
                  </a>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </section>
    {/each}
  </div>
</div>

<style>
th,
td {
  text-align: left;
  padding: 6px 8px;
  border-bottom: 1px solid var(--color-line);
}
th {
  color: var(--color-muted);
  font-weight: 700;
}
</style>
