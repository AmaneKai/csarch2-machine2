<script lang="ts">
// One line of working text, styled as normal, highlighted or result.
type Props = {
  text: string
  tone: 'normal' | 'hot' | 'result'
  muted?: boolean
  isNew: boolean
}
const { text, tone, muted = false, isNew }: Props = $props()
</script>

<div class="row {tone}" class:new={isNew} class:muted>{text}</div>

<style>
.row {
  font-family: var(--font-mono);
  font-size: 13px;
  padding: 6px 10px;
  background: var(--color-bg);
  border: 1px solid var(--color-line);
  border-radius: var(--radius-row);
  color: var(--color-ink);
  overflow-wrap: anywhere;
}
.hot {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
}
.result {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
  font-size: 18px;
  letter-spacing: 0.04em;
}
.muted {
  color: var(--color-muted);
  background: transparent;
  border-style: dashed;
}
</style>
