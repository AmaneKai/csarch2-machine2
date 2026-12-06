<script lang="ts">
// Page frame: top bar, sidebar (or drawer on small screens) and the main content area.
import type { Snippet } from 'svelte'
import type { ProgressMap } from '../model'
import Drawer from './Drawer.svelte'
import Sidebar from './Sidebar.svelte'
import TopBar from './TopBar.svelte'

type Props = {
  activeTab: 'learn' | 'cases'
  activeLessonId: string | null
  progress: ProgressMap
  children: Snippet
}
const { activeTab, activeLessonId, progress, children }: Props = $props()

let drawerOpen = $state(false)
</script>

<div class="app-shell h-dvh flex flex-col bg-bg text-ink font-sans overflow-hidden">
  <TopBar {activeTab} menuOpen={drawerOpen} onmenu={() => (drawerOpen = !drawerOpen)} />

  <div class="workspace flex-1 min-h-0 grid">
    <div class="desktop-sidebar min-h-0">
      <Sidebar {activeLessonId} {progress} />
    </div>

    <main class="main min-w-0 min-h-0 flex flex-col px-4 py-3 overflow-hidden">
      {@render children()}
    </main>
  </div>

  <Drawer open={drawerOpen} {activeLessonId} {progress} onclose={() => (drawerOpen = false)} />
</div>

<style>
.app-shell {
  font-variant-numeric: tabular-nums;
}
.workspace {
  grid-template-columns: 224px minmax(0, 1fr);
}
@media (max-width: 1023px) {
  .app-shell {
    height: auto;
    min-height: 100dvh;
    overflow: visible;
  }
  .workspace {
    grid-template-columns: minmax(0, 1fr);
  }
  .desktop-sidebar {
    display: none;
  }
  .main {
    overflow: visible;
    padding: 10px 12px 76px;
  }
}
</style>
