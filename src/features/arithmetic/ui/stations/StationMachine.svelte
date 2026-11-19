<script lang="ts">
import { getContext } from 'svelte'
import type { Station, StationPlan } from '../../model/stations/station-plan'
import { CubeCell as AssetCell } from '../../../../shared/ui/machine'

type Props = { plan: StationPlan; station: Station; moveIndex: number; animate: boolean }
const { plan, station, moveIndex, animate }: Props = $props()

// Why a machine fades on its last move: the lesson story is "appear, work, send the result to the
// main asset, then fade". The result already sits in the rows, so the machine steps back.
const finished = $derived(moveIndex === station.moves.length - 1 && station.id !== 'special')
const pop = $derived(animate ? 'st-pop' : '')

const value = (key: string): string | number | boolean | undefined =>
  station.steps.find((step) => key in step.values)?.values[key]
const text = (key: string): string => String(value(key) ?? '')
const number = (key: string): number => Number(value(key) ?? 0)

const floor = getContext<(() => number) | undefined>('textFloor')
const pillSize = $derived(Math.max(12, floor?.() ?? 0))
const pillWidth = (label: string): number => label.length * pillSize * 0.63 + 18
</script>

{#snippet pill(x: number, y: number, label: string, tone: 'plain' | 'strong' | 'bad' = 'plain')}
  <g class={pop}>
    <rect
      x={x - pillWidth(label) / 2}
      y={y - 10}
      width={pillWidth(label)}
      height="20"
      rx="10"
      fill={tone === 'bad'
        ? 'var(--color-danger-fill)'
        : tone === 'strong'
          ? 'var(--color-primary-soft)'
          : 'var(--color-card)'}
      stroke={tone === 'bad' ? 'var(--color-danger-ink)' : 'var(--color-card-border)'}
      stroke-width="1.5"
    />
    <text
      {x}
      y={y + 4}
      text-anchor="middle"
      font-size={pillSize}
      font-weight="700"
      font-family="var(--font-mono)"
      fill="var(--color-ink)"
    >
      {label}
    </text>
  </g>
{/snippet}

<g class="machine" opacity={finished ? 0.45 : 1} data-station={station.id} data-testid="machine">
  {#if station.id === 'align'}
    {@const shift = number('shiftAmount')}
    {#if moveIndex >= 0}
      <AssetCell
        x={110}
        y={110}
        fill="var(--color-exp-fill)"
        text={text('aUnbiasedExponent')}
        size={11}
      />
      <AssetCell
        x={290}
        y={110}
        fill="var(--color-exp-fill)"
        text={text('bUnbiasedExponent')}
        size={11}
      />
      {@render pill(110, 70, 'exponent of A')}
      {@render pill(290, 70, 'exponent of B')}
    {/if}
    {#if moveIndex >= 1}
      {@render pill(200, 120, shift === 0 ? 'equal: no shift' : `d = ${shift}`, 'strong')}
      {#if shift > 0}
        <path
          d="M{text('shiftedOperand') === 'A' ? 130 : 270} 150 L{text('shiftedOperand') === 'A'
            ? 200
            : 200} 150"
          stroke="var(--color-primary)"
          stroke-width="2"
          fill="none"
          marker-end="url(#asset-arrow)"
        />
        {@render pill(200, 160, `${text('shiftedOperand')} shifts right ${shift}`)}
      {/if}
    {/if}
  {:else if station.id === 'add'}
    {@const carries = text('carries')}
    {@const count = carries.split('').filter((digit) => digit === '1').length}
    {@const subtracting = station.steps[0]?.title.startsWith('Subtract')}
    {@render pill(60, 110, subtracting ? '−' : '+', 'strong')}
    {#if moveIndex >= 1}
      {@render pill(200, 80, `${count} ${subtracting ? 'borrows' : 'carries'}`, 'strong')}
      {#each carries
        .split('')
        .slice(0, 24)
        .map((digit, index) => ({ digit, index }))
        .filter((entry) => entry.digit === '1')
        .slice(0, 8) as entry, order (entry.index)}
        <g class={pop} style="animation-delay: {order * 90}ms">
          <AssetCell
            x={80 + order * 34}
            y={140}
            fill="var(--color-warn-fill)"
            text="1"
            size={11}
            title="column {entry.index}"
          />
        </g>
      {/each}
    {/if}
    {#if moveIndex >= 2 && value('carryOut') === true}
      {@render pill(300, 110, 'carry out: one more digit', 'strong')}
    {/if}
  {:else if station.id === 'sign-exponent'}
    {@const [a, b] = plan.result.operands}
    {#if moveIndex >= 0}
      {@render pill(
        110,
        90,
        `${a.decoded.sign} XOR ${b.decoded.sign} = ${text('resultSign')}`,
        'strong',
      )}
    {/if}
    {#if moveIndex >= 1}
      {@render pill(
        270,
        90,
        `${text('aUnbiasedExponent')} + ${text('bUnbiasedExponent')} = ${text('unbiasedExponentSum')}`,
        'strong',
      )}
    {/if}
  {:else if station.id === 'multiply'}
    {@const rows = station.steps[0]?.table?.rows.filter((entry) => entry[1] === '1') ?? []}
    {@render pill(110, 70, `${text('partialProductCount')} partial products`)}
    {#if moveIndex >= 1}
      {#each rows.slice(0, 5) as entry, index (entry[0])}
        <g class={pop} style="animation-delay: {index * 120}ms">
          <rect
            x={150 + index * 10}
            y={96 + index * 12}
            width="170"
            height="8"
            rx="3"
            fill="var(--color-frac-fill)"
            stroke="var(--color-card-border)"
            stroke-width="1.2"
          >
            <title>shift {entry[0]}: {entry[2]}</title>
          </rect>
        </g>
      {/each}
      {#if rows.length > 5}
        {@render pill(250, 168, `… ${rows.length - 5} more rows`)}
      {/if}
    {/if}
    {#if moveIndex >= 2}
      {@render pill(110, 120, `product: ${text('productWidth')} digits`, 'strong')}
    {/if}
  {:else if station.id === 'normalize'}
    {@const shift = number('normalizeShift')}
    {@const direction = text('shiftDirection')}
    {#if direction === 'none'}
      {@render pill(200, 100, 'already normalized', 'strong')}
    {:else}
      {@render pill(110, 90, `shift ${direction} ${Math.abs(shift)}`, 'strong')}
      {#if moveIndex >= 1}
        <path
          d={direction === 'left' ? 'M260 110 L140 110' : 'M140 110 L260 110'}
          stroke="var(--color-primary)"
          stroke-width="2.4"
          fill="none"
          marker-end="url(#asset-arrow)"
          class={pop}
        />
      {/if}
    {/if}
    {#if moveIndex >= 1}
      {@render pill(300, 90, `exponent ${text('exponentBefore')} → ${text('exponentAfter')}`)}
    {/if}
  {:else if station.id === 'round'}
    {@const outcome = station.steps[0]?.id}
    {@const dropped = text('droppedBits')}
    {#if outcome === 'overflow' || outcome === 'underflow'}
      {@render pill(
        200,
        90,
        outcome === 'overflow' ? 'too big for binary32' : 'too small: rounds to zero',
        'bad',
      )}
    {:else}
      {@render pill(110, 70, `keep 24 digits`)}
      {@render pill(290, 70, `dropped 0.${dropped.slice(0, 6)}${dropped.length > 6 ? '…' : ''}`)}
      {#if moveIndex >= 1}
        <g class={pop}>
          <rect
            x="150"
            y="100"
            width={Math.max(6, 100 * (dropped.startsWith('1') ? 0.7 : 0.3))}
            height="10"
            rx="3"
            fill="var(--color-warn-fill)"
            stroke="var(--color-card-border)"
            stroke-width="1.5"
          />
          <rect
            x="150"
            y="116"
            width="50"
            height="10"
            rx="3"
            fill="var(--color-card)"
            stroke="var(--color-card-border)"
            stroke-width="1.5"
          />
          <text
            x="258"
            y="109"
            font-size={pillSize}
            font-family="var(--font-mono)"
            fill="var(--color-ink)"
          >
            dropped
          </text>
          <text
            x="208"
            y="125"
            font-size={pillSize}
            font-family="var(--font-mono)"
            fill="var(--color-ink)"
          >
            half
          </text>
        </g>
        {@render pill(110, 118, text('increment') === 'true' ? 'round up' : 'round down', 'strong')}
        {#if value('tie') === true}
          {@render pill(110, 146, 'tie: pick the even one')}
        {/if}
      {/if}
      {#if moveIndex >= 2 && value('carriedOut') === true}
        {@render pill(200, 168, '1000…0: point moves, exponent + 1', 'strong')}
      {/if}
    {/if}
  {:else}
    {@const step = station.steps[0]}
    {@render pill(200, 80, step?.title ?? 'Special case', 'strong')}
    {#each (step?.lines ?? []).slice(0, 2) as line, index (index)}
      {@render pill(200, 112 + index * 28, line)}
    {/each}
  {/if}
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
