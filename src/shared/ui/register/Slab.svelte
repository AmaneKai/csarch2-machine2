<script lang="ts">
// The flat slab under the register cubes, with shaded side edges.
import { type Point, type SideEdge, slabThickness } from './iso'

type Props = { outline: Point[]; sideEdges: SideEdge[] }
const { outline, sideEdges }: Props = $props()

const topFill = 'var(--color-bg)'
const edgeColor = 'var(--color-line)'
const sideBlack = { left: 6, right: 20 }
const sideColor = (side: SideEdge['side'], extra: number): string =>
  `color-mix(in srgb, ${edgeColor}, black ${sideBlack[side] + extra}%)`

const toPoints = (points: Point[]): string =>
  points.map((point) => `${point.x},${point.y}`).join(' ')
const lowered = (point: Point): Point => ({ x: point.x, y: point.y + slabThickness })
const faceOf = (edge: SideEdge): string =>
  toPoints([edge.from, edge.to, lowered(edge.to), lowered(edge.from)])
</script>

<g>
  {#each sideEdges as edge, index (index)}
    <polygon
      points={faceOf(edge)}
      fill={sideColor(edge.side, 0)}
      stroke="var(--color-slab-stroke)"
      stroke-width="1.6"
      stroke-linejoin="round"
    />
  {/each}
  <polygon
    points={toPoints(outline)}
    fill={topFill}
    stroke="var(--color-slab-stroke)"
    stroke-width="1.8"
    stroke-linejoin="round"
  />
</g>
