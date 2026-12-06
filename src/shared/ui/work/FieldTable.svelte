<script lang="ts">
// Table of how the exponent and fraction fields encode each kind of value.
import { type FieldRowId, fieldRows, fieldTableColumns } from '../../lib/lesson'

type Props = { active: FieldRowId | null; secondary?: FieldRowId | null; isNew: boolean }
const { active, secondary = null, isNew }: Props = $props()
</script>

<div class="wrap" class:new={isNew}>
  <table>
    <caption class="visually-hidden">
      How the exponent and fraction fields are used
    </caption>
    <thead>
      <tr>
        {#each fieldTableColumns as column (column)}
          <th scope="col">{column}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each fieldRows as fieldRow (fieldRow.id)}
        <tr
          class:hot={fieldRow.id === active || fieldRow.id === secondary}
          aria-current={fieldRow.id === active ? 'true' : undefined}
        >
          <td>{fieldRow.exponent}</td>
          <td>{fieldRow.fraction}</td>
          <td>{fieldRow.meaning}</td>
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
  font-family: var(--font-mono);
  padding: 5px 8px;
  border-top: 1px solid var(--color-line);
  overflow-wrap: anywhere;
}
.hot td {
  background: var(--color-primary-soft);
  border-top-color: var(--color-primary);
  font-weight: 600;
}
</style>
