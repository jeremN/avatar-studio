<script lang="ts">
  import { renderCharacterFrame } from '@bible-strong/avatar-core'
  import { onMount, tick } from 'svelte'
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
  import { generateGelCharacter } from '#lib/gel-characters.js'
  import { generateGlassCharacter } from '#lib/glass-characters.js'
  import { generateCharacter, generateTeam, randomSeed } from '#lib/random.js'
  import { team } from '#lib/team.svelte.js'
  import { render } from '#lib/render.svelte.js'
  import { sceneMarkup, uniqueId } from '#lib/avatar/markup.js'
  import { gridToSvg, pixelate, pixelResolutions } from '#lib/avatar/pixel.js'
  import { characterPresets, presetFrame, presetGroups, type CharacterPreset } from '#lib/presets.js'
  import Inspector from '#lib/ui/Inspector.svelte'
  import TeamView from '#lib/ui/TeamView.svelte'

  const firstSeed = randomSeed()
  let character = $state<AvatarCharacter>(generateCharacter(firstSeed))
  /** The seed the character was drawn from, as long as it has not been edited since. */
  let seed = $state<number | null>(firstSeed)
  /** The team member being edited, if the character came from the team. */
  let editingId = $state<string | null>(null)
  let view = $state<'studio' | 'team' | 'botijo'>('studio')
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
    { value: 'gel', label: 'Gel 3D' },
    { value: 'glass', label: 'Verre opalin' },
  ]
  let panelView = $state<'models' | 'customize'>('models')
  let panel = $state<HTMLElement>()
  let modelsTab = $state<HTMLButtonElement>()
  let stageTitle = $state<HTMLHeadingElement>()
  let selectedPreset = $state<string | null>(null)
  let previousDraft = $state.raw<{
    character: AvatarCharacter
    seed: number | null
    editingId: string | null
    playing: string
    face: string | null
    mode: RenderMode
    selectedPreset: string | null
  } | null>(null)
  const sources = characterPresets.map(preset => {
    const frame = presetFrame(preset.character)
    return { preset, frame, scene: renderCharacterFrame(preset.character, frame) }
  })
  // Cache only static tiles. Pixel settings participate in the key; stage and
  // exports still render the animated avatar at their usual quality.
  const tileCache = new Map<string, { preset: CharacterPreset; image: string }[]>()
  const gallery = $derived.by(() => {
    if (view !== 'studio' || panelView !== 'models') return []
    const mode = render.mode
    const pixel = mode === 'pixel' ? { ...render.pixelSettings } : null
    const key = pixel ? JSON.stringify([mode, pixel]) : mode
    let tiles = tileCache.get(key)
    if (!tiles) {
      tiles = sources.map(({ preset, frame, scene }) => ({
        preset,
        image: pixel && !preset.preferredLook ? gridToSvg(pixelate(preset.character, scene, pixel))
          : sceneMarkup(preset.character, scene, { id: uniqueId('preset'), look: preset.preferredLook ?? (mode === 'fur' || mode === 'paint' || mode === 'gel' || mode === 'glass' ? mode : 'smooth'), frame, furDensity: .38 }),
      }))
      if (tileCache.size >= 8) tileCache.delete(tileCache.keys().next().value!)
      tileCache.set(key, tiles)
    }
    return presetGroups.map(({ label, ids }) => ({ label, tiles: tiles.filter(({ preset }) => ids.includes(preset.id)) }))
  })
  const showModels = async () => {
    panelView = 'models'
    await tick()
    panel?.scrollIntoView({ block: 'start' })
    modelsTab?.focus({ preventScroll: true })
  }
  const revealAvatarOnMobile = async () => {
    if (!matchMedia('(max-width: 900px)').matches) return
    await tick()
    stageTitle?.scrollIntoView({ block: 'start' })
    stageTitle?.focus({ preventScroll: true })
  }
  const captureDraft = () => ({ character: plain, seed, editingId, playing, face, mode: render.mode, selectedPreset })
  const choosePreset = (preset: CharacterPreset) => {
    const before = captureDraft()
    load(preset.character)
    previousDraft = before
    selectedPreset = preset.id
    if (preset.preferredLook) render.mode = preset.preferredLook
    void revealAvatarOnMobile()
  }
  const restoreDraft = () => {
    if (!previousDraft) return
    const saved = previousDraft
    load(saved.character, saved.seed, saved.editingId)
    playing = saved.playing
    face = saved.face
    render.mode = saved.mode
    selectedPreset = saved.selectedPreset
  }

  // ---- character ----
  const edited = () => {
    seed = null
  }
  const surprise = (forceGel = false) => {
    const next = randomSeed()
    previousDraft = captureDraft()
    selectedPreset = null
    const gel = forceGel || render.mode === 'gel'
    const glass = !forceGel && render.mode === 'glass'
    character = glass ? generateGlassCharacter(next) : gel ? generateGelCharacter(next) : generateCharacter(next)
    // Gel characters use the exact character link, without changing legacy seed decoding.
    seed = gel || glass ? null : next
    if (gel) render.mode = 'gel'
    editingId = null
    playing = 'idle'
    face = null
    avatar?.poke('bounce')
    void revealAvatarOnMobile()
  }
  const load = (next: AvatarCharacter, nextSeed: number | null = null, memberId: string | null = null) => {
    previousDraft = null
    selectedPreset = null
    character = structuredClone(next)
    seed = nextSeed
    editingId = memberId
  }

  // ---- address ----
  // Keep the native draft in memory while switching engines, and its exact
  // link in session storage when opening or reloading a Botijo share.
  const nativeReturnKey = 'avatar-studio:native-return'
  const openBotijo = () => {
    if (link) {
      try { sessionStorage.setItem(nativeReturnKey, '#' + link) } catch { /* Optional. */ }
    }
    view = 'botijo'
    if (!location.hash.startsWith('#botijo')) history.replaceState(history.state, '', '#botijo')
  }
  const readAddress = (initial = false) => {
    if (location.hash === '#botijo' || location.hash.startsWith('#botijo=')) {
      if (initial) {
        try {
          const saved = parseLink(sessionStorage.getItem(nativeReturnKey) ?? '')
          if (saved?.kind === 'seed') load(generateCharacter(saved.seed), saved.seed)
          else if (saved?.kind === 'character') load(decodeCharacter(saved.code))
        } catch { /* A missing saved draft is not fatal. */ }
      } else if (view !== 'botijo' && link) {
        try { sessionStorage.setItem(nativeReturnKey, '#' + link) } catch { /* Optional. */ }
      }
      view = 'botijo'
      return
    }
    const target = parseLink(location.hash)
    if (!target) return
    try {
      if (target.kind === 'seed') { load(generateCharacter(target.seed), target.seed); view = 'studio' }
      else if (target.kind === 'character') { load(decodeCharacter(target.code)); view = 'studio' }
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
    readAddress(true)
    const onHash = () => {
      if (view === 'botijo' || location.hash !== lastWritten) readAddress()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })

  // ---- exports ----
  let exportDialog = $state<HTMLDialogElement>()
  let exportTrigger = $state<HTMLButtonElement>()
  const fromExport = (action: () => void) => {
    exportDialog?.close()
    action()
  }
  const openAnimation = () => {
    exportDialog?.close()
    exportFps = render.pixelSettings.fps || 12
    files = undefined
    exportError = ''
    animationDialog?.showModal()
  }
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
    <nav>
      <button aria-pressed={view === 'studio'} onclick={() => (view = 'studio')}>Atelier</button>
      <button aria-pressed={view === 'botijo'} onclick={openBotijo}>Formes libres</button>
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
            <h1 bind:this={stageTitle} tabindex="-1">{plain.name || 'Sans nom'}</h1>
            <p class="tag">
              {#if seed !== null}tirage #{seed.toString(36)}{:else}modifié{/if}
              {#if editingId}· dans l'équipe{/if}
            </p>
          </div>
          <div class="stage-tools">
            <button type="button" class="preset-trigger" aria-controls="atelier-panel" onclick={showModels}>Choisir un modèle</button>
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

        <div class="stage-dock">
          <div class="dock-fields">
            <label class="dock-field">
              <span>Style</span>
              <select bind:value={render.mode}>
                {#each galleryModes as { value, label } (value)}
                  <option {value}>{label}</option>
                {/each}
              </select>
            </label>
            <label class="dock-field">
              <span>Animation</span>
              <select bind:value={playing}>
                {#each stateGroups as group (group.label)}
                  <optgroup label={stateLabels[group.label] ?? group.label}>
                    {#each group.states as name (name)}
                      <option value={name}>{name}</option>
                    {/each}
                  </optgroup>
                {/each}
              </select>
            </label>
          </div>
          <details class="preview-settings">
            <summary>Réglages de l’aperçu</summary>
            <div class="preview-fields">
              {#if render.pixel}
                <label class="dock-field"><span>Résolution</span>
                  <select bind:value={render.pixelSettings.resolution}>
                    {#each pixelResolutions as resolution (resolution)}
                      <option value={resolution}>{resolution} px</option>
                    {/each}
                  </select>
                </label>
                <label class="dock-field"><span>Cadence</span>
                  <select bind:value={render.pixelSettings.fps}>
                    <option value={8}>8 i/s</option>
                    <option value={12}>12 i/s</option>
                    <option value={24}>24 i/s</option>
                    <option value={0}>Fluide</option>
                  </select>
                </label>
                <label class="toggle"><input type="checkbox" bind:checked={render.pixelSettings.shading} /> Ombrage</label>
                <label class="toggle"><input type="checkbox" bind:checked={render.pixelSettings.outline} /> Contour</label>
              {/if}
              <label class="dock-field"><span>Visage</span>
                <select value={face ?? ''} onchange={e => (face = e.currentTarget.value || null)}>
                  <option value="">Selon l’état</option>
                  {#each faceNames as name (name)}
                    <option value={name}>{name}</option>
                  {/each}
                </select>
              </label>
              <label class="toggle"><input type="checkbox" bind:checked={followPointer} /> Suit le pointeur</label>
              <div class="gestures" role="group" aria-label="Gestes">
                {#each gestureNames as gesture (gesture)}
                  <button onclick={() => avatar?.poke(gesture)}>{gestureLabels[gesture]}</button>
                {/each}
              </div>
            </div>
          </details>
          <div class="toolbar">
            <button class="primary" onclick={saveToTeam} disabled={!valid.ok}>
              {editingId ? 'Mettre à jour l’équipe' : '+ Ajouter à l’équipe'}
            </button>
            <button bind:this={exportTrigger} aria-haspopup="dialog" onclick={() => exportDialog?.showModal()}>Partager / exporter</button>
          </div>
        </div>

        <dialog class="export-dialog" bind:this={exportDialog} aria-labelledby="share-title">
          <div class="dialog-heading">
            <h2 id="share-title">Partager / exporter</h2>
            <button type="button" onclick={() => exportDialog?.close()}>Fermer</button>
          </div>
          <fieldset>
            <legend>Partager</legend>
            <div class="export-grid">
              <button onclick={() => fromExport(copyLink)} disabled={!link}>Copier le lien</button>
              <button onclick={() => fromExport(copyImage)} disabled={!valid.ok}>Copier PNG</button>
              <button onclick={() => fromExport(copyVector)} disabled={!valid.ok}>Copier SVG</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Télécharger</legend>
            <label class="export-background">Fond des images
              <select bind:value={background}>
                <option value="none">Transparent</option>
                <option value="white">Blanc</option>
                <option value="tint">Teinte du personnage</option>
              </select>
            </label>
            <div class="export-grid">
              <button onclick={() => fromExport(downloadPng)} disabled={!valid.ok}>PNG ({render.pixel ? '≈' : ''}1024 px)</button>
              <button onclick={() => fromExport(() => downloadCharacter(plain))} disabled={!valid.ok}>Fichier .avatar.json</button>
              {#if render.pixel}
                <button disabled={!valid.ok || rendering} onclick={openAnimation}>Exporter l’animation…</button>
              {/if}
            </div>
            {#if !render.pixel}<p class="export-note">Les GIF et planches animées sont disponibles en style Pixel art.</p>{/if}
          </fieldset>
          <fieldset>
            <legend>Ouvrir un personnage</legend>
            <button onclick={() => fromExport(() => fileInput?.click())}>Importer un .avatar.json</button>
          </fieldset>
        </dialog>
        <dialog bind:this={animationDialog} aria-labelledby="animation-title" onclose={() => { files = undefined; exportTrigger?.focus() }}>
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
        <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={e => {
          void importFile(e.currentTarget.files?.[0])
          e.currentTarget.value = ''
        }} />
      </section>

      <aside class="panel" id="atelier-panel" bind:this={panel} aria-label="Personnalisation">
        <div class="panel-switch" role="group" aria-label="Outils de l’atelier">
          <button bind:this={modelsTab} aria-pressed={panelView === 'models'} onclick={() => (panelView = 'models')}>Modèles</button>
          <button aria-pressed={panelView === 'customize'} onclick={() => (panelView = 'customize')}>Personnaliser</button>
        </div>
        {#if panelView === 'models'}
          <div class="models">
            <div class="library-heading">
              <div>
                <h2>Petits persos</h2>
                <p>Choisis un modèle pour l’essayer.</p>
              </div>
              <button onclick={() => surprise()}>Au hasard</button>
            </div>
            {#each gallery as { label, tiles } (label)}
              <section class="model-group" aria-label={label}>
                <h3>{label}</h3>
                {#if label === 'Gel 3D'}<button class="gel-random" onclick={() => surprise(true)}>Mélanger Gel 3D</button>{/if}
                <div class="preset-grid">
                  {#each tiles as { preset, image } (preset.id)}
                    <button class="preset-card" type="button" aria-pressed={selectedPreset === preset.id}
                      style:--swatch={preset.character.colors.body} title={preset.description}
                      onclick={() => choosePreset(preset)}>
                      <span class="preset-art" aria-hidden="true">{@html image}</span>
                      <strong>{preset.character.name}</strong>
                    </button>
                  {/each}
                </div>
              </section>
            {/each}
          </div>
        {:else}
          <Inspector bind:character onedit={edited} />
        {/if}
      </aside>
    </main>
  {:else if view === 'team'}
    <main class="team-main">
      <TeamView onopen={openMember} ongenerate={generateTeamNow} onshare={shareTeam} onexport={exportTeam} />
    </main>
  {:else}
    {#await import('#lib/botijo/Workshop.svelte')}
      <p class="botijo-loading">Ouverture de l’atelier de formes libres…</p>
    {:then module}
      <module.default />
    {:catch error}
      <p class="botijo-loading" role="alert">Atelier indisponible : {error.message}</p>
    {/await}
  {/if}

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
  .botijo-loading { padding: 2rem; text-align: center; color: var(--muted); }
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
    grid-template-columns: minmax(0, 1fr) minmax(300px, 360px);
    gap: 1rem;
    padding: 0 1.25rem 1.25rem;
    min-height: 0;
  }
  .stage {
    position: relative;
    display: grid;
    grid-template-rows: auto 1fr auto;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: 24px;
    background: radial-gradient(ellipse at 50% 45%, #ffffff 0%, var(--tint) 70%);
    border: 1px solid var(--line);
    min-height: min(660px, calc(100dvh - 5rem));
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
  .stage-dock {
    display: grid;
    gap: .75rem;
    width: min(100%, 34rem);
    justify-self: center;
    background: rgb(255 255 255 / .8);
    border: 1px solid var(--line);
    border-radius: 17px;
    padding: .8rem;
  }
  .dock-fields, .preview-fields, .export-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .55rem;
  }
  .dock-field { display: grid; min-width: 0; gap: .26rem; }
  .dock-field span, .export-note { font-size: .79rem; color: var(--muted); }
  .dock-field select { width: 100%; min-width: 0; }
  .toolbar, .gestures {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: .45rem;
  }
  .toolbar { border-top: 1px solid var(--line); padding-top: .75rem; }
  .toolbar button { flex: 1 1 8rem; min-height: 2.65rem; }
  .preview-settings summary {
    display: list-item;
    list-style: revert;
    width: fit-content;
    border: 0;
    background: none;
    color: #355063;
    padding: .35rem .25rem;
  }
  .preview-fields { padding: .45rem 0 .1rem; }
  .gestures { grid-column: 1 / -1; }
  .dialog-heading { display: flex; justify-content: space-between; align-items: start; gap: .5rem; }
  .export-dialog legend { font-weight: 650; font-size: .9rem; margin-bottom: .45rem; }
  .export-grid button { min-height: 2.65rem; }
  dialog .export-background { gap: .4rem; flex-wrap: wrap; font-size: .85rem; }
  .export-note { margin: 0; }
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
  .primary {
    background: var(--ink);
    color: white;
    border-color: var(--ink);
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
  .stage-tools { display: none; align-items: center; flex-wrap: wrap; gap: .4rem; }
  .preset-trigger {
    display: none;
    color: #355063;
    background: #eaf3f3;
    border-color: #b7d4d7;
    font-weight: 650;
    min-height: 2.55rem;
  }
  .preset-undo { flex-basis: 100%; }
  .preset-undo button { color: var(--muted); font-size: .75rem; }
  .panel {
    padding: .8rem 1rem 1rem;
    border-radius: 24px;
    background: var(--surface);
    border: 1px solid var(--line);
    overflow: auto;
    max-height: calc(100dvh - 5rem);
    min-width: 0;
    scroll-margin-top: .5rem;
  }
  .panel-switch {
    display: flex;
    gap: .25rem;
    padding: .25rem;
    background: var(--field);
    border: 1px solid var(--line);
    border-radius: 13px;
  }
  .panel-switch button {
    flex: 1;
    min-height: 2.4rem;
    padding-inline: .5rem;
    border-color: transparent;
    background: transparent;
  }
  .panel-switch button[aria-pressed='true'] { background: white; border-color: var(--line); font-weight: 650; }
  .models { display: grid; gap: .9rem; padding: 1rem 0 0; }
  .library-heading { display: flex; flex-wrap: wrap; align-items: start; justify-content: space-between; gap: .4rem; }
  .library-heading h2 { margin: 0; font-size: 1.15rem; }
  .library-heading p { margin: .2rem 0 0; font-size: .79rem; color: var(--muted); }
  .library-heading button { padding: .4rem .55rem; min-height: 2.35rem; }
  .model-group h3 { margin: 0 0 .4rem; font-size: .74rem; font-weight: 650; letter-spacing: .05em; text-transform: uppercase; }
  .gel-random { margin: 0 0 .45rem; font-size: .78rem; }
  .preset-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: .45rem;
  }
  .preset-card {
    display: grid;
    gap: .2rem;
    min-width: 0;
    padding: .28rem;
    text-align: center;
    font-size: .75rem;
    background: var(--field);
    border-radius: 12px;
  }
  .preset-card strong { padding: 0 .14rem .12rem; overflow-wrap: anywhere; }
  .preset-card:hover { border-color: color-mix(in oklab, var(--swatch) 40%, var(--ink)); }
  .preset-card[aria-pressed='true'] { border-color: #405c7b; box-shadow: inset 0 0 0 1px #405c7b; }
  .preset-card:focus-visible { outline: 2px solid #405c7b; outline-offset: 2px; }
  .preset-art {
    display: grid;
    place-items: center;
    aspect-ratio: 1 / .86;
    border-radius: 8px;
    background: radial-gradient(ellipse at 50% 30%, #fff, color-mix(in oklab, var(--swatch) 26%, #f9f8f2));
  }
  .preset-art :global(svg) { display: block; width: min(91%, 6rem); height: auto; }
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
  @media (max-width: 420px) {
    .brand { font-size: .9rem; }
    nav button { padding-inline: .55rem; }
    .toolbar button { font-size: .8rem; padding-inline: .35rem; flex-basis: 7rem; }
  }
  @media (max-width: 900px) {
    .app,
    .studio {
      /* A wide render toolbar must not determine the width of the page. */
      grid-template-columns: minmax(0, 1fr);
    }
    .bar { gap: .45rem; flex-wrap: wrap; padding: .6rem .75rem; }
    nav { margin-inline-start: auto; }
    .studio, .team-main { padding-inline: .75rem; }
    .stage { padding: .8rem; }
    .stage-tools { display: flex; }
    .preset-trigger { display: inline-block; }
    .avatar-wrap { padding: .35rem 0; }
    .panel {
      max-height: none;
    }
    .stage {
      min-height: 0;
    }
  }
</style>
