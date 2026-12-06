<script lang="ts">
// One bit drawn as an isometric cube, colored by its field (sign, exponent or fraction).
import { type Field, faceFill, fieldColors, fieldOutlines } from './iso'

type Props = {
  value: '0' | '1'
  field: Field
  x: number
  y: number
  opacity?: number
  ring?: number
  fontSize?: number
}
const { value, field, x, y, opacity = 1, ring = 0, fontSize = 12 }: Props = $props()

const color = $derived(fieldColors[field])
const dash = $derived(fieldOutlines[field])
</script>

<g transform="translate({x} {y})" {opacity} data-field={field}>
  <polygon
    points="0,-18 18,-9 0,0 -18,-9"
    fill={color}
    stroke="var(--color-bit-stroke)"
    stroke-width="1.8"
    stroke-linejoin="round"
    stroke-dasharray={dash}
  />
  <polygon
    points="-18,-9 0,0 0,9 -18,0"
    fill={faceFill(field, 12)}
    stroke="var(--color-bit-stroke)"
    stroke-width="1.8"
    stroke-linejoin="round"
  />
  <polygon
    points="18,-9 0,0 0,9 18,0"
    fill={faceFill(field, 28)}
    stroke="var(--color-bit-stroke)"
    stroke-width="1.8"
    stroke-linejoin="round"
  />
  {#if ring > 0}
    <polygon
      points="0,-18 18,-9 0,0 -18,-9"
      fill="none"
      stroke="var(--color-primary)"
      stroke-opacity={ring}
      stroke-width="3"
      stroke-linejoin="round"
    />
  {/if}
  <text
    x="0"
    y="-5"
    text-anchor="middle"
    font-family="var(--font-mono)"
    font-size={fontSize}
    font-weight="500"
    fill="var(--color-ink)"
  >
    {value}
  </text>
</g>
