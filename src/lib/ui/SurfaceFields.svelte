<script lang="ts">
  import type { SurfaceDefinition } from '@bible-strong/avatar-core'
  import Slider from './Slider.svelte'

  type Surface = SurfaceDefinition
  type Props = { surface: Surface; primary?: boolean; onedit: () => void }
  let { surface = $bindable(), primary = false, onedit }: Props = $props()

  const types = $derived([
    ['sphere', 'Sphère'],
    ['cube', 'Cube'],
    ['capsule', 'Capsule'],
    ['cylinder', 'Cylindre'],
    ['cone', 'Cône'],
    ['diamond', 'Diamant'],
    ['trapezoid', 'Trapèze'],
    ...(primary ? ([['mickey', 'Souris'], ['cursor', 'Curseur']] as const) : []),
  ] as const)

  const min = $derived(primary ? 100 : 10)
  const max = 300

  // A type's own settings appear with it; switching type sets them to the preset's values.
  const defaults: Partial<Record<Surface['type'], Partial<Surface>>> = {
    cone: { morphRoundness: 0, tipRoundness: 0, baseRoundness: 0 },
    cylinder: { morphRoundness: 0 },
    trapezoid: { topScale: 0.82, bottomScale: 1.08 },
  }
  const setType = (type: Surface['type']) => {
    const { morphRoundness, tipRoundness, baseRoundness, topScale, bottomScale, ...base } = surface
    void [morphRoundness, tipRoundness, baseRoundness, topScale, bottomScale]
    surface = { ...base, type, roundness: type === 'sphere' ? 1 : Math.min(base.roundness, 2), ...defaults[type] }
    onedit()
  }
</script>

<div class="fields">
  <label class="select">
    <span>Forme</span>
    <select value={surface.type} onchange={e => setType(e.currentTarget.value as Surface['type'])}>
      {#each types as [value, label] (value)}
        <option {value}>{label}</option>
      {/each}
    </select>
  </label>
  <Slider label="Largeur" bind:value={surface.width} {min} {max} onchange={onedit} />
  <Slider label="Hauteur" bind:value={surface.height} {min} {max} onchange={onedit} />
  <Slider label="Profondeur" bind:value={surface.depth} {min} {max} onchange={onedit} />
  {#if ['cube', 'diamond', 'cylinder', 'cursor'].includes(surface.type)}
    <Slider label="Arrondi" bind:value={surface.roundness} min={0} max={2} step={0.01} onchange={onedit} />
  {:else if surface.type === 'trapezoid'}
    <Slider label="Arrondi" bind:value={surface.roundness} min={0} max={5} step={0.01} onchange={onedit} />
  {/if}
  {#if surface.type === 'cone' || surface.type === 'cylinder'}
    <Slider label="Vers l'œuf" value={surface.morphRoundness ?? 0} min={0} max={2} step={0.01} onchange={v => ((surface.morphRoundness = v), onedit())} />
  {/if}
  {#if surface.type === 'cone'}
    <Slider label="Pointe" value={surface.tipRoundness ?? 0} min={0} max={2} step={0.01} onchange={v => ((surface.tipRoundness = v), onedit())} />
    <Slider label="Base" value={surface.baseRoundness ?? 0} min={0} max={2} step={0.01} onchange={v => ((surface.baseRoundness = v), onedit())} />
  {/if}
  {#if surface.type === 'trapezoid'}
    <Slider label="Haut" value={surface.topScale ?? 0.82} min={0.05} max={1.5} step={0.01} onchange={v => ((surface.topScale = v), onedit())} />
    <Slider label="Bas" value={surface.bottomScale ?? 1.08} min={0.05} max={1.5} step={0.01} onchange={v => ((surface.bottomScale = v), onedit())} />
  {/if}
</div>

<style>
  .fields {
    display: grid;
    gap: 0.45rem;
  }
  .select {
    display: grid;
    grid-template-columns: 6.5rem 1fr;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.82rem;
  }
  .select span {
    color: var(--muted);
  }
</style>
