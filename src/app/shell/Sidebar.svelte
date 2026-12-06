<script lang="ts">
// Lesson list grouped by folder, with progress counts.
import Check from '@lucide/svelte/icons/check'
import ChevronRight from '@lucide/svelte/icons/chevron-right'
import { cubicOut } from 'svelte/easing'
import { slide } from 'svelte/transition'
import { prefersReducedMotion } from '../../shared/lib/motion'
import {
  allLessons,
  type FolderId,
  folderDoneCount,
  folders,
  isLessonDone,
  type ProgressMap,
  shellLessonHref,
  totalDoneCount,
} from '../model'

type Props = {
  activeLessonId: string | null
  progress: ProgressMap
  onnavigate?: () => void
}
const { activeLessonId, progress, onnavigate }: Props = $props()

let collapsed = $state<Record<FolderId, boolean>>({
  convert: false,
  rounding: false,
  arithmetic: false,
  reference: false,
})

const toggleFolder = (id: FolderId): void => {
  collapsed = { ...collapsed, [id]: !collapsed[id] }
}

const totalLessons = allLessons.length
const totalDone = $derived(totalDoneCount(progress))
const progressPercent = $derived(
  totalLessons > 0 ? Math.round((totalDone / totalLessons) * 100) : 0,
)
</script>

<aside
  class="flex flex-col h-full bg-card border-r border-line min-w-0"
  aria-label="Course lessons"
>
  <div class="flex items-center justify-between px-[14px] pt-[12px] pb-[8px] shrink-0">
    <span class="text-[13px] font-extrabold text-ink">Course</span>
    <span class="text-xs text-muted">{totalLessons} lessons</span>
  </div>

  <nav
    class="flex-1 overflow-y-auto px-[10px] pt-[4px] pb-[12px] flex flex-col gap-[6px]"
    aria-label="Lesson folders"
  >
    {#each folders as folder (folder.id)}
      {@const isCollapsed = collapsed[folder.id]}
      {@const doneCount = folderDoneCount(progress, folder)}
      <section>
        <button
          type="button"
          class="w-full flex items-center gap-[7px] p-[6px] border-0 rounded-control bg-transparent text-ink text-[12px] font-bold cursor-pointer text-left hover:bg-bg"
          aria-expanded={!isCollapsed}
          onclick={() => toggleFolder(folder.id)}
        >
          <span class="chev shrink-0 text-muted" class:open={!isCollapsed} aria-hidden="true">
            <ChevronRight size={13} />
          </span>
          <span class="folder-icon tone-{folder.tone}" aria-hidden="true"></span>
          <span class="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
            {folder.number}. {folder.title}
          </span>
          <span class="text-xs font-normal text-muted">{doneCount}/{folder.lessons.length}</span>
        </button>

        {#if !isCollapsed}
          <ul
            class="mt-[2px] mb-[4px] ml-[14px] pl-[8px] border-l border-line list-none flex flex-col gap-[3px]"
            transition:slide={{ duration: prefersReducedMotion() ? 0 : 180, easing: cubicOut }}
          >
            {#each folder.lessons as entry (entry.id)}
              {@const active = entry.id === activeLessonId}
              {@const done = isLessonDone(progress, entry.id)}
              <li>
                <a
                  class="lesson-link flex items-center gap-[8px] px-[8px] py-[6px] rounded-control border border-transparent no-underline text-[12px] text-ink-2"
                  class:active
                  class:done
                  aria-current={active ? 'page' : undefined}
                  href={shellLessonHref(entry.folder, entry.lesson, 1, entry.defaults)}
                  onclick={() => onnavigate?.()}
                >
                  <span
                    class="w-[14px] h-[14px] grid place-items-center shrink-0 text-ok-ink"
                    aria-hidden="true"
                  >
                    {#if done}
                      <Check size={12} strokeWidth={2.5} />
                    {:else}
                      <span class="doc-dot"></span>
                    {/if}
                  </span>
                  <span class="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
                    {entry.shortTitle}
                  </span>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/each}
  </nav>

  <footer
    class="shrink-0 px-[14px] pt-[10px] pb-[12px] border-t border-line flex flex-col gap-[6px]"
  >
    <div class="flex justify-between items-center text-xs">
      <span class="font-bold tracking-[0.06em] text-muted">PROGRESS</span>
      <span class="font-bold text-ink">{totalDone} / {totalLessons}</span>
    </div>
    <div class="h-[6px] rounded-full bg-bg border border-line overflow-hidden" aria-hidden="true">
      <div class="fill h-full bg-primary" style:width="{progressPercent}%"></div>
    </div>
  </footer>
</aside>

<style>
.chev {
  display: inline-flex;
  transition: transform 150ms ease;
}
.chev.open {
  transform: rotate(90deg);
}
.folder-icon {
  width: 12px;
  height: 10px;
  border-radius: 2px;
  border: 1.5px solid var(--color-card-border);
  flex: none;
}
.tone-sign {
  background: var(--color-sign-fill);
}
.tone-exp {
  background: var(--color-exp-fill);
}
.tone-frac {
  background: var(--color-frac-fill);
}
.tone-hex {
  background: var(--color-primary-soft);
}
.lesson-link {
  transition:
    background-color 150ms ease,
    color 150ms ease,
    transform 150ms ease,
    box-shadow 150ms ease;
}
.lesson-link:hover {
  background: var(--color-bg);
  color: var(--color-ink);
  transform: translateX(2px);
}
.lesson-link.active {
  background: var(--color-primary-soft);
  color: var(--color-ink);
  font-weight: 700;
  border: 1.5px solid var(--color-action-border);
  box-shadow: 1.5px 2px 0 var(--color-shadow-ink);
  transform: none;
}
.doc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 1.5px solid var(--color-muted);
}
.lesson-link.active .doc-dot {
  border-color: var(--color-action-border);
  background: var(--color-primary);
}
.fill {
  transition: width 250ms ease;
}
</style>
