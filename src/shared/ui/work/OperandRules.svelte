<script lang="ts">
// Table of special-value rules (NaN, Infinity, zero) with the matching row highlighted.
import type { RulesItem } from '../../lib/lesson'

type Props = { item: RulesItem; isNew: boolean }
const { item, isNew }: Props = $props()
</script>

<div class="wrap" class:new={isNew}>
  <table>
    <caption class="visually-hidden">
      Rules for special values
    </caption>
    <thead>
      <tr>
        <th scope="col">Operands</th>
        <th scope="col">Result</th>
      </tr>
    </thead>
    <tbody>
      {#each item.rows as rule, index (index)}
        <tr
          class:hot={index === item.active}
          aria-current={index === item.active ? 'true' : undefined}
        >
          <td>{rule.operands}</td>
          <td>{rule.result}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
.wrap {
  border: 1px solid var(--color-line);
  border-radius: var(--radius-row);
}
table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 12px;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
th {
  text-align: left;
  font-weight: 500;
  font-size: 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-muted);
  padding: 5px 8px;
  background: var(--color-bg);
}
td {
  padding: 5px 8px;
  border-top: 1px solid var(--color-line);
}
.hot td {
  background: var(--color-primary-soft);
  border-top-color: var(--color-primary);
  font-weight: 600;
}
</style>
