<script lang="ts">
// The 32-bit register: 32 cubes on an isometric slab, filled in as the lesson places each bit.
import Bit from './Bit.svelte'
import {
  assertBitString,
  bitCount,
  drawOrder,
  fieldColors,
  fieldOf,
  fieldOutlines,
  project,
  registerGroups,
  registerViewBox,
  slotCoord,
} from './iso'
import Slab from './Slab.svelte'
import { type BlockState, restingBlock } from './scene-engine.svelte'

type Props = { bits: string; placed: number; blocks?: BlockState[] }
const { bits, placed, blocks }: Props = $props()

$effect.pre(() => {
  assertBitString(bits)
  if (!Number.isInteger(placed) || placed < 0 || placed > bitCount) {
    throw new RangeError(`placed must be an integer from 0 to ${bitCount}, got ${placed}.`)
  }
})

const order = drawOrder()
const slots = Array.from({ length: bitCount }, (_, bit) => {
  const { i, j } = slotCoord(bit)
  return { bit, ...project(i, j) }
})
const blockOf = (bit: number): BlockState => blocks?.[bit] ?? restingBlock(bit, placed)

let containerWidth = $state(0)
let svgWidth = $state(0)
const isWrappedMobile = $derived(containerWidth > 0 && containerWidth < 500)
const viewBox = registerViewBox()
const scale = $derived(svgWidth > 0 ? svgWidth / viewBox.width : 1)
const fontSize = $derived(Math.min(20, Math.max(12, 12 / scale)))

const mobileCellSize = 32
const mobileCellGap = 4
const mobileCellStep = mobileCellSize + mobileCellGap
const mobilePad = 12
const mobileViewWidth = mobilePad * 2 + 8 * mobileCellStep - mobileCellGap
const mobileViewHeight = 208

const wrappedCellCoords = (bit: number): { x: number; y: number } => {
  if (bit === 0) return { x: mobilePad, y: 8 }
  if (bit <= 8) return { x: mobilePad + (bit - 1) * mobileCellStep, y: 48 }
  const fracIndex = bit - 9
  const column = fracIndex % 8
  const row = 2 + Math.floor(fracIndex / 8)
  return { x: mobilePad + column * mobileCellStep, y: 8 + row * 40 }
}

const placedText = (from: number, to: number, label: string): string => {
  const count = Math.max(0, Math.min(placed, to) - from)
  const total = to - from
  if (count === 0) return `${label}: none placed`
  return `${label}: ${bits.slice(from, from + count)}${count < total ? `, ${count} of ${total} placed` : ', all placed'}`
}

const description = $derived(
  `Register: ${placed} of ${bitCount} bits placed. ${placedText(0, 1, 'Sign')}. ${placedText(1, 9, 'Exponent')}. ${placedText(9, 32, 'Fraction')}.`,
)
const diamond = '0,-9 18,0 0,9 -18,0'
</script>

<div class="frame" bind:clientWidth={containerWidth}>
  <div class="register" class:wrapped={isWrappedMobile}>
    {#if isWrappedMobile}
      <svg
        viewBox="0 0 {mobileViewWidth} {mobileViewHeight}"
        class="mobile-grid-svg"
        role="img"
        aria-label={description}
      >
        <title>{description}</title>
        {#each Array.from({ length: bitCount }, (_, index) => index) as bit (bit)}
          {@const position = wrappedCellCoords(bit)}
          {@const field = fieldOf(bit)}
          {@const isPlaced = bit < placed}
          {@const isLatest = placed > 0 && bit === placed - 1}
          <g transform="translate({position.x} {position.y})" data-field={field}>
            <rect
              width={mobileCellSize}
              height={mobileCellSize}
              rx="5"
              fill={isPlaced ? fieldColors[field] : 'var(--color-card)'}
              stroke="var(--color-slab-stroke)"
              stroke-width={isLatest ? '2.2' : '1.8'}
              stroke-dasharray={isPlaced ? fieldOutlines[field] : undefined}
            />
            {#if isLatest}
              <rect
                x="-2"
                y="-2"
                width={mobileCellSize + 4}
                height={mobileCellSize + 4}
                rx="7"
                fill="none"
                stroke="var(--color-primary)"
                stroke-width="2"
              />
            {/if}
            {#if isPlaced}
              <text
                x={mobileCellSize / 2}
                y={mobileCellSize / 2 + 5}
                text-anchor="middle"
                font-family="var(--font-mono)"
                font-size="14"
                font-weight="700"
                fill="var(--color-ink)"
              >
                {bits[bit]}
              </text>
            {/if}
          </g>
        {/each}
      </svg>
    {:else}
      <svg
        viewBox="{viewBox.x} {viewBox.y} {viewBox.width} {viewBox.height}"
        role="img"
        aria-label={description}
        bind:clientWidth={svgWidth}
      >
        <title>{description}</title>
        {#each registerGroups as group (group.field)}
          <Slab outline={group.outline} sideEdges={group.sideEdges} />
        {/each}
        {#each slots as slot (slot.bit)}
          <polygon
            points={diamond}
            transform="translate({slot.x} {slot.y})"
            fill="var(--color-bg)"
            stroke="var(--color-slab-stroke)"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
        {/each}
        {#each order as bit (bit)}
          {@const block = blockOf(bit)}
          {@const isLatest = placed > 0 && bit === placed - 1}
          {#if block.opacity > 0 || block.ring > 0}
            <g class:ambient-active={isLatest}>
              <Bit
                value={bits[bit] as '0' | '1'}
                field={fieldOf(bit)}
                x={block.x}
                y={block.y}
                opacity={block.opacity}
                ring={isLatest ? Math.max(block.ring, 0.55) : block.ring}
                {fontSize}
              />
            </g>
          {/if}
        {/each}
      </svg>
    {/if}

    <ul class="legend" aria-label="Register fields" data-testid="register-legend">
      {#each registerGroups as group (group.field)}
        <li data-testid="legend-item" data-field={group.field}>
          <span class="dot {group.field}" data-testid="legend-dot"></span>
          <span class="text" data-testid="legend-text">{group.label}</span>
        </li>
      {/each}
    </ul>
  </div>
</div>

<style>
.frame {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  container-type: inline-size;
}
.register {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  width: 100%;
  height: 100%;
}
.register.wrapped {
  flex-direction: column;
  align-items: stretch;
  height: auto;
}
svg {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  max-width: 700px;
  width: 100%;
  height: 100%;
  display: block;
}
.mobile-grid-svg {
  flex: none;
  width: 100%;
  max-width: 340px;
  height: auto;
  margin: 0 auto;
}
.legend {
  flex: none;
  align-self: flex-end;
  display: flex;
  flex-direction: column;
  margin: 0 0 4px;
  padding: 0;
  list-style: none;
  font-size: var(--text-body);
  color: var(--color-ink-2);
}
.register.wrapped .legend {
  align-self: flex-start;
  padding-left: 4px;
}
li {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 28px;
}
.dot {
  flex: none;
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid var(--color-card-border);
}
.dot.sign {
  background: var(--color-sign-fill);
  border-style: solid;
}
.dot.exp {
  background: var(--color-exp-fill);
  border-style: dashed;
}
.dot.frac {
  background: var(--color-frac-fill);
  border-style: dotted;
}
.text {
  white-space: nowrap;
}
.ambient-active {
  animation: bit-breathe 2.4s ease-in-out infinite;
}
@keyframes bit-breathe {
  0%,
  100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-2.5px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ambient-active {
    animation: none;
  }
}
@container (max-width: 520px) {
  .register {
    flex-direction: column;
    align-items: stretch;
    height: auto;
  }
  svg {
    flex: none;
    width: 100%;
    height: auto;
  }
  .legend {
    align-self: flex-start;
    padding-left: 4px;
  }
}
</style>
