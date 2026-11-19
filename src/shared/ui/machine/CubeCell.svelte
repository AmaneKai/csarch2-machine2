<script lang="ts">
import { getContext } from 'svelte'
type Props = {
  x: number
  y: number
  fill: string
  text: string
  size?: number
  ghost?: boolean
  title?: string
}
const { x, y, fill, text, size = 11, ghost = false, title }: Props = $props()

const floor = getContext<(() => number) | undefined>('textFloor')
const shownSize = $derived(Math.max(size, floor?.() ?? 0))

const stroke = 'var(--color-bit-stroke)'
const dash = $derived(ghost ? '3 2' : undefined)
</script>

<!-- Same cube shape as the register's Bit, so every lesson shares one isometric language. -->
<g transform="translate({x} {y})" opacity={ghost ? 0.55 : 1}>
  {#if title}
    <title>{title}</title>
  {/if}
  <polygon
    points="-18,-9 0,0 0,9 -18,0"
    fill="color-mix(in srgb, {fill}, black 12%)"
    {stroke}
    stroke-width="1.6"
    stroke-linejoin="round"
  />
  <polygon
    points="18,-9 0,0 0,9 18,0"
    fill="color-mix(in srgb, {fill}, black 28%)"
    {stroke}
    stroke-width="1.6"
    stroke-linejoin="round"
  />
  <polygon
    points="0,-18 18,-9 0,0 -18,-9"
    {fill}
    {stroke}
    stroke-width="1.6"
    stroke-linejoin="round"
    stroke-dasharray={dash}
  />
  <text
    x="0"
    y="-5"
    text-anchor="middle"
    font-size={shownSize}
    font-weight="600"
    font-family="var(--font-mono)"
    fill="var(--color-ink)"
  >
    {text}
  </text>
</g>
