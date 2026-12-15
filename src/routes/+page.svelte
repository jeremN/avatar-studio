<script lang="ts">
  import { renderCharacterFrame } from '@bible-strong/avatar-core'
  import { onMount } from 'svelte'
  import {
    faceNames,
    gestureNames,
    readCharacter,
    stateGroups,
    type AvatarCharacter,
    type GestureName,
  } from '@bible-strong/avatar-core'
  import Avatar from '#lib/avatar/Avatar.svelte'
  import { decodeCharacter, encodeCharacter, linkOf, parseLink } from '#lib/codec.js'
  import { copyPng, copySvg, download, downloadCharacter, fileNameOf } from '#lib/exporting.js'
  import { generateCharacter, generateTeam, randomSeed } from '#lib/random.js'
  import { team } from '#lib/team.svelte.js'
  import { render } from '#lib/render.svelte.js'
  import { sceneMarkup, uniqueId } from '#lib/avatar/markup.js'
  import { gridToSvg, pixelate, pixelResolutions } from '#lib/avatar/pixel.js'
  import { characterPresets, presetFrame, type CharacterPreset } from '#lib/presets.js'
  import Inspector from '#lib/ui/Inspector.svelte'
  import TeamView from '#lib/ui/TeamView.svelte'

  const firstSeed = randomSeed()
  let character = $state<AvatarCharacter>(generateCharacter(firstSeed))
  /** The seed the character was drawn from, as long as it has not been edited since. */
  let seed = $state<number | null>(firstSeed)
  /** The team member being edited, if the character came from the team. */
  let editingId = $state<string | null>(null)
  let view = $state<'studio' | 'team'>('studio')
  let shared = $state<AvatarCharacter[] | null>(null)

  let playing = $state('idle')
  let face = $state<string | null>(null)
  let followPointer = $state(true)
  let background = $state<'none' | 'white' | 'tint'>('none')
  let avatar: Avatar | undefined = $state()

  // A plain copy for the renderer: reading it here tracks every nested change.
  const plain = $derived($state.snapshot(character) as AvatarCharacter)
  const valid = $derived(readCharacter(plain))
  const link = $derived(seed !== null ? linkOf({ kind: 'seed', seed }) : valid.ok ? linkOf({ kind: 'character', code: encodeCharacter(plain) }) : null)
  const tint = $derived(`color-mix(in oklab, ${plain.colors.body} 16%, #fbfaf7)`)

  const stateLabels: Record<string, string> = {
    Lifecycle: 'Cycle de vie',
    Reactions: 'Réactions',
    Spinners: 'Chargements',
    Product: 'Produit',
    Showcase: 'Vitrine',
  }
  const quickStates = ['idle', 'thinking', 'happy', 'excited', 'celebrate', 'sleeping']
  const gestureLabels: Record<GestureName, string> = { nod: 'Hocher', bounce: 'Sauter', spin: 'Tourner' }

  // ---- toasts ----
  let toast = $state<string | null>(null)
  let toastTimer: ReturnType<typeof setTimeout>
  const notify = (message: string) => {
    toast = message
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (toast = null), 2200)
  }
  const attempt = async (action: () => Promise<void> | void, done: string) => {
    try {
      await action()
      notify(done)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Échec')
    }
  }

  // ---- petits persos ----
  type RenderMode = typeof render.mode
  const galleryModes: { value: RenderMode; label: string }[] = [
    { value: 'vector', label: 'Lisse' },
    { value: 'pixel', label: 'Pixel art' },
    { value: 'paint', label: 'Peint' },
    { value: 'fur', label: 'Peluche 3D' },
  ]
  let galleryDialog = $state<HTMLDialogElement>()
  let galleryOpen = $state(false)
  let galleryMode = $state<RenderMode>('vector')
  let previousDraft = $state.raw<{
    character: AvatarCharacter
    seed: number | null
    editingId: string | null
    playing: string
    face: string | null
    mode: RenderMode
  } | null>(null)
  // Thumbnails use the real renderer only when the gallery is visible.
  const gallery = $derived.by(() => galleryOpen ? characterPresets.map(preset => {
    const frame = presetFrame(preset.character)
    const scene = renderCharacterFrame(preset.character, frame)
    const image = galleryMode === 'pixel'
      ? gridToSvg(pixelate(preset.character, scene, render.pixelSettings))
      : sceneMarkup(preset.character, scene, { id: uniqueId('preset'), look: galleryMode === 'fur' || galleryMode === 'paint' ? galleryMode : 'smooth', frame, furDensity: .38 })
    return { preset, image }
  }) : [])
  const showGallery = () => {
    galleryMode = render.mode
    galleryOpen = true
    galleryDialog?.showModal()
  }
  const choosePreset = (preset: CharacterPreset) => {
    const before = { character: plain, seed, editingId, playing, face, mode: render.mode }
    load(preset.character)
    previousDraft = before
    playing = 'idle'
    face = null
    render.mode = galleryMode
    galleryDialog?.close()
  }
  const restoreDraft = () => {
    if (!previousDraft) return
    const saved = previousDraft
    load(saved.character, saved.seed, saved.editingId)
    playing = saved.playing
    face = saved.face
    render.mode = saved.mode
  }

  // ---- character ----
  const edited = () => {
    seed = null
  }
  const surprise = () => {
    const next = randomSeed()
    previousDraft = null
    character = generateCharacter(next)
    seed = next
    editingId = null
    avatar?.poke('bounce')
  }
  const load = (next: AvatarCharacter, nextSeed: number | null = null, memberId: string | null = null) => {
    previousDraft = null
    character = structuredClone(next)
    seed = nextSeed
    editingId = memberId
  }

  // ---- address ----
  const readAddress = () => {
    const target = parseLink(location.hash)
    if (!target) return
    try {
      if (target.kind === 'seed') load(generateCharacter(target.seed), target.seed)
      else if (target.kind === 'character') load(decodeCharacter(target.code))
      else {
        shared = target.codes.map(decodeCharacter)
        view = 'team'
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Lien illisible')
    }
  }
  let lastWritten = ''
  $effect(() => {
    if (!link || view !== 'studio') return
    const hash = `#${link}`
    const timer = setTimeout(() => {
      if (location.hash === hash) return
      lastWritten = hash
      history.replaceState(history.state, '', hash)
    }, 250)
    return () => clearTimeout(timer)
  })

  onMount(() => {
    team.init()
    render.init()
    readAddress()
    const onHash = () => {
      if (location.hash !== lastWritten) readAddress()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })

  // ---- exports ----
  let animationDialog = $state<HTMLDialogElement>()
  let exportFps = $state(12)
  let scale = $state(1)
  let loopMode = $state<'pingpong' | 'forward'>('pingpong')
  let rendering = $state(false)
  let exportError = $state('')
  type AnimationModule = typeof import('#lib/avatar/animation/index.js')
  let files = $state.raw<Awaited<ReturnType<AnimationModule['exportAnimation']>>>()

  async function generateAnimation() {
    if (rendering || !render.pixel || !valid.ok) return
    rendering = true
    files = undefined
    exportError = ''
    try {
      const { exportAnimation } = await import('#lib/avatar/animation/index.js')
      files = await exportAnimation(plain, {
        pixel: { ...render.pixel }, state: playing, face, fps: exportFps, scale, mode: loopMode
      })
    } catch (error) {
      exportError = error instanceof Error ? error.message : 'Export impossible'
    } finally {
      rendering = false
    }
  }

  const backgroundColor = () =>
    background === 'white' ? '#ffffff' : background === 'tint' ? mixTint(plain.colors.body) : null
  const mixTint = (hex: string) => {
    // 16% of the body over a warm white, as on the stage.
    const n = parseInt(hex.slice(1), 16)
    const mix = (c: number, base: number) => Math.round(base + (c - base) * 0.16)
    const [r, g, b] = [mix((n >> 16) & 255, 251), mix((n >> 8) & 255, 250), mix(n & 255, 247)]
    return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`
  }
  const snapshot = (size?: number) => avatar?.snapshot({ background: backgroundColor(), size }) ?? ''
  const png = (size: number) => avatar?.snapshotPng(size, backgroundColor()) ?? Promise.reject(new Error('Rien à copier'))
  const pixelNote = $derived(render.pixel ? ' · pixels nets' : '')
  const shareUrl = (hash: string) => `${location.origin}${location.pathname}#${hash}`

  const copyLink = () => attempt(() => navigator.clipboard.writeText(shareUrl(link ?? '')), 'Lien copié')
  const copyImage = () => attempt(() => copyPng(png(512)), `PNG copié (≈512 px${pixelNote})`)
  const copyVector = () => attempt(() => copySvg(snapshot(512)), 'SVG copié')
  const downloadPng = () =>
    attempt(async () => download(`${fileNameOf(plain)}.png`, await png(1024)), 'PNG téléchargé')

  let fileInput = $state<HTMLInputElement>()
  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const read = readCharacter(JSON.parse(await file.text()))
      if (!read.ok) throw new Error(`${read.errors[0].path} ${read.errors[0].message}`)
      load(read.value as AvatarCharacter)
      notify('Personnage importé')
    } catch (error) {
      notify(`Fichier refusé : ${error instanceof Error ? error.message : ''}`)
    }
  }

  // ---- team ----
  const saveToTeam = () => {
    if (!valid.ok) return
    if (editingId && team.members.some(m => m.id === editingId)) {
      team.update(editingId, plain, seed)
      notify('Équipe mise à jour')
    } else {
      editingId = team.add(plain, seed)
      notify('Ajouté à l’équipe')
    }
    avatar?.poke('nod')
  }
  const openMember = (id: string) => {
    const member = team.members.find(m => m.id === id)
    if (!member) return
    load($state.snapshot(member.character) as AvatarCharacter, member.seed, id)
    view = 'studio'
  }
  const generateTeamNow = () => {
    if (team.members.length && !confirm('Remplacer l’équipe actuelle par une nouvelle ?')) return
    team.replace(generateTeam(randomSeed(), 4))
    notify('Nouvelle équipe')
  }
  const shareTeam = () =>
    attempt(
      () =>
        navigator.clipboard.writeText(
          shareUrl(linkOf({ kind: 'team', codes: team.members.map(m => encodeCharacter($state.snapshot(m.character) as AvatarCharacter)) }))
        ),
      'Lien d’équipe copié'
    )
  const exportTeam = () =>
    download('equipe.avatars.json', JSON.stringify(team.members.map(m => m.character), null, 2) + '\n')
  const acceptShared = () => {
    for (const member of shared ?? []) team.add(member)
    notify(`${shared?.length ?? 0} personnages ajoutés`)
    shared = null
    history.replaceState(history.state, '', location.pathname)
  }
</script>

<svelte:head>
  <title>{plain.name ? `${plain.name} · ` : ''}Avatar Studio</title>
</svelte:head>

<div class="app">
  <header class="bar">
    <div class="brand">
      <span class="logo" style:background={plain.colors.body}></span>
      Avatar Studio
    </div>
    <div class="render" role="group" aria-label="Rendu">
      <button aria-pressed={render.mode === 'vector'} onclick={() => (render.mode = 'vector')}>Lisse</button>
      <button aria-pressed={render.mode === 'pixel'} onclick={() => (render.mode = 'pixel')}>Pixel art</button>
      <button aria-pressed={render.mode === 'paint'} onclick={() => (render.mode = 'paint')}>Peint</button>
      <button aria-pressed={render.mode === 'fur'} onclick={() => (render.mode = 'fur')}>Peluche 3D</button>
      {#if render.mode === 'pixel'}
        <select aria-label="Résolution" bind:value={render.pixelSettings.resolution}>
          {#each pixelResolutions as resolution (resolution)}
            <option value={resolution}>{resolution} px</option>
          {/each}
        </select>
        <select aria-label="Cadence" bind:value={render.pixelSettings.fps}>
          <option value={8}>8 i/s</option>
          <option value={12}>12 i/s</option>
          <option value={24}>24 i/s</option>
          <option value={0}>Fluide</option>
        </select>
        <label class="outline-toggle"><input type="checkbox" bind:checked={render.pixelSettings.shading} /> Ombrage</label>
        <label class="outline-toggle"><input type="checkbox" bind:checked={render.pixelSettings.outline} /> Contour</label>
      {/if}
    </div>
    <nav>
      <button aria-pressed={view === 'studio'} onclick={() => (view = 'studio')}>Atelier</button>
      <button aria-pressed={view === 'team'} onclick={() => (view = 'team')}>
        Équipe <span class="count">{team.members.length}</span>
      </button>
    </nav>
  </header>

  {#if shared}
    <div class="shared">
      <span>Équipe partagée :</span>
      <div class="shared-avatars">
        {#each shared as member, index (index)}
          <Avatar character={member} size={44} label={member.name} pixel={render.pixel} look={render.look} />
        {/each}
      </div>
      <button class="primary" onclick={acceptShared}>Ajouter à mon équipe</button>
      <button onclick={() => (shared = null)}>Ignorer</button>
    </div>
  {/if}

  {#if view === 'studio'}
    <main class="studio">
      <section class="stage" class:painted={render.mode === 'paint'} style:--tint={tint}>
        <div class="stage-top">
          <div>
            <h1>{plain.name || 'Sans nom'}</h1>
            <p class="tag">
              {#if seed !== null}tirage #{seed.toString(36)}{:else}modifié{/if}
              {#if editingId}· dans l'équipe{/if}
            </p>
          </div>
          <div class="stage-tools">
            <button type="button" class="preset-trigger" aria-haspopup="dialog" onclick={showGallery}>Petits persos</button>
            <button class="surprise" onclick={surprise}>🎲 Surprends-moi</button>
          </div>
          {#if previousDraft}
            <div class="preset-undo">
              <button type="button" onclick={restoreDraft}>Revenir au perso précédent</button>
            </div>
          {/if}
        </div>

        <div class="avatar-wrap">
          {#if valid.ok}
            <Avatar bind:this={avatar} character={plain} state={playing} {face} {followPointer} pixel={render.pixel} look={render.look} size="min(360px, 70vw)" label={plain.name} />
          {:else}
            <p class="problem">{valid.errors[0].path} : {valid.errors[0].message}</p>
          {/if}
        </div>

        <div class="toolbar">
          <button class="primary" onclick={saveToTeam} disabled={!valid.ok}>
            {editingId ? 'Mettre à jour dans l’équipe' : '+ Ajouter à l’équipe'}
          </button>
          <button onclick={copyLink} disabled={!link}>Copier le lien</button>
          <button onclick={copyImage} disabled={!valid.ok}>Copier PNG</button>
          <button onclick={copyVector} disabled={!valid.ok}>Copier SVG</button>
          <details class="more">
            <summary>Plus</summary>
            <div class="menu">
              {#if render.pixel}
                <button disabled={!valid.ok || rendering} onclick={event => {
                  event.currentTarget.closest('details')?.removeAttribute('open')
                  exportFps = render.pixelSettings.fps || 12
                  files = undefined
                  exportError = ''
                  animationDialog?.showModal()
                }}>Exporter l’animation…</button>
              {/if}
              <button onclick={downloadPng}>Télécharger PNG (1024 px)</button>
              <button onclick={() => downloadCharacter(plain)}>Télécharger .avatar.json</button>
              <button onclick={() => fileInput?.click()}>Importer un .avatar.json</button>
              <label>
                Fond des images
                <select bind:value={background}>
                  <option value="none">Transparent</option>
                  <option value="white">Blanc</option>
                  <option value="tint">Teinte du personnage</option>
                </select>
              </label>
            </div>
          </details>
          <dialog bind:this={animationDialog} aria-labelledby="animation-title" onclose={() => (files = undefined)}>
            <h2 id="animation-title">Exporter l’animation</h2>
            <p>{playing} · 2 secondes · fond transparent</p>
            <fieldset disabled={rendering} onchange={() => (files = undefined)}>
              <label>Cadence
                <select bind:value={exportFps}>
                  {#each [8, 12, 16, 24, 30] as rate}
                    <option value={rate}>{rate} i/s</option>
                  {/each}
                </select>
              </label>
              <label>Boucle
                <select bind:value={loopMode}>
                  <option value="pingpong">Aller-retour</option>
                  <option value="forward">Lecture avant</option>
                </select>
              </label>
              <label>Échelle
                <select bind:value={scale}>
                  {#each [1, 2, 3, 4] as factor}
                    <option value={factor}>×{factor}</option>
                  {/each}
                </select>
              </label>
            </fieldset>
            {#if exportError}<p role="alert">{exportError}</p>{/if}
            <div class="animation-actions">
              {#if files}
                {@const result = files}
                <button onclick={() => download(result.name + '.gif', result.gif)}>GIF animé</button>
                <button onclick={() => download(result.name + '.png', result.png)}>Planche PNG</button>
                <button onclick={() => download(result.name + '.json', result.json)}>Atlas JSON</button>
              {:else}
                <button disabled={rendering} onclick={generateAnimation}>{rendering ? 'Génération…' : 'Générer'}</button>
              {/if}
              <button onclick={() => animationDialog?.close()}>Fermer</button>
            </div>
          </dialog>
          <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={e => importFile(e.currentTarget.files?.[0])} />
        </div>

        <div class="player">
          <div class="quick">
            {#each quickStates as name (name)}
              <button aria-pressed={playing === name} onclick={() => (playing = name)}>{name}</button>
            {/each}
            <select aria-label="Tous les états" value={playing} onchange={e => (playing = e.currentTarget.value)}>
              {#each stateGroups as group (group.label)}
                <optgroup label={stateLabels[group.label] ?? group.label}>
                  {#each group.states as name (name)}
                    <option value={name}>{name}</option>
                  {/each}
                </optgroup>
              {/each}
            </select>
          </div>
          <div class="quick">
            <select aria-label="Visage" value={face ?? ''} onchange={e => (face = e.currentTarget.value || null)}>
              <option value="">Visage : selon l'état</option>
              {#each faceNames as name (name)}
                <option value={name}>Visage : {name}</option>
              {/each}
            </select>
            {#each gestureNames as gesture (gesture)}
              <button onclick={() => avatar?.poke(gesture)}>{gestureLabels[gesture]}</button>
            {/each}
            <label class="toggle"><input type="checkbox" bind:checked={followPointer} /> Suit la souris</label>
          </div>
        </div>
      </section>

      <aside class="panel">
        <Inspector bind:character onedit={edited} />
      </aside>
    </main>
  {:else}
    <main class="team-main">
      <TeamView onopen={openMember} ongenerate={generateTeamNow} onshare={shareTeam} onexport={exportTeam} />
    </main>
  {/if}

  <dialog class="preset-dialog" bind:this={galleryDialog} aria-labelledby="gallery-title" aria-describedby="gallery-description" onclose={() => (galleryOpen = false)}>
    <div class="preset-head">
      <div>
        <h2 id="gallery-title">Petits persos</h2>
        <p id="gallery-description">Six modèles à personnaliser dans l’atelier.</p>
      </div>
      <button type="button" onclick={() => galleryDialog?.close()}>Fermer</button>
    </div>
    <div class="preset-modes" role="group" aria-label="Rendu des modèles">
      {#each galleryModes as { value, label } (value)}
        <button type="button" aria-pressed={galleryMode === value} onclick={() => (galleryMode = value)}>{label}</button>
      {/each}
    </div>
    <div class="preset-grid">
      {#each gallery as { preset, image } (preset.id)}
        <button
          type="button"
          class="preset-card"
          style:--swatch={preset.character.colors.body}
          onclick={() => choosePreset(preset)}
        >
          <span class="preset-art" aria-hidden="true">{@html image}</span>
          <strong>{preset.character.name}</strong>
          <span class="preset-detail">{preset.description}</span>
        </button>
      {/each}
    </div>
  </dialog>

  {#if toast}
    <div class="toast" role="status">{toast}</div>
  {/if}
</div>

<style>
  :global(:root) {
    --ink: #1d2230;
    --muted: #6b7180;
    --line: #e4e1da;
    --bg: #f4f2ee;
    --surface: #ffffff;
    --field: #fbfaf8;
    color-scheme: light;
  }
  :global(*, *::before, *::after) {
    box-sizing: border-box;
  }
  :global(body) {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  :global(button) {
    color: inherit;
  }
  .app {
    min-height: 100dvh;
    display: grid;
    grid-template-rows: auto auto 1fr;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1.25rem;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .logo {
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 50%;
    transition: background 300ms;
  }
  .render {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem;
    border-radius: 12px;
    background: var(--surface);
    border: 1px solid var(--line);
    margin-left: auto;
    margin-right: 0.75rem;
  }
  .render button {
    font-size: 0.82rem;
    padding: 0.35rem 0.75rem;
    border: none;
    border-radius: 9px;
    background: none;
  }
  .render button[aria-pressed='true'] {
    background: var(--ink);
    color: white;
  }
  .render select {
    font-size: 0.8rem;
    padding: 0.3rem 0.4rem;
    border-radius: 8px;
  }
  .outline-toggle {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0 0.4rem;
    font-size: 0.8rem;
    color: var(--muted);
  }
  nav {
    display: flex;
    gap: 0.25rem;
    padding: 0.25rem;
    border-radius: 12px;
    background: var(--surface);
    border: 1px solid var(--line);
  }
  nav button {
    font: inherit;
    font-size: 0.88rem;
    padding: 0.4rem 0.9rem;
    border: none;
    border-radius: 9px;
    background: none;
    cursor: pointer;
  }
  nav button[aria-pressed='true'] {
    background: var(--ink);
    color: white;
  }
  .count {
    display: inline-block;
    min-width: 1.2rem;
    padding: 0 0.3rem;
    border-radius: 999px;
    background: color-mix(in oklab, currentColor 18%, transparent);
    font-size: 0.75rem;
  }
  .shared {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin: 0 1.25rem 0.75rem;
    padding: 0.6rem 1rem;
    border-radius: 14px;
    background: var(--surface);
    border: 1px solid var(--line);
    font-size: 0.88rem;
  }
  .shared-avatars {
    display: flex;
    gap: 0.25rem;
  }
  .studio {
    display: grid;
    grid-template-columns: 1fr 400px;
    gap: 1rem;
    padding: 0 1.25rem 1.25rem;
    min-height: 0;
  }
  .stage {
    position: relative;
    display: grid;
    grid-template-rows: auto 1fr auto auto;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: 24px;
    background: radial-gradient(ellipse at 50% 45%, #ffffff 0%, var(--tint) 70%);
    border: 1px solid var(--line);
    min-height: 640px;
    transition: background 400ms;
  }
  /* A sheet of watercolour paper behind the painted look. */
  .stage.painted {
    background:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='p'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' seed='5'/%3E%3CfeColorMatrix values='0 0 0 0 0.45 0 0 0 0 0.4 0 0 0 0 0.32 0 0 0 0.09 0'/%3E%3C/filter%3E%3Crect width='240' height='240' filter='url(%23p)'/%3E%3C/svg%3E"),
      radial-gradient(ellipse at 50% 40%, #fffdf6 0%, var(--tint) 75%);
  }
  .stage-top {
    display: flex;
    justify-content: space-between;
    align-items: start;
    flex-wrap: wrap;
    gap: .5rem;
  }
  h1 {
    margin: 0;
    font-size: 1.6rem;
    letter-spacing: -0.03em;
  }
  .tag {
    margin: 0.15rem 0 0;
    color: var(--muted);
    font-size: 0.82rem;
    font-variant-numeric: tabular-nums;
  }
  .avatar-wrap {
    display: grid;
    place-items: center;
    padding: 1.5rem 0;
  }
  .problem {
    color: #b3261e;
    font-size: 0.9rem;
  }
  .toolbar,
  .quick {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 0.4rem;
  }
  .player {
    display: grid;
    gap: 0.5rem;
    padding-top: 0.75rem;
    border-top: 1px solid color-mix(in oklab, var(--ink) 8%, transparent);
  }
  button,
  summary,
  select {
    font: inherit;
    font-size: 0.85rem;
    padding: 0.45rem 0.8rem;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .quick button {
    font-size: 0.8rem;
    padding: 0.35rem 0.7rem;
    border-radius: 999px;
  }
  .quick button[aria-pressed='true'] {
    background: var(--ink);
    color: white;
    border-color: var(--ink);
  }
  .primary {
    background: var(--ink);
    color: white;
    border-color: var(--ink);
  }
  .surprise {
    font-size: 0.95rem;
    font-weight: 600;
    padding: 0.6rem 1rem;
    border-radius: 12px;
    background: var(--ink);
    color: white;
    border-color: var(--ink);
    box-shadow: 0 6px 20px -8px color-mix(in oklab, var(--ink) 60%, transparent);
  }
  .surprise:active {
    transform: scale(0.97);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.82rem;
    color: var(--muted);
  }
  dialog {
    width: min(25rem, 90vw);
    background: var(--surface);
    color: inherit;
    border: 1px solid var(--line);
    border-radius: 18px;
    padding: 1.25rem;
    white-space: normal;
  }
  dialog::backdrop { background: rgb(0 0 0 / 0.4); }
  dialog h2 { margin: 0; font-size: 1.2rem; }
  dialog fieldset { display: grid; gap: .75rem; border: 0; padding: 0; margin: 1rem 0; }
  dialog label { display: flex; align-items: center; justify-content: space-between; }
  .animation-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
  .stage-tools { display: flex; align-items: center; flex-wrap: wrap; gap: .4rem; }
  .preset-trigger {
    color: #355063;
    background: #eaf3f3;
    border-color: #b7d4d7;
    font-weight: 650;
    padding: .6rem .8rem;
  }
  .preset-undo { flex-basis: 100%; }
  .preset-undo button { color: var(--muted); font-size: .75rem; }
  .preset-dialog {
    width: min(41rem, calc(100% - 1.5rem));
    max-height: calc(100dvh - 1.5rem);
    padding: clamp(.85rem, 3vw, 1.25rem);
    overflow: auto;
  }
  .preset-head {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: .5rem;
  }
  .preset-head p { margin: .25rem 0 0; color: var(--muted); font-size: .86rem; }
  .preset-modes { display: flex; flex-wrap: wrap; gap: .35rem; margin-block: .85rem; }
  .preset-modes button[aria-pressed='true'] { background: var(--ink); color: white; }
  .preset-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: .55rem;
  }
  .preset-card {
    display: grid;
    grid-template-rows: auto auto 1fr;
    align-items: start;
    gap: .25rem;
    min-width: 0;
    padding: .45rem;
    text-align: left;
    background: var(--field);
    border-radius: 12px;
  }
  .preset-card:hover { border-color: color-mix(in oklab, var(--swatch) 40%, var(--ink)); }
  .preset-card:focus-visible { outline: 2px solid #405c7b; outline-offset: 2px; }
  .preset-art {
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: radial-gradient(ellipse at 50% 30%, #fff, color-mix(in oklab, var(--swatch) 23%, #f9f8f2));
  }
  .preset-art :global(svg) { display: block; width: min(100%, 7.5rem); height: auto; }
  .preset-detail { color: var(--muted); font-size: .75rem; }
  @media (max-width: 540px) {
    .preset-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  .more {
    position: relative;
  }
  summary {
    list-style: none;
  }
  .menu {
    position: absolute;
    z-index: 5;
    bottom: calc(100% + 0.4rem);
    right: 0;
    display: grid;
    gap: 0.3rem;
    width: 15rem;
    padding: 0.5rem;
    border-radius: 14px;
    background: var(--surface);
    border: 1px solid var(--line);
    box-shadow: 0 12px 32px -12px rgb(0 0 0 / 0.25);
  }
  .menu button {
    text-align: left;
    border-color: transparent;
  }
  .menu button:hover {
    background: var(--field);
  }
  .menu label {
    display: grid;
    gap: 0.25rem;
    padding: 0.3rem 0.8rem;
    font-size: 0.78rem;
    color: var(--muted);
  }
  .panel {
    padding: 0 1.1rem;
    border-radius: 24px;
    background: var(--surface);
    border: 1px solid var(--line);
    overflow: auto;
    max-height: calc(100dvh - 5rem);
  }
  .team-main {
    padding: 0 1.25rem 1.25rem;
  }
  .team-main :global(.team) {
    border-radius: 24px;
    background: var(--surface);
    border: 1px solid var(--line);
  }
  .toast {
    position: fixed;
    bottom: 1.25rem;
    left: 50%;
    transform: translateX(-50%);
    padding: 0.6rem 1rem;
    border-radius: 12px;
    background: var(--ink);
    color: white;
    font-size: 0.88rem;
    box-shadow: 0 10px 30px -10px rgb(0 0 0 / 0.4);
  }
  @media (max-width: 900px) {
    .app,
    .studio {
      /* A wide render toolbar must not determine the width of the page. */
      grid-template-columns: minmax(0, 1fr);
    }
    .bar,
    .render {
      flex-wrap: wrap;
    }
    .bar {
      gap: 0.5rem;
    }
    .render {
      margin: 0;
      min-width: 0;
      max-width: 100%;
    }
    nav {
      margin-inline-start: auto;
    }
    .panel {
      max-height: none;
    }
    .stage {
      min-height: 0;
    }
  }
</style>
