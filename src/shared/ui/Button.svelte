<script lang="ts">
// Shared button; renders a link when given an href.
import ArrowLeft from '@lucide/svelte/icons/arrow-left'
import ArrowRight from '@lucide/svelte/icons/arrow-right'
import type { Snippet } from 'svelte'

type Variant = 'primary' | 'secondary' | 'tertiary'
type Icon = 'arrow-left' | 'arrow-right'
type Props = {
  variant?: Variant
  size?: 'normal' | 'small'
  icon?: Icon
  href?: string
  type?: 'button' | 'submit'
  disabled?: boolean
  full?: boolean
  fullOnMobile?: boolean
  label?: string
  pressed?: boolean
  expanded?: boolean
  controls?: string
  onclick?: (event: MouseEvent) => void
  children: Snippet
}
const {
  variant = 'secondary',
  size = 'normal',
  icon,
  href,
  type = 'button',
  disabled = false,
  full = false,
  fullOnMobile = false,
  label,
  pressed,
  expanded,
  controls,
  onclick,
  children,
}: Props = $props()
</script>

{#snippet content()}
  {#if icon === 'arrow-left'}
    <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
  {/if}
  {@render children()}
  {#if icon === 'arrow-right'}
    <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
  {/if}
{/snippet}

{#if href !== undefined}
  <a
    class="button {variant} {size}"
    class:full
    class:mobile-full={fullOnMobile}
    class:disabled
    {href}
    aria-label={label}
    aria-disabled={disabled ? 'true' : undefined}
    tabindex={disabled ? -1 : undefined}
    {onclick}
  >
    {@render content()}
  </a>
{:else}
  <button
    class="button {variant} {size}"
    class:full
    class:mobile-full={fullOnMobile}
    {type}
    {disabled}
    aria-label={label}
    aria-pressed={pressed}
    aria-expanded={expanded}
    aria-controls={controls}
    {onclick}
  >
    {@render content()}
  </button>
{/if}

<style>
.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--button-gap);
  box-sizing: border-box;
  height: var(--button-height);
  padding: var(--button-padding);
  border: 1px solid var(--color-line-strong);
  border-radius: var(--button-radius);
  background: var(--color-card);
  color: var(--color-ink);
  font: inherit;
  font-size: var(--text-body);
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background var(--button-hover-time) ease,
    border-color var(--button-hover-time) ease,
    transform var(--button-hover-time) ease;
}
.button.small {
  height: var(--button-height-small);
  padding: 0 10px;
  font-size: var(--text-small);
}
.button:hover {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
}
.button:active {
  transform: translateY(1px);
}
.button:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}
.button.primary {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 700;
  box-shadow: var(--shadow-sticker);
}
.button.primary:hover {
  background: color-mix(in srgb, var(--color-primary) 88%, var(--color-ink));
  border-color: color-mix(in srgb, var(--color-primary) 88%, var(--color-ink));
}
.button.tertiary {
  display: inline;
  height: auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primary);
  font-weight: 600;
  text-decoration: none;
  white-space: normal;
}
.button.tertiary:hover {
  background: none;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.button.tertiary:focus-visible {
  border-radius: 3px;
}
.button:disabled,
.button.disabled {
  opacity: 0.55;
  pointer-events: none;
}
.full {
  width: 100%;
}
@media (max-width: 600px) {
  .mobile-full {
    width: 100%;
  }
  .button.small {
    height: var(--button-height);
  }
}
</style>
