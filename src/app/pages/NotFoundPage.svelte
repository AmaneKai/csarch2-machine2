<script lang="ts">
// Shown when the URL hash matches no page; suggests where to go.
import { Button } from '../../shared/ui'
import { allLessons, shellLessonHref } from '../model'

type Props = { hash: string }
const { hash }: Props = $props()
</script>

<section class="p-4 bg-card border border-line rounded-card shadow-card flex flex-col gap-3">
  <h1 class="m-0 text-base font-extrabold outline-none" tabindex="-1">Page not found</h1>
  <p class="m-0 text-[13px] text-ink-2 wrap-anywhere">
    There is no page at <code class="font-mono text-ink">{hash}</code>. Try one of these:
  </p>
  <ul class="flex flex-wrap gap-2 m-0 p-0 list-none">
    {#each allLessons as lesson (lesson.id)}
      <li>
        <Button href={shellLessonHref(lesson.folder, lesson.lesson, 1, lesson.defaults)}>
          {lesson.shortTitle}
        </Button>
      </li>
    {/each}
    <li><Button href="#/cases">Test cases</Button></li>
  </ul>
</section>
