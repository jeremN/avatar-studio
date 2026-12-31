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
  import MaterialPicker from '#lib/ui/MaterialPicker.svelte'
  import { materials, lookFor, materialOf, type Material } from '#lib/materials.js'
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
  const appearance = $derived({material:render.mode, ...(render.pixel ? {pixel:{...render.pixel}} : {})})
  const link = $derived(seed !== null ? linkOf({ kind: 'seed', seed, ...appearance }) : valid.ok ? linkOf({ kind: 'character', code: encodeCharacter(plain), ...appearance }) : null)
  const tint = $derived(`color-mix(in oklab, ${plain.colors.body} 36%, #fcfbf7)`)

  const stateNames:Record<string,string>={idle:'Au repos',listening:'Écoute',thinking:'Réflexion',working:'Travail',speaking:'Parole',happy:'Heureux',sad:'Triste',error:'Erreur',success:'Succès',sleeping:'Sommeil',excited:'Enthousiaste'}
  const stateLabel=(name:string)=>stateNames[name]??name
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
  type RenderMode = Material
  let panelView = $state<'models' | 'customize' | 'motion'>('models')
  let collection = $state('all')
  let panel = $state<HTMLElement>()
  let modelsTab = $state<HTMLButtonElement>()
  let stageTitle = $state<HTMLHeadingElement>()
  let selectedPreset = $state<string | null>(null)
  const originalMaterial=$derived(characterPresets.find(p=>p.id===selectedPreset)?.preferredLook ?? 'vector')
  const uri=(svg:string)=>'data:image/svg+xml,'+encodeURIComponent(svg)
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
  // Every tile, whether in a collection or the material picker, uses the
  // same renderer as the main avatar. No preset is bound to a material.
  const tileCache = new Map<string, { preset: CharacterPreset; image: string }[]>()
  function staticImage(model:AvatarCharacter, frame:ReturnType<typeof presetFrame>, scene:ReturnType<typeof renderCharacterFrame>, mode:Material, density=.16) {
    return uri(mode==='pixel' ? gridToSvg(pixelate(model,scene,{...render.pixelSettings})) :
      sceneMarkup(model,scene,{id:uniqueId('preset'),look:lookFor(mode),frame,furDensity:density,size:96}))
  }
  const gallery = $derived.by(() => {
    if (view !== 'studio' || panelView !== 'models') return []
    const mode = render.mode
    const pixel = mode === 'pixel' ? { ...render.pixelSettings } : null
    const groups=presetGroups.filter(g=>collection==='all'||g.label===collection)
    const groupIds=new Set(groups.flatMap(g=>[...g.ids]))
    const key = JSON.stringify([mode, pixel,collection])
    let tiles = tileCache.get(key)
    if (!tiles) {
      tiles = sources.filter(({preset})=>groupIds.has(preset.id)).map(({ preset, frame, scene }) => ({
        preset,image:staticImage(preset.character,frame,scene,mode),
      }))
      if (tileCache.size >= 8) tileCache.delete(tileCache.keys().next().value!)
      tileCache.set(key, tiles)
    }
    return groups.map(({ label, ids }) => ({ label, tiles: tiles.filter(({ preset }) => ids.includes(preset.id)) }))
  })
  const still = $derived.by(()=>{
    if(view!=='studio')return null
    const model=valid.ok?plain:characterPresets[0].character
    const frame=presetFrame(model)
    return {model,frame,scene:renderCharacterFrame(model,frame)}
  })
  const materialTiles=$derived.by(()=>{
    if(!still||panelView==='motion')return []
    const {model,frame,scene}=still
    return materials.map(m=>({...m,src:staticImage(model,frame,scene,m.id,.12)}))
  })
  const miniAvatar=$derived(still?staticImage(still.model,still.frame,still.scene,render.mode,.1):'')
  const setMaterial=(mode:Material)=>{render.mode=mode}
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
    // Browsing another model must not change the selected material.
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
  const applyAppearance=(target: NonNullable<ReturnType<typeof parseLink>>)=>{
    if(target.material)render.mode=target.material
    if(target.pixel)render.pixelSettings={...target.pixel}
  }
  const readAddress = (initial = false) => {
    if (location.hash === '#botijo' || location.hash.startsWith('#botijo=')) {
      if (initial) {
        try {
          const saved = parseLink(sessionStorage.getItem(nativeReturnKey) ?? '')
          if (saved?.kind === 'seed') load(generateCharacter(saved.seed), saved.seed)
          else if (saved?.kind === 'character') load(decodeCharacter(saved.code))
          if(saved)applyAppearance(saved)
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
      applyAppearance(target)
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
          shareUrl(linkOf({ kind: 'team', codes: team.members.map(m => encodeCharacter($state.snapshot(m.character) as AvatarCharacter)), ...appearance }))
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
      <span class="logo" class:neutral={view==='botijo'} style:background={view==='botijo'?'#19191b':plain.colors.body}><i></i><i></i></span>
      <span>avatar<span class="brand-light">studio.</span></span>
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
    <main class="studio" style:--tint={tint}>
      <section class="stage" class:painted={render.mode === 'paint'}>
        <div class="stage-top">
          <div class="stage-title">
            <p class="eyebrow">ATELIER · COLLECTION</p>
            <h1 bind:this={stageTitle} tabindex="-1">{plain.name || 'Sans nom'}</h1>
            <p class="tag">{materialOf(render.mode).label} · {stateLabel(playing)}
              {#if editingId} · Dans l’équipe{/if}
            </p>
          </div>
          <div class="stage-tools">
            <button type="button" class="preset-trigger" aria-controls="atelier-panel" onclick={showModels}>Modèles</button>
          </div>
        </div>

        <div class="avatar-wrap">
          {#if valid.ok}
            <Avatar bind:this={avatar} character={plain} state={playing} {face} {followPointer} pixel={render.pixel} look={render.look} size="min(520px, 76vw)" label={plain.name} />
          {:else}
            <p class="problem">{valid.errors[0].path} : {valid.errors[0].message}</p>
          {/if}
        </div>

        <div class="stage-actions">
          <div class="toolbar">
            <button onclick={() => surprise()}><span aria-hidden="true">⤨</span> Surprise</button>
            <button class="primary" bind:this={exportTrigger} aria-haspopup="dialog" onclick={() => exportDialog?.showModal()}>Partager / exporter</button>
            <button onclick={saveToTeam} disabled={!valid.ok}>
              {editingId ? 'Mettre à jour l’équipe' : '+ Équipe'}
            </button>
          </div>
          {#if previousDraft}<button class="undo" type="button" onclick={restoreDraft}>↶ Revenir au perso précédent</button>{/if}
          <div class="stage-foot"><span> {#if seed !== null}TIRAGE #{seed.toString(36)}{:else}PERSONNALISÉ{/if}</span><span>{plain.body.nodes.length} parties · {render.mode==='pixel'?'pixels': 'SVG'}</span></div>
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
        <div class="panel-head">
          <div class="mobile-avatar"><img src={miniAvatar} alt="" width="44" height="44"/><div><b>{plain.name || 'Sans nom'}</b><small>{materialOf(render.mode).label} · {stateLabel(playing)}</small></div></div>
          <div class="panel-switch" role="group" aria-label="Outils de l’atelier">
            <button bind:this={modelsTab} aria-pressed={panelView === 'models'} onclick={() => (panelView = 'models')}>Modèles</button>
            <button aria-pressed={panelView === 'customize'} onclick={() => (panelView = 'customize')}>Design</button>
            <button aria-pressed={panelView === 'motion'} onclick={() => (panelView = 'motion')}>Animation</button>
          </div>
          <span class="panel-engine">01 / COLLECTION</span>
        </div>
        {#if panelView !== 'motion'}
          <div class="material-section">
            <MaterialPicker choices={materialTiles} selected={render.mode} onselect={setMaterial}/>
            <div class="material-note">
              <span>Une matière, tous les modèles.</span>
              {#if selectedPreset && render.mode!==originalMaterial}<button class="text-button" onclick={()=>setMaterial(originalMaterial)}>Matière d’origine</button>{/if}
            </div>
            {#if render.pixel}
              <details class="preview-settings">
                <summary>Réglages pixel</summary>
                <div class="preview-fields">
                  <label class="dock-field"><span>Résolution</span><select bind:value={render.pixelSettings.resolution}>{#each pixelResolutions as resolution (resolution)}<option value={resolution}>{resolution} px</option>{/each}</select></label>
                  <label class="dock-field"><span>Cadence</span><select bind:value={render.pixelSettings.fps}><option value={8}>8 i/s</option><option value={12}>12 i/s</option><option value={24}>24 i/s</option><option value={0}>Fluide</option></select></label>
                  <label class="toggle"><input type="checkbox" bind:checked={render.pixelSettings.shading}/> Ombrage</label>
                  <label class="toggle"><input type="checkbox" bind:checked={render.pixelSettings.outline}/> Contour</label>
                </div>
              </details>
            {/if}
          </div>
        {/if}
        {#if panelView === 'models'}
          <div class="models">
            <div class="library-heading">
              <div><h2>Petits persos <span>31</span></h2><p>Une silhouette, une personnalité.</p></div>
              <select aria-label="Collection" bind:value={collection}>
                <option value="all">Toutes les collections</option>
                {#each presetGroups as group}<option value={group.label}>{group.label}</option>{/each}
              </select>
            </div>
            {#each gallery as { label, tiles } (label)}
              <section class="model-group" aria-label={label}>
                <div class="group-heading"><h3>{label}</h3>
                {#if label === 'Formes gel'}<button class="text-button" onclick={() => surprise(true)}>Mélanger les formes</button>{/if}</div>
                <div class="preset-grid">
                  {#each tiles as { preset, image } (preset.id)}
                    <button class="preset-card" type="button" aria-pressed={selectedPreset === preset.id}
                      style:--swatch={preset.character.colors.body} title={preset.description}
                      onclick={() => choosePreset(preset)}>
                      <span class="preset-art" aria-hidden="true"><img src={image} alt="" loading="lazy" decoding="async" draggable="false"/></span>
                      <strong>{preset.character.name}</strong>
                    </button>
                  {/each}
                </div>
              </section>
            {/each}
          </div>
        {:else if panelView === 'customize'}
          <Inspector bind:character onedit={edited} />
        {:else}
          <div class="motion-panel">
            <h2>Donne-lui vie.</h2><p>Change l’état ou joue un geste sans changer le personnage.</p>
            <label class="dock-field"><span>État</span>
              <select bind:value={playing}>
                {#each stateGroups as group (group.label)}<optgroup label={stateLabels[group.label] ?? group.label}>{#each group.states as name (name)}<option value={name}>{stateLabel(name)}</option>{/each}</optgroup>{/each}
              </select>
            </label>
            <label class="dock-field"><span>Visage</span>
              <select value={face ?? ''} onchange={e => (face = e.currentTarget.value || null)}><option value="">Selon l’état</option>{#each faceNames as name (name)}<option value={name}>{name}</option>{/each}</select>
            </label>
            <label class="toggle"><input type="checkbox" bind:checked={followPointer}/> Suit le pointeur</label>
            <div class="gestures" role="group" aria-label="Gestes">
              {#each gestureNames as gesture (gesture)}<button onclick={() => avatar?.poke(gesture)}>{gestureLabels[gesture]}</button>{/each}
            </div>
          </div>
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
  @font-face { font-family: Gabarito; src: url('/fonts/gabarito-latin.woff2') format('woff2'); font-weight:400 900; font-display:swap; }
  :global(:root) {
    --ink:#19191b; --muted:#62625f; --line:#deddd6; --bg:#fcfbf7; --surface:#fcfbf7;
    --field:#f0efe9; --chip:#eeede7; --active-chip:#e6ead1; color-scheme:light;
  }
  :global(*, *::before, *::after){box-sizing:border-box}
  :global(body){margin:0;background:var(--bg);color:var(--ink);font-family:Gabarito,ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;}
  :global(button){color:inherit}
  :global(button:focus-visible),:global(select:focus-visible),:global(input:focus-visible){outline:3px solid var(--ink);outline-offset:3px}
  .app{min-height:100dvh;display:flex;flex-direction:column}
  .botijo-loading{padding:2rem;text-align:center;color:var(--muted)}
  .bar{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px clamp(18px,4vw,70px);background:#fcfbf7}
  .brand{display:flex;align-items:center;gap:9px;font-weight:850;font-size:1.55rem;letter-spacing:-.06em;white-space:nowrap;line-height:1}
  .brand-light{font-weight:550;letter-spacing:-.055em}
  .logo{width:30px;height:27px;border-radius:48% 53% 46% 49%;display:flex;align-items:center;justify-content:center;gap:4px;box-shadow:inset 0 2px 3px #ffffff90}
  .logo i{width:3.6px;height:6px;border-radius:50%;background:#19191b}.logo.neutral i{background:#fcfbf7}
  nav{display:flex;gap:1px;padding:4px;border-radius:99px;background:var(--chip)}
  nav button{font:inherit;font-weight:650;font-size:.94rem;padding:8px 18px;border:0;border-radius:99px;background:transparent;cursor:pointer;min-height:40px;white-space:nowrap}
  nav button[aria-pressed=true]{background:var(--ink);color:#fff}
  .count{display:inline-block;min-width:1.2rem;padding:0 .3rem;border-radius:99px;background:color-mix(in oklab,currentColor 18%,transparent);font-size:.75rem}
  .shared{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;margin:0 1.25rem .75rem;padding:.6rem 1rem;border-radius:20px;background:var(--surface);border:1px solid var(--line);font-size:.88rem}
  .shared-avatars{display:flex;gap:.25rem}
  .studio{--active-chip:color-mix(in oklab,var(--tint) 75%,#fcfbf7);background:var(--tint);display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);align-items:start;gap:clamp(22px,4vw,68px);padding:clamp(20px,3vw,48px) clamp(18px,4vw,70px) clamp(32px,5vw,72px);flex:1;min-width:0;}
  .stage{position:sticky;top:15px;min-width:0;display:grid;align-content:start;gap:10px;padding:8px 0 0;align-items:center}
  .stage-top{display:flex;justify-content:space-between;align-items:start;gap:12px}
  .stage-title{min-width:0}
  .eyebrow{margin:0 0 6px;font-size:.7rem;letter-spacing:.14em;font-weight:700;color:var(--muted)}
  h1{margin:0;font-size:clamp(2.4rem,5.4vw,5.2rem);line-height:.98;font-weight:850;letter-spacing:-.06em;overflow-wrap:anywhere}
  .tag{margin:10px 0 0;font-size:1.1rem;font-weight:550}
  .avatar-wrap{display:grid;place-items:center;min-height:clamp(320px,40vw,510px);padding:14px 0 0;min-width:0}
  .avatar-wrap :global(.avatar){width:min(520px,100%)!important;height:auto!important;aspect-ratio:1}
  .stage.painted .avatar-wrap{background:radial-gradient(ellipse at center,#fff9e555 0%,transparent 66%)}
  .problem{color:#b3261e;font-size:1rem}
  .stage-actions{display:grid;gap:10px;justify-items:center}
  .toolbar,.gestures{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px}
  .toolbar button{min-height:46px;font-size:.97rem;font-weight:680;white-space:nowrap;padding-inline:16px;background:color-mix(in oklab,#fff 71%,var(--tint));border:0;}
  .toolbar button.primary{background:var(--ink);color:white}
  .undo{border:0;background:transparent;color:var(--ink);font-size:.81rem;text-decoration:underline;text-underline-offset:3px;padding:5px}
  .stage-foot{width:100%;margin-top:8px;display:flex;justify-content:space-between;align-items:center;font-size:.72rem;color:var(--muted);letter-spacing:.055em;font-weight:600}
  .stage-tools{display:none}
  .panel{min-width:0;background:var(--surface);border-radius:clamp(26px,3.2vw,44px);padding:clamp(15px,2.4vw,32px);scroll-margin-top:12px;box-shadow:0 18px 48px -36px #2f2c2350;}
  .panel-head{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:20px}
  .panel-switch{display:flex;gap:0;padding:4px;border-radius:99px;background:var(--chip);width:fit-content}
  .panel-switch button{font-size:.99rem;font-weight:650;padding:8px clamp(10px,1.3vw,22px);min-height:40px;border:0;background:none;white-space:nowrap}
  .panel-switch button[aria-pressed=true]{background:var(--ink);color:#fff}
  .panel-engine{font-size:.72rem;color:var(--muted);font-weight:650;letter-spacing:.06em;white-space:nowrap;}
  .mobile-avatar{display:none}
  .material-section{padding:0 0 16px;border-bottom:1px solid var(--line)}
  .material-note{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:8px;font-size:.82rem;color:var(--muted)}
  button.text-button{font-size:.8rem;color:var(--ink);border:0;background:none;padding:4px;text-decoration:underline;text-underline-offset:3px}
  .models{display:grid;gap:16px;padding-top:18px}
  .library-heading{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}
  .library-heading h2{margin:0;font-size:1.33rem;letter-spacing:-.03em}
  .library-heading h2 span{font-size:.8rem;font-weight:500;letter-spacing:0;color:var(--muted)}
  .library-heading p{margin:3px 0 0;font-size:.86rem;color:var(--muted)}
  .library-heading select{max-width:100%;font-size:.86rem}
  .group-heading{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:7px}
  .group-heading h3{margin:0;font-weight:680;font-size:.93rem}
  .preset-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
  .preset-card{display:grid;gap:2px;min-width:0;padding:3px 3px 7px;text-align:center;font-size:.85rem;font-weight:600;background:var(--chip);border:1.5px solid transparent;border-radius:16px;box-shadow:none}
  .preset-card:hover,.preset-card[aria-pressed=true]{background:var(--active-chip)}
  .preset-card[aria-pressed=true]{border-color:var(--ink)}
  .preset-card strong{padding:0 .14rem;overflow-wrap:anywhere}
  .preset-art{display:grid;place-items:center;aspect-ratio:1.15;min-width:0;background:transparent;}
  .preset-art img{width:min(97%,114px);height:auto;display:block;object-fit:contain}
  .preview-fields,.export-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem}
  .dock-field{display:grid;min-width:0;gap:5px}
  .dock-field span,.export-note{font-size:.86rem;color:var(--muted)}
  .dock-field select{width:100%;min-width:0}
  .preview-settings{margin-top:8px}
  .preview-settings summary{display:list-item;list-style:revert;width:fit-content;border:0;background:none;color:var(--muted);padding:6px 0;cursor:pointer}
  .preview-fields{padding:8px 0 2px}
  .motion-panel{display:grid;gap:13px}
  .motion-panel h2{font-size:1.9rem;margin:0;letter-spacing:-.04em}
  .motion-panel p{color:var(--muted);margin:0 0 4px;font-size:.95rem}
  .motion-panel .gestures{justify-content:flex-start}
  button,summary,select{font:inherit;font-size:.88rem;padding:.55rem .95rem;border:1px solid var(--line);border-radius:99px;background:var(--surface);cursor:pointer}
  select{border-radius:12px;background:var(--field)}
  button:disabled{opacity:.45;cursor:default}
  .primary{background:var(--ink);color:#fff;border-color:var(--ink)}
  .toggle{display:flex;align-items:center;gap:.35rem;font-size:.9rem;color:var(--muted)}
  dialog{width:min(28rem,90vw);background:var(--surface);color:inherit;border:0;border-radius:28px;padding:1.4rem;white-space:normal;box-shadow:0 20px 70px #0002}
  dialog::backdrop{background:#0005}
  dialog h2{margin:0;font-size:1.3rem;letter-spacing:-.03em}
  dialog fieldset{display:grid;gap:.75rem;border:0;padding:0;margin:1rem 0}
  dialog label{display:flex;align-items:center;justify-content:space-between}
  .dialog-heading{display:flex;justify-content:space-between;align-items:start;gap:.5rem}
  .export-dialog legend{font-weight:650;font-size:1rem;margin-bottom:.45rem}
  .export-grid button{min-height:2.65rem;line-height:1.15}
  dialog .export-background{gap:.4rem;flex-wrap:wrap;font-size:.85rem}
  .export-note{margin:0}
  .animation-actions{display:flex;flex-wrap:wrap;gap:.5rem}
  .team-main{padding:24px clamp(18px,4vw,70px);flex:1;background:#e8e7dd}
  .team-main :global(.team){border-radius:34px;background:var(--surface);border:0}
  .toast{position:fixed;bottom:1.25rem;left:50%;transform:translateX(-50%);padding:.6rem 1rem;border-radius:99px;background:var(--ink);color:white;font-size:.9rem;max-width:calc(100% - 24px);z-index:20}
  @media(min-width:1500px){.studio{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);padding-inline:max(4vw,calc((100vw - 1430px)/2))}}
  @media(max-width:900px){
    .bar{flex-wrap:wrap;padding:12px 16px;gap:8px}
    nav button{font-size:.85rem;padding:7px 12px;min-height:38px}
    .studio{grid-template-columns:minmax(0,1fr);gap:16px;padding:16px 12px 28px}
    .stage{position:static;padding:4px 8px;gap:4px}
    h1{font-size:clamp(2.1rem,9vw,3.6rem)}
    .tag{font-size:.93rem;margin:4px 0 0}
    .stage-tools{display:block}
    .preset-trigger{font-weight:650;background:#fff9;border:0}
    .avatar-wrap{min-height:0;padding:4px 0}
    .avatar-wrap :global(.avatar){width:min(50vw,250px)!important;height:min(50vw,250px)!important}
    .toolbar{gap:6px}
    .toolbar button{font-size:.84rem;min-height:42px;padding-inline:12px}
    .stage-foot{margin:0}
    .panel{padding:13px;scroll-margin-top:8px}
    .panel-head{position:sticky;top:0;z-index:5;display:flex;flex-direction:column;align-items:flex-start;gap:7px;background:var(--surface);padding:8px 0 10px;margin-bottom:11px;border-bottom:1px solid var(--line)}
    .mobile-avatar{display:flex;align-items:center;gap:7px;min-width:0}
    .mobile-avatar div{display:grid;line-height:1.1}
    .mobile-avatar img{object-fit:contain}
    .mobile-avatar small{font-size:.72rem;color:var(--muted)}
    .panel-engine{display:none}
    .panel-switch{width:100%}
    .panel-switch button{flex:1;font-size:.92rem;padding:7px 8px}
    .preset-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
    .material-note{font-size:.78rem}
  }
  @media(max-width:400px){.brand{font-size:1.35rem}.bar{justify-content:center}.bar nav{width:100%;justify-content:center}.bar nav button{flex:1}.toolbar button{padding-inline:11px}.preset-card{font-size:.78rem}}
</style>
