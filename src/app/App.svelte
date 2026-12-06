<script lang="ts">
import { type Component, tick } from 'svelte'
import { CasesView, LessonView } from './lesson-view'
import {
  loadProgress,
  markLessonDone,
  type ProgressMap,
  parseShellRoute,
  recordRecent,
} from './model'
import NotFoundPage from './pages/NotFoundPage.svelte'
import { AppShell } from './shell'

const readShellRoute = () => parseShellRoute(window.location.hash)

const routeIdentityOf = (route: ReturnType<typeof parseShellRoute>): string => {
  if (route.kind === 'lesson') return `lesson:${route.meta.id}`
  return route.kind
}

let shellRoute = $state(readShellRoute())
let playground = $state<Component | null>(null)

$effect(() => {
  if (shellRoute.kind !== 'playground' || playground) return
  void import('./playground/Playground.svelte').then((module) => {
    playground = module.default
  })
})
let progress = $state<ProgressMap>(loadProgress())
let lastIdentity = routeIdentityOf(readShellRoute())

$effect(() => {
  if (shellRoute.kind === 'redirect') {
    window.location.replace(shellRoute.to)
  }
})

const focusTitle = async (): Promise<void> => {
  await tick()
  const title = document.querySelector<HTMLElement>('h1')
  title?.focus({ preventScroll: true })
}

$effect(() => {
  if (shellRoute.kind === 'lesson') {
    recordRecent({
      lessonId: shellRoute.meta.id,
      step: shellRoute.step,
      href: window.location.hash,
    })
  }
})

$effect(() => {
  const identity = routeIdentityOf(shellRoute)
  if (shellRoute.kind === 'redirect' || identity === lastIdentity) return
  lastIdentity = identity
  void focusTitle()
})

const handleComplete = (lessonId: string): void => {
  progress = markLessonDone(progress, lessonId)
}
</script>

<svelte:window onhashchange={() => (shellRoute = readShellRoute())} />

{#if shellRoute.kind === 'playground'}
  {#if playground}
    {@const Playground = playground}
    <Playground />
  {:else}
    <p role="status" class="p-[14px] font-sans text-[13px] text-muted">Loading…</p>
  {/if}
{:else if shellRoute.kind === 'cases'}
  <AppShell activeTab="cases" activeLessonId={null} {progress}>
    <CasesView />
  </AppShell>
{:else if shellRoute.kind === 'lesson'}
  <AppShell activeTab="learn" activeLessonId={shellRoute.meta.id} {progress}>
    <LessonView
      meta={shellRoute.meta}
      step={shellRoute.step}
      params={shellRoute.params}
      oncomplete={handleComplete}
    />
  </AppShell>
{:else if shellRoute.kind === 'notfound'}
  <AppShell activeTab="learn" activeLessonId={null} {progress}>
    <NotFoundPage hash={shellRoute.hash} />
  </AppShell>
{:else}
  <p role="status" class="p-[14px] font-sans text-[13px] text-muted">Loading…</p>
{/if}
