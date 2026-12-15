<script lang="ts">
  import type { AvatarCharacter } from '@bible-strong/avatar-core'
  import { featureNodes, features, palettes } from '#lib/random.js'
  import Slider from './Slider.svelte'
  import SurfaceFields from './SurfaceFields.svelte'

  type Props = { character: AvatarCharacter; onedit: () => void }
  let { character = $bindable(), onedit }: Props = $props()

  let openPart = $state<number | null>(null)
  const typeLabels: Record<string, string> = {
    sphere: 'sphère',
    cube: 'cube',
    capsule: 'capsule',
    cylinder: 'cylindre',
    cone: 'cône',
    diamond: 'diamant',
    trapezoid: 'trapèze',
  }

  const addFeature = (name: string) => {
    const nodes = featureNodes(character, name)
    const room = 16 - character.body.nodes.length
    if (room <= 0) return
    character.body.nodes.push(...nodes.slice(0, room))
    onedit()
  }
  const addPart = () => {
    if (character.body.nodes.length >= 16) return
    character.body.nodes.push({
      surface: { type: 'sphere', width: 80, height: 80, depth: 40, roundness: 1 },
      position: [90, -90, -16],
      rotation: [0, 0, 0],
    })
    openPart = character.body.nodes.length - 1
    onedit()
  }
  const removePart = (index: number) => {
    character.body.nodes.splice(index, 1)
    openPart = null
    onedit()
  }
  const mirrorPart = (index: number) => {
    if (character.body.nodes.length >= 16) return
    const node = character.body.nodes[index]
    const neg = (v: number) => (v === 0 ? 0 : -v)
    character.body.nodes.splice(index + 1, 0, {
      ...structuredClone($state.snapshot(node)),
      position: [neg(node.position[0]), node.position[1], node.position[2]],
      rotation: [node.rotation[0], neg(node.rotation[1]), neg(node.rotation[2])],
    })
    onedit()
  }
  const setPalette = (index: number) => {
    const palette = palettes[index]
    character.colors.body = palette.body
    character.colors.eyes = palette.eyes
    onedit()
  }

  const toggleNose = (on: boolean) => {
    character.face.nose = character.face.nose
      ? { ...character.face.nose, enabled: on }
      : { enabled: on, shape: 'inverted-triangle', roundness: 50, width: 14, height: 11, x: 0, y: 22, angle: 0 }
    onedit()
  }
  const toggleMouth = (on: boolean) => {
    character.face.mouth = character.face.mouth
      ? { ...character.face.mouth, enabled: on }
      : { enabled: on, shape: 'curve', curve: 45, width: 20, height: 6, x: 0, y: 35, angle: 0 }
    onedit()
  }
  const toggleOutline = (on: boolean) => {
    character.style = {
      outline: character.style?.outline
        ? { ...character.style.outline, enabled: on }
        : { enabled: on, color: '#1d2230', width: 4, opacity: 1 },
    }
    onedit()
  }
  // The engine keeps one eye size: width and height move together.
  const setEyeSize = (value: number) => {
    character.face.eyes.width = value
    character.face.eyes.height = value
    onedit()
  }
  const lower = (value: string) => value.toLowerCase() as `#${string}`
</script>

<div class="inspector">
  <section>
    <h3>Identité</h3>
    <label class="row">
      <span>Nom</span>
      <input class="text" type="text" maxlength="40" bind:value={character.name} oninput={onedit} />
    </label>
  </section>

  <section>
    <h3>Couleurs</h3>
    <div class="palettes" role="group" aria-label="Palettes">
      {#each palettes as palette, index (palette.name)}
        <button
          class="swatch"
          title={palette.name}
          aria-label={`Palette ${palette.name}`}
          aria-pressed={character.colors.body === palette.body}
          style:--body={palette.body}
          style:--eyes={palette.eyes}
          onclick={() => setPalette(index)}
        ></button>
      {/each}
    </div>
    <div class="colors">
      <label><input type="color" value={character.colors.body} oninput={e => ((character.colors.body = lower(e.currentTarget.value)), onedit())} /> Corps</label>
      <label><input type="color" value={character.colors.eyes} oninput={e => ((character.colors.eyes = lower(e.currentTarget.value)), onedit())} /> Yeux et traits</label>
    </div>
  </section>

  <details>
    <summary>Corps</summary>
    <div class="section-fields">
      <SurfaceFields bind:surface={character.body.primary} primary {onedit} />
    </div>
  </details>

  <details>
    <summary>Parties <small>{character.body.nodes.length}/16</small></summary>
    <div class="section-fields">
      <div class="chips">
        {#each features as feature (feature.name)}
          <button class="chip" onclick={() => addFeature(feature.name)}>+ {feature.label}</button>
        {/each}
        <button class="chip" onclick={addPart}>+ Forme libre</button>
      </div>
      <ul class="parts">
        {#each character.body.nodes as node, index (index)}
          <li>
            <div class="part-head">
              <button class="part-toggle" aria-expanded={openPart === index} onclick={() => (openPart = openPart === index ? null : index)}>
                <span class="dot" style:background={node.color ?? character.colors.body}></span>
                Partie {index + 1} · {typeLabels[node.surface.type] ?? node.surface.type}
              </button>
              <button class="icon" title="Dupliquer en miroir" aria-label="Dupliquer en miroir" onclick={() => mirrorPart(index)}>⇋</button>
              <button class="icon" title="Supprimer" aria-label="Supprimer la partie" onclick={() => removePart(index)}>✕</button>
            </div>
            {#if openPart === index}
              <div class="part-body">
                <SurfaceFields bind:surface={node.surface} {onedit} />
                <Slider label="Position x" bind:value={node.position[0]} min={-200} max={200} onchange={onedit} />
                <Slider label="Position y" bind:value={node.position[1]} min={-200} max={200} onchange={onedit} />
                <Slider label="Profondeur z" bind:value={node.position[2]} min={-150} max={150} onchange={onedit} />
                <Slider label="Inclinaison" bind:value={node.rotation[2]} min={-180} max={180} onchange={onedit} />
                <Slider label="Tour (y)" bind:value={node.rotation[1]} min={-180} max={180} onchange={onedit} />
                <Slider label="Bascule (x)" bind:value={node.rotation[0]} min={-180} max={180} onchange={onedit} />
                <div class="row">
                  <span>Couleur propre</span>
                  <input type="checkbox" checked={Boolean(node.color)} onchange={e => {
                    if (e.currentTarget.checked) node.color = '#ffffff'
                    else delete node.color
                    onedit()
                  }} />
                  {#if node.color}
                    <input type="color" value={node.color} oninput={e => ((node.color = lower(e.currentTarget.value)), onedit())} />
                  {/if}
                </div>
                <label class="row">
                  <span>Suit la tête</span>
                  <input type="checkbox" checked={node.followsHead !== false} onchange={e => {
                    if (e.currentTarget.checked) delete node.followsHead
                    else node.followsHead = false
                    onedit()
                  }} />
                </label>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    </div>
  </details>

  <details>
    <summary>Visage</summary>
    <div class="section-fields">
      <Slider label="Taille des yeux" value={character.face.eyes.width} min={0.6} max={1.6} step={0.01} onchange={setEyeSize} />
      <Slider label="Écart" bind:value={character.face.eyes.gap} min={0.6} max={1.6} step={0.01} onchange={onedit} />
      <Slider label="Hauteur" bind:value={character.face.eyes.shiftY} min={-0.6} max={0.6} step={0.01} onchange={onedit} />
      <Slider label="Perspective" bind:value={character.face.perspective} min={0} max={1.5} step={0.01} onchange={onedit} />

      <label class="row">
        <span>Nez</span>
        <input type="checkbox" checked={character.face.nose?.enabled ?? false} onchange={e => toggleNose(e.currentTarget.checked)} />
      </label>
      {#if character.face.nose?.enabled}
        <div class="sub">
          <label class="row">
            <span>Forme</span>
            <select bind:value={character.face.nose.shape} onchange={onedit}>
              <option value="inverted-triangle">Triangle</option>
              <option value="ellipse">Ellipse</option>
              <option value="rounded">Pilule</option>
            </select>
          </label>
          <Slider label="Largeur" bind:value={character.face.nose.width} min={2} max={60} step={0.1} onchange={onedit} />
          <Slider label="Hauteur" bind:value={character.face.nose.height} min={2} max={60} step={0.1} onchange={onedit} />
          <Slider label="Position" bind:value={character.face.nose.y} min={-60} max={90} step={0.1} onchange={onedit} />
        </div>
      {/if}

      <label class="row">
        <span>Bouche</span>
        <input type="checkbox" checked={character.face.mouth?.enabled ?? false} onchange={e => toggleMouth(e.currentTarget.checked)} />
      </label>
      {#if character.face.mouth?.enabled}
        <div class="sub">
          <label class="row">
            <span>Forme</span>
            <select bind:value={character.face.mouth.shape} onchange={onedit}>
              <option value="curve">Sourire</option>
              <option value="ellipse">« o »</option>
              <option value="rounded">Pilule</option>
              <option value="rounded-triangle">« D »</option>
            </select>
          </label>
          {#if character.face.mouth.shape === 'curve'}
            <Slider label="Courbe" bind:value={character.face.mouth.curve} min={-100} max={100} step={0.1} onchange={onedit} />
          {/if}
          <Slider label="Largeur" bind:value={character.face.mouth.width} min={2} max={80} step={0.1} onchange={onedit} />
          <Slider label="Hauteur" bind:value={character.face.mouth.height} min={1} max={60} step={0.1} onchange={onedit} />
          <Slider label="Position" bind:value={character.face.mouth.y} min={-40} max={100} step={0.1} onchange={onedit} />
        </div>
      {/if}
    </div>
  </details>

  <details>
    <summary>Contour</summary>
    <div class="section-fields">
      <label class="row">
        <span>Activé</span>
        <input type="checkbox" checked={character.style?.outline?.enabled ?? false} onchange={e => toggleOutline(e.currentTarget.checked)} />
      </label>
      {#if character.style?.outline?.enabled}
        <div class="sub">
          <label class="row">
            <span>Couleur</span>
            <input type="color" value={character.style.outline.color} oninput={e => {
              if (character.style?.outline) character.style.outline.color = lower(e.currentTarget.value)
              onedit()
            }} />
          </label>
          <Slider label="Épaisseur" bind:value={character.style.outline.width} min={0.5} max={12} step={0.1} onchange={onedit} />
          <Slider label="Opacité" bind:value={character.style.outline.opacity} min={0} max={1} step={0.01} onchange={onedit} />
        </div>
      {/if}
    </div>
  </details>
</div>

<style>
  .inspector {
    display: grid;
    gap: 0.25rem;
  }
  section {
    display: grid;
    gap: 0.5rem;
    padding: 1rem 0;
    border-bottom: 1px solid var(--line);
  }
  .section-fields { display: grid; gap: .5rem; padding-top: .55rem; }
  details { border-bottom: 1px solid var(--line); }
  summary { cursor: pointer; min-height: 2.65rem; padding: .7rem 0; font-size: .88rem; font-weight: 650; }
  details:last-child {
    border-bottom: none;
  }
  h3 {
    margin: 0 0 0.2rem;
    font-size: 0.78rem;
    font-weight: 650;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  summary small {
    color: var(--muted);
    font-weight: 500;
    letter-spacing: 0;
  }
  .row {
    display: grid;
    grid-template-columns: 6.5rem auto 1fr;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.82rem;
  }
  .row > span {
    color: var(--muted);
  }
  .text {
    grid-column: span 2;
    min-width: 0;
    font: inherit;
    padding: 0.35rem 0.5rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--field);
  }
  .sub {
    display: grid;
    gap: 0.45rem;
    padding-left: 0.75rem;
    border-left: 2px solid var(--line);
  }
  .palettes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .swatch {
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    border: 2px solid transparent;
    background: radial-gradient(circle at 38% 42%, var(--eyes) 0 9%, transparent 10%),
      radial-gradient(circle at 62% 42%, var(--eyes) 0 9%, transparent 10%), var(--body);
    box-shadow: 0 0 0 1px var(--line);
    cursor: pointer;
    padding: 0;
  }
  .swatch[aria-pressed='true'] {
    border-color: var(--surface);
    box-shadow: 0 0 0 2px var(--ink);
  }
  .colors {
    display: flex;
    gap: 1rem;
    font-size: 0.82rem;
  }
  .colors label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  input[type='color'] {
    width: 1.9rem;
    height: 1.6rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 0;
    background: none;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .chip {
    font: inherit;
    font-size: 0.78rem;
    padding: 0.3rem 0.6rem;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--field);
    cursor: pointer;
  }
  .chip:hover {
    border-color: var(--ink);
  }
  .parts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.3rem;
  }
  .part-head {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  .part-toggle {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font: inherit;
    font-size: 0.82rem;
    text-align: left;
    padding: 0.4rem 0.5rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--field);
    cursor: pointer;
  }
  .dot {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    box-shadow: 0 0 0 1px var(--line);
  }
  .icon {
    width: 2rem;
    height: 2rem;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--field);
    cursor: pointer;
  }
  .part-body {
    display: grid;
    gap: 0.45rem;
    padding: 0.6rem 0 0.6rem 0.75rem;
    border-left: 2px solid var(--line);
    margin: 0.3rem 0 0.4rem;
  }
  select {
    font: inherit;
    padding: 0.25rem 0.4rem;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--field);
  }
</style>
