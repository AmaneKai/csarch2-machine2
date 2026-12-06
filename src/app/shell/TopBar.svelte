<script lang="ts">
// Top navigation: tabs, search and the light/dark toggle.
import BookOpen from '@lucide/svelte/icons/book-open'
import ListChecks from '@lucide/svelte/icons/list-checks'
import Menu from '@lucide/svelte/icons/menu'
import Moon from '@lucide/svelte/icons/moon'
import Sun from '@lucide/svelte/icons/sun'
import { onMount } from 'svelte'
import { isDarkNow, saveTheme } from '../../shared/design'
import { defaultLesson, shellLessonHref } from '../model'
import SearchBox from './SearchBox.svelte'

type Props = {
  activeTab: 'learn' | 'cases'
  onmenu?: () => void
  menuOpen?: boolean
}
const { activeTab, onmenu, menuOpen = false }: Props = $props()

let dark = $state(false)

onMount(() => {
  dark = isDarkNow()
})

const toggleTheme = (): void => {
  dark = !dark
  saveTheme(dark ? 'dark' : 'light')
}

const learnHref = shellLessonHref(
  defaultLesson.folder,
  defaultLesson.lesson,
  1,
  defaultLesson.defaults,
)
</script>

<header
  class="topbar h-[54px] shrink-0 px-4 bg-card border-b border-line flex items-center justify-between gap-3"
>
  <div class="left flex items-center gap-3 min-w-0">
    {#if onmenu}
      <button
        type="button"
        class="icon-btn menu-btn"
        aria-label="Toggle lesson menu"
        aria-expanded={menuOpen}
        onclick={onmenu}
      >
        <Menu size={18} aria-hidden="true" />
      </button>
    {/if}

    <a
      class="brand flex items-center gap-2 no-underline text-ink font-extrabold text-[15px] whitespace-nowrap"
      href={learnHref}
    >
      <span
        class="inline-flex gap-[2px] p-[3px] border-[1.5px] border-card-border rounded-[5px] bg-bg"
        aria-hidden="true"
      >
        <span class="cell sign"></span>
        <span class="cell exp"></span>
        <span class="cell frac"></span>
      </span>
      <span>Machine 2</span>
      <span class="brand-sub text-xs font-normal text-muted">binary32</span>
    </a>

    <nav class="tabs flex items-center gap-[6px] ml-2" aria-label="Main sections">
      <a class="tab" class:active={activeTab === 'learn'} href={learnHref} aria-label="Learn">
        <BookOpen size={15} aria-hidden="true" />
        <span class="tab-label">Learn</span>
      </a>
      <a class="tab" class:active={activeTab === 'cases'} href="#/cases" aria-label="Test cases">
        <ListChecks size={15} aria-hidden="true" />
        <span class="tab-label">Test cases</span>
      </a>
    </nav>
  </div>

  <div class="right flex items-center gap-2.5 min-w-0">
    <SearchBox />
    <button
      type="button"
      class="icon-btn"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onclick={toggleTheme}
    >
      {#if dark}
        <Sun size={16} aria-hidden="true" />
      {:else}
        <Moon size={16} aria-hidden="true" />
      {/if}
    </button>
  </div>
</header>

<style>
.cell {
  width: 6px;
  height: 12px;
  border-radius: 2px;
  border: 1px solid var(--color-card-border);
}
.cell.sign {
  background: var(--color-sign-fill);
}
.cell.exp {
  background: var(--color-exp-fill);
}
.cell.frac {
  background: var(--color-frac-fill);
}
.tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border-radius: var(--radius-control);
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 700;
  color: var(--color-muted);
  text-decoration: none;
  white-space: nowrap;
  transition:
    transform 120ms ease,
    background-color 150ms ease,
    color 150ms ease,
    box-shadow 120ms ease;
}
.tab:hover {
  color: var(--color-ink);
  background: var(--color-bg);
}
.tab.active {
  background: var(--color-primary-soft);
  color: var(--color-ink);
  border: 1.5px solid var(--color-action-border);
  box-shadow: 1.5px 2.5px 0 var(--color-shadow-ink);
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-control);
  background: var(--color-bg);
  color: var(--color-ink);
  cursor: pointer;
  transition:
    transform 120ms ease,
    border-color 150ms ease;
}
.icon-btn:hover {
  border-color: var(--color-action-border);
  transform: translateY(-1px);
}
.icon-btn:active {
  transform: translateY(1px);
}
.menu-btn {
  display: none;
}
@media (max-width: 1023px) {
  .menu-btn {
    display: grid;
  }
  .brand-sub {
    display: none;
  }
}
@media (max-width: 560px) {
  .topbar {
    padding: 0 10px;
    gap: 6px;
  }
  .left,
  .right {
    gap: 6px;
  }
  .brand {
    font-size: 14px;
    gap: 6px;
  }
  .tabs {
    margin-left: 2px;
    gap: 4px;
  }
  .tab {
    padding: 0 9px;
    height: 34px;
  }
  .tab-label {
    display: none;
  }
}
</style>
