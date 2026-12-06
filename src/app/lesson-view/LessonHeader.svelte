<script lang="ts">
// Lesson title, folder and position within the folder.
import { folderOf, lessonPositionInFolder, type LessonMeta } from '../model'

type Props = {
  meta: LessonMeta
  stepCount: number
}
const { meta, stepCount }: Props = $props()

const folder = $derived(folderOf(meta.folder))
const position = $derived(lessonPositionInFolder(meta))
const minutes = $derived(Math.max(3, Math.round(stepCount * 1.5)))
</script>

<header class="shrink-0 flex flex-col gap-[2px] mb-1">
  <p class="breadcrumb m-0 text-xs text-muted flex items-center gap-[6px]">
    <span class="font-bold">{folder.number}. {folder.title}</span>
    <span aria-hidden="true">/</span>
    <span>Lesson {position.index} of {position.total}</span>
  </p>

  <div class="flex items-center justify-between gap-3 flex-wrap">
    <h1 class="m-0 font-extrabold leading-[1.15] text-ink outline-none" tabindex="-1">
      {meta.title}
    </h1>
    <ul class="m-0 p-0 list-none flex items-center gap-[6px] flex-wrap" aria-label="Lesson summary">
      <li class="pill">~{minutes} min</li>
      <li class="pill level-{meta.level.toLowerCase()}">{meta.level}</li>
      <li class="pill">{stepCount} steps</li>
    </ul>
  </div>

  <p class="description m-0 text-xs text-muted whitespace-nowrap overflow-hidden text-ellipsis">
    {meta.description}
  </p>
</header>

<style>
h1 {
  font-size: clamp(21px, 2.1vw, 27px);
}
.pill {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--color-line-strong);
  background: var(--color-card);
  color: var(--color-ink-2);
  white-space: nowrap;
}
.pill.level-beginner {
  background: var(--color-frac-fill);
  border-color: var(--color-frac-strong);
  color: var(--color-ink);
}
.pill.level-intermediate {
  background: var(--color-exp-fill);
  border-color: var(--color-exp-strong);
  color: var(--color-ink);
}
@media (max-height: 760px) {
  .description {
    display: none;
  }
}
@media (max-height: 640px) {
  .breadcrumb {
    display: none;
  }
}
</style>
