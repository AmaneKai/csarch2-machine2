<script lang="ts">
// Groups of four bits with their 8-4-2-1 weights, used to read the hex digits.
import type { Nibble } from '../../lib/lesson'
import { fieldOf } from '../register'

type Props = { nibbles: Nibble[] }
const { nibbles }: Props = $props()

const weights = [8, 4, 2, 1]
</script>

<div class="nibbles">
  {#each nibbles as nibble (nibble.startBit)}
    <div class="nibble" class:new={nibble.fresh === true}>
      <div class="weights">{weights.join(' ')}</div>
      <div class="bits">
        {#each nibble.bits.split('') as bit, position (position)}
          <span class={fieldOf(nibble.startBit + position)}>{bit}</span>
        {/each}
      </div>
      <div class="equation">{nibble.equation ?? ''}</div>
      {#if nibble.digit !== undefined}
        <div class="digit">{nibble.digit}</div>
      {/if}
    </div>
  {/each}
</div>

<style>
.nibbles {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 5px;
}
@media (max-width: 720px) {
  .nibbles {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.nibble {
  background: var(--color-bg);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-row);
  padding: 2px 3px;
  text-align: center;
}
.weights {
  font-size: 12px;
  line-height: 1.15;
  color: var(--color-muted);
  letter-spacing: 0.03em;
}
.bits {
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.25;
  letter-spacing: 0.08em;
  font-weight: 500;
}
.sign {
  color: var(--color-sign-strong);
}
.exp {
  color: var(--color-exp-strong);
}
.frac {
  color: var(--color-frac-strong);
}
.equation {
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.15;
  color: var(--color-muted);
  margin-top: 1px;
  min-height: 14px;
}
.digit {
  margin-top: 1px;
  font-family: var(--font-mono);
  font-weight: 500;
  font-size: 13px;
  line-height: 1.25;
  background: var(--color-primary-soft);
  border: 1px solid var(--color-primary);
  border-radius: var(--radius-row);
}
</style>
