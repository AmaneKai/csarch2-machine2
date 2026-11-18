<script lang="ts">
import type { ControlValues, PlaygroundSection } from './section-types'
import { sections } from './sections'

function toJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, item) => (typeof item === 'bigint' ? item.toString() : item),
    2,
  )
}

function runSection(section: PlaygroundSection, values: ControlValues): string {
  try {
    return toJson(section.run(values))
  } catch (error) {
    return `ERROR: ${error instanceof Error ? error.message : String(error)}`
  }
}

function initialValues(section: PlaygroundSection): ControlValues {
  return Object.fromEntries(section.controls.map((control) => [control.name, control.initial]))
}

let controlValues = $state(sections.map(initialValues))
let outputs = $state(sections.map(() => ''))

function loadPreset(index: number, presetId: string) {
  const preset = sections[index].presets?.find((candidate) => candidate.id === presetId)
  if (!preset) return
  controlValues[index] = { ...preset.values }
  outputs[index] = ''
}
</script>

<h1>Machine 2 playground</h1>
<p>
  QA tool for checking the engine directly. <a href="#/learn">Open the learning app</a> ·
  <a href="#/cases">Test cases</a>
</p>
<p>Try: 12.375, 0.1, 1e-45, 3.5e38, NaN, -0 (decimal inputs) and 3FC00000 (hex inputs).</p>

{#each sections as section, index (section.title)}
  <section>
    <h2>{section.title}</h2>
    {#if section.presets}
      <label for="{section.title}-preset">Load a test case</label>
      <select
        id="{section.title}-preset"
        onchange={(event) => loadPreset(index, event.currentTarget.value)}
      >
        <option value="">(choose a test case)</option>
        {#each section.presets as preset (preset.id)}
          <option value={preset.id}>{preset.label}</option>
        {/each}
      </select>
    {/if}
    {#each section.controls as control (control.name)}
      <label for="{section.title}-{control.name}">{control.label}</label>
      {#if control.options}
        <select id="{section.title}-{control.name}" bind:value={controlValues[index][control.name]}>
          {#each control.options as option (option)}
            <option value={option}>{option}</option>
          {/each}
        </select>
      {:else}
        <input
          id="{section.title}-{control.name}"
          type="text"
          bind:value={controlValues[index][control.name]}
        >
      {/if}
    {/each}
    <button
      type="button"
      onclick={() => (outputs[index] = runSection(section, controlValues[index]))}
    >
      Run
    </button>
    <pre>{outputs[index]}</pre>
  </section>
{/each}
