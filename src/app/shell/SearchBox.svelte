<script lang="ts">
// Search palette: filters lessons and examples as you type, with keyboard navigation and recent entries.
import Search from '@lucide/svelte/icons/search'
import X from '@lucide/svelte/icons/x'
import { tick } from 'svelte'
import { cubicOut } from 'svelte/easing'
import { fade, scale } from 'svelte/transition'
import { prefersReducedMotion } from '../../shared/lib/motion'
import { loadProgress, loadRecent, type RecentEntry } from '../model'
import { allLessons, buildSearchSections, folders } from './search-palette'

let open = $state(false)
let query = $state('')
let activeIndex = $state(0)
let inputElement: HTMLInputElement | undefined = $state()
let recent = $state<RecentEntry[]>([])

const openPalette = async (): Promise<void> => {
  recent = loadRecent()
  query = ''
  activeIndex = 0
  open = true
  await tick()
  inputElement?.focus()
}

const closePalette = (): void => {
  open = false
}

const sections = $derived(buildSearchSections(query, recent, loadProgress()))
const flatItems = $derived(sections.flatMap((section) => section.items))

$effect(() => {
  if (activeIndex >= flatItems.length) {
    activeIndex = Math.max(0, flatItems.length - 1)
  }
})

const choose = (href: string): void => {
  open = false
  query = ''
  window.location.hash = href
}

const handleWindowKey = (event: KeyboardEvent): void => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (open) closePalette()
    else void openPalette()
  } else if (open && event.key === 'Escape') {
    event.preventDefault()
    closePalette()
  }
}

const handleInputKey = (event: KeyboardEvent): void => {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (flatItems.length > 0) activeIndex = (activeIndex + 1) % flatItems.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (flatItems.length > 0) {
      activeIndex = (activeIndex - 1 + flatItems.length) % flatItems.length
    }
  } else if (event.key === 'Enter' && flatItems[activeIndex]) {
    event.preventDefault()
    choose(flatItems[activeIndex].href)
  }
}

const flatIndexOf = (itemId: string): number => flatItems.findIndex((item) => item.id === itemId)
</script>

<svelte:window onkeydown={handleWindowKey} />

<button
  type="button"
  class="search-trigger flex items-center gap-[7px] w-[264px] h-[34px] px-[9px] border border-line-strong rounded-control bg-bg text-muted text-[12px] cursor-pointer text-left hover:border-action-border hover:text-ink"
  aria-label="Search lessons and test cases"
  onclick={() => void openPalette()}
>
  <Search size={14} class="shrink-0" aria-hidden="true" />
  <span class="placeholder flex-1 min-w-0 whitespace-nowrap overflow-hidden text-ellipsis">
    Search lessons &amp; cases…
  </span>
  <kbd
    class="kbd shrink-0 text-xs px-[5px] py-px border border-line-strong rounded-[4px] bg-card text-muted"
    aria-hidden="true"
  >
    ⌘K
  </kbd>
</button>

{#if open}
  {@const dur = prefersReducedMotion() ? 0 : 160}
  <div class="fixed inset-0 z-[80] grid place-items-start justify-center pt-[min(10vh,72px)]">
    <button
      type="button"
      class="backdrop fixed inset-0 border-0 p-0 cursor-default"
      aria-label="Close search"
      onclick={closePalette}
      transition:fade={{ duration: dur }}
    ></button>
    <div
      class="palette relative z-[1] w-[min(660px,94vw)] max-h-[76vh] bg-card border-[1.5px] border-card-border rounded-[12px] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Search lessons and test cases"
      transition:scale={{ start: 0.96, duration: dur, easing: cubicOut }}
    >
      <div
        class="shrink-0 flex items-center gap-[10px] px-[14px] py-[12px] border-b border-line text-muted"
      >
        <Search size={16} class="shrink-0" aria-hidden="true" />
        <input
          bind:this={inputElement}
          bind:value={query}
          type="search"
          class="flex-1 min-w-0 border-0 bg-transparent text-ink text-[14px] outline-none"
          placeholder="Search lessons, examples, test cases…"
          aria-label="Search lessons and test cases"
          oninput={() => (activeIndex = 0)}
          onkeydown={handleInputKey}
        >
        <button
          type="button"
          class="inline-flex items-center gap-1 border border-line-strong rounded-[4px] bg-bg text-muted text-xs px-[7px] py-[2px] cursor-pointer"
          aria-label="Close search"
          onclick={closePalette}
        >
          <X size={12} aria-hidden="true" />
          <span>esc</span>
        </button>
      </div>

      <div class="flex-1 min-h-0 overflow-y-auto px-[12px] py-[8px] flex flex-col gap-[12px]">
        {#if flatItems.length === 0}
          <p class="my-4 text-center text-[13px] text-muted">
            No matching lessons or test cases for "{query}".
          </p>
        {:else}
          {#each sections as section (section.heading)}
            <section class="flex flex-col gap-[4px]">
              <div
                class="flex justify-between px-[6px] text-xs font-extrabold tracking-[0.06em] text-muted"
              >
                <span>{section.heading}</span>
                <span>{section.rightMeta}</span>
              </div>
              <ul class="m-0 p-0 list-none flex flex-col gap-[2px]">
                {#each section.items as item (item.id)}
                  {@const idx = flatIndexOf(item.id)}
                  {@const selected = idx === activeIndex}
                  <li>
                    <a
                      href={item.href}
                      class="palette-item flex items-center gap-[10px] px-[8px] py-[7px] rounded-control border border-transparent no-underline text-ink"
                      class:selected
                      onmouseenter={() => (activeIndex = idx)}
                      onclick={(event) => {
                        event.preventDefault()
                        choose(item.href)
                      }}
                    >
                      <span
                        class="w-[26px] h-[26px] rounded-[6px] border border-line-strong bg-bg grid place-items-center shrink-0"
                        aria-hidden="true"
                      >
                        <span class="folder-tab tone-{item.tone}"></span>
                      </span>
                      <span class="flex-1 min-w-0 flex flex-col gap-[1px]">
                        <span
                          class="text-[13px] font-bold whitespace-nowrap overflow-hidden text-ellipsis"
                        >
                          {item.title}
                        </span>
                        <span
                          class="text-xs text-muted whitespace-nowrap overflow-hidden text-ellipsis"
                        >
                          {item.subtitle}
                        </span>
                      </span>
                      <span class="shrink-0 flex items-center gap-[6px]">
                        <span class="text-xs text-muted whitespace-nowrap">{item.rightText}</span>
                        {#if selected}
                          <kbd
                            class="text-xs px-[6px] py-[1px] border border-card-border rounded-[4px] bg-card text-ink"
                            aria-hidden="true"
                          >
                            ↵
                          </kbd>
                        {/if}
                      </span>
                    </a>
                  </li>
                {/each}
              </ul>
            </section>
          {/each}
        {/if}
      </div>

      <footer
        class="shrink-0 px-[14px] py-[8px] border-t border-line bg-bg flex items-center justify-between text-xs text-muted"
      >
        <span class="foot-hints">
          <kbd>↑</kbd> <kbd>↓</kbd> move &nbsp; <kbd>↵</kbd> open &nbsp; <kbd>esc</kbd> close
        </span>
        <span class="foot-stats">{allLessons.length} lessons · {folders.length} folders</span>
      </footer>
    </div>
  </div>
{/if}

<style>
.backdrop {
  background: color-mix(in srgb, var(--color-ink) 32%, transparent);
  backdrop-filter: blur(4px);
}
.palette {
  box-shadow: 3px 4px 0 var(--color-shadow-ink);
}
.palette-item.selected {
  background: var(--color-primary-soft);
  border-color: var(--color-action-border);
}
.folder-tab {
  width: 14px;
  height: 11px;
  border-radius: 2px;
  border: 1.5px solid var(--color-card-border);
}
.folder-tab.tone-sign {
  background: var(--color-sign-fill);
}
.folder-tab.tone-exp {
  background: var(--color-exp-fill);
}
.folder-tab.tone-frac {
  background: var(--color-frac-fill);
}
.folder-tab.tone-hex {
  background: var(--color-primary-soft);
}
.foot-hints kbd {
  font: inherit;
  font-size: 12px;
  padding: 1px 5px;
  border: 1px solid var(--color-line-strong);
  border-radius: 4px;
  background: var(--color-card);
  color: var(--color-ink);
}
@media (max-width: 1023px) {
  .search-trigger {
    width: auto;
    min-width: 34px;
  }
  .placeholder,
  .kbd {
    display: none;
  }
}
@media (max-width: 480px) {
  .foot-stats {
    display: none;
  }
}
</style>
