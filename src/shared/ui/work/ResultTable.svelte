<script lang="ts">
// Table comparing the result of each method.
import type { TableItem } from '../../lib/lesson'

type Props = { item: TableItem; isNew: boolean }
const { item, isNew }: Props = $props()
</script>

<div class="wrap" class:new={isNew}>
  <table>
    <thead>
      <tr>
        {#each item.columns as column (column)}
          <th scope="col">{column}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each item.rows as row, rowIndex (rowIndex)}
        <tr class:differs={row.differs}>
          {#each row.cells as cell, cellIndex (cellIndex)}
            <td>{cell}</td>
          {/each}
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
.differs td {
  background: var(--color-primary-soft);
}
</style>
