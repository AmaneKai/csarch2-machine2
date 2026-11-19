<script lang="ts">
/** A flat label: one pill states one fact. Same look in every lesson machine. */
type Props = {
  x: number
  y: number
  text: string
  tone?: 'plain' | 'strong' | 'bad'
  fade?: number
  pop?: boolean
}
const { x, y, text, tone = 'plain', fade = 1, pop = false }: Props = $props()

const width = $derived(text.length * 7.6 + 18)
const fill = $derived(
  tone === 'bad'
    ? 'var(--color-danger-fill)'
    : tone === 'strong'
      ? 'var(--color-primary-soft)'
      : 'var(--color-card)',
)
const stroke = $derived(tone === 'bad' ? 'var(--color-danger-ink)' : 'var(--color-card-border)')
</script>

<g class={pop ? 'st-pop' : ''} opacity={fade} data-pill>
  <rect
    x={x - width / 2}
    y={y - 10}
    {width}
    height="20"
    rx="10"
    {fill}
    {stroke}
    stroke-width="1.5"
  />
  <text
    {x}
    y={y + 4}
    text-anchor="middle"
    font-size="12"
    font-weight="700"
    font-family="var(--font-mono)"
    fill="var(--color-ink)"
  >
    {text}
  </text>
</g>

<style>
:global(.st-pop) {
  transform-box: fill-box;
  transform-origin: center;
  animation: st-pop 320ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
@keyframes st-pop {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  :global(.st-pop) {
    animation: none;
  }
}
</style>
