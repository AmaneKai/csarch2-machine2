<script lang="ts">
import { Gauge } from '@lucide/svelte'
import {
  getAnimationSpeed,
  maximumAnimationSpeed,
  minimumAnimationSpeed,
  setAnimationSpeed,
} from '../../shared/lib/motion'

// The pace applies to the next move that plays; a move already running finishes at its own pace.
let speed = $state(getAnimationSpeed())

const update = (event: Event): void => {
  speed = Number((event.currentTarget as HTMLInputElement).value)
  setAnimationSpeed(speed)
}
</script>

<label
  class="inline-flex items-center gap-1.5 text-xs font-bold text-muted"
  data-testid="speed-slider"
>
  Speed
  <input
    type="range"
    class="w-[56px] accent-[var(--color-primary)] cursor-pointer"
    min={minimumAnimationSpeed}
    max={maximumAnimationSpeed}
    step="0.25"
    value={speed}
    oninput={update}
    aria-label="Animation speed"
    aria-valuetext="{speed}x"
  >
  <span class="w-[26px] text-ink tabular-nums">{speed}x</span>
</label>
