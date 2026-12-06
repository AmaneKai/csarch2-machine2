<script lang="ts">
// Renders the working blocks of a step in order and marks the newest ones.
import type { WorkBlock } from '../../lib/lesson'
import DigitsRow from './DigitsRow.svelte'
import FieldTable from './FieldTable.svelte'
import MiniCells from './MiniCells.svelte'
import Nibbles from './Nibbles.svelte'
import OperandRules from './OperandRules.svelte'
import PlaceCells from './PlaceCells.svelte'
import ResultTable from './ResultTable.svelte'
import Rows from './Rows.svelte'
import WorkTape from './WorkTape.svelte'

type Props = {
  blocks: WorkBlock[]
  firstNewItem: number
  hotIndex?: number | null
}
const { blocks, firstNewItem, hotIndex = null }: Props = $props()

const toneOf = (index: number, result?: boolean): 'normal' | 'hot' | 'result' => {
  if (result) return 'result'
  const isHot = hotIndex === null ? index >= firstNewItem : index === hotIndex
  return isHot ? 'hot' : 'normal'
}
</script>

{#each blocks as block, blockIndex (blockIndex)}
  {#if block.type === 'tape'}
    <WorkTape tape={block.tape} entries={block.entries} revealed={block.revealed} />
  {:else}
    {@const item = block.item}
    {@const index = block.index}
    {@const isNew = index >= firstNewItem}
    {#if item.kind === 'row'}
      <Rows text={item.text} tone={toneOf(index, item.result)} muted={item.muted} {isNew} />
    {:else if item.kind === 'places'}
      <PlaceCells cells={item.cells} />
    {:else if item.kind === 'minis'}
      <MiniCells digits={item.digits} filled={item.filled} fresh={item.fresh} />
    {:else if item.kind === 'nibbles'}
      <Nibbles nibbles={item.nibbles} />
    {:else if item.kind === 'digits'}
      <DigitsRow {item} {isNew} />
    {:else if item.kind === 'fields'}
      <FieldTable active={item.active} secondary={item.secondary} {isNew} />
    {:else if item.kind === 'rules'}
      <OperandRules {item} {isNew} />
    {:else}
      <ResultTable {item} {isNew} />
    {/if}
  {/if}
{/each}
