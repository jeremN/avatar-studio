<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { CATALOG, COLORS, botijoDataUri, poseOf, type BotijoOptions, type Tint } from 'botijo'
  import StyledBotijo from './StyledBotijo.svelte'
  import { renderStyledBotijo, styledBotijoUri, styleBotijoSvg, hasStudioFilter } from './styled'
  import MaterialPicker from '../ui/MaterialPicker.svelte'
  import { materials, materialForFinish, materialOf, baseBotijoFinish, type Material } from '../materials'
  import { createMeter, type Meter } from 'botijo/audio'
  import { download, svgToPng } from '#lib/exporting.js'
  import { createDraft, readDraft, encodeDraft, optionsOf, resolvedColor, hexColor, resolvedShape, resolvedEyes,
    finishes, shapes, states, gestures, badges, corners, snippet, type Draft, type Framework } from './model'
  import { recordInWorker } from './record'
  import { restoreWorkshopDraft, saveWorkshopDraft, LOCAL_DRAFT_KEY } from './workshop-draft'
  import Sculptor from './Sculptor.svelte'
  import DemoLab from './DemoLab.svelte'

  let draft=$state<Draft>(createDraft())
  let source=$state<'local'|'shared'>('local')
  let ready=$state(false)
  let tab=$state<'design'|'motion'|'sculpt'|'code'|'uses'>('design')
  let bot:StyledBotijo|undefined=$state()
  let note=$state('')
  let exporting=$state(false)
  let framework=$state<Framework>('svelte')
  let dark=$state(false)
  let fileInput=$state<HTMLInputElement>()
  let micState=$state<'off'|'pending'|'on'>('off')
  let meter:Meter|undefined=$state.raw()
  let stream:MediaStream|undefined
  let micToken=0
  let timer:ReturnType<typeof setTimeout>
  const plain=$derived($state.snapshot(draft) as Draft)
  const opts=$derived(optionsOf(plain))
  const liveOptions=$derived({...opts,level:micState==='on'&&meter?meter.level:draft.level} satisfies BotijoOptions)
  const filename=$derived(draft.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'botijo')
  const shareUrl=()=>location.origin+location.pathname+encodeDraft(plain)
  const swatchTint=$derived(`color-mix(in oklab, ${hexColor(resolvedColor(draft))} 46%, #fcfbf7)`)
  // The silhouette/eye selectors are neutral specimens. Selecting another
  // material, state, gesture or voice level must not rebuild all 35 images.
  // The material row itself shows the actual current character in all looks.
  const specimenKey=$derived(JSON.stringify({name:draft.name,shape:draft.shape,eyes:draft.eyes,color:draft.color,second:draft.second,sculpt:$state.snapshot(draft.sculpt)}))
  const thumbOpts=$derived({...optionsOf({...createDraft(), ...JSON.parse(specimenKey), finish:'matte'}),state:'idle',size:64,animate:false,shadow:false,badge:'none',level:0} satisfies BotijoOptions)
  const shapeThumbs=$derived(tab==='design'?CATALOG.shape.map(shape=>({shape,url:botijoDataUri({...thumbOpts,shape})})):[])
  const finishThumbs=$derived(tab==='design'?materials.map(m=>({...m,src:styledBotijoUri({...thumbOpts,finish:baseBotijoFinish(m.botijo)},m.botijo)})):[])
  const eyesThumbs=$derived(tab==='design'?CATALOG.eyes.map(eyes=>({eyes,url:botijoDataUri({...thumbOpts,eyes})})):[])
  const pickMaterial=(id:Material)=>{draft.finish=materialOf(id).botijo}
  const miniAvatar=$derived(styledBotijoUri({...thumbOpts,size:52,finish:baseBotijoFinish(draft.finish)},draft.finish))
  const miniSizes=$derived([32,48,64].map(size=>({size,url:styledBotijoUri({...opts,size,animate:false},draft.finish)})))
  const say=(text:string)=>{note=text;clearTimeout(timer);timer=setTimeout(()=>note='',4500)}
  // Access to localStorage itself can also throw in a restricted browser.
  const storage={
    getItem:(key:string)=>localStorage.getItem(key),
    setItem:(key:string,value:string)=>localStorage.setItem(key,value),
  }
  function restore(){
    const next=restoreWorkshopDraft(location.hash,storage)
    source=next.source
    draft=next.draft
    if(next.warning)say(next.warning)
  }
  function returnToWorkshop(){
    history.replaceState(history.state,'','#botijo')
    restore()
  }
  function adoptShare(){
    try{
      if(storage.getItem(LOCAL_DRAFT_KEY)&&!window.confirm('Remplacer ton brouillon local par cet avatar ?'))return
    }catch{/* Storage is optional; save below reports failure. */}
    if(!saveWorkshopDraft({draft:plain,source:'local'},storage)){
      say('Enregistrement impossible. Exporte le JSON pour conserver cet avatar.')
      return
    }
    history.replaceState(history.state,'','#botijo')
    source='local'
    say('Avatar enregistré dans ton atelier.')
  }
  onMount(()=>{restore();ready=true;window.addEventListener('hashchange',restore);return()=>window.removeEventListener('hashchange',restore)})
  $effect(()=>{if(ready)saveWorkshopDraft({draft:plain,source},storage)})
  onDestroy(()=>{stopMic();clearTimeout(timer)})

  function auto(){draft.shape='auto';draft.color='auto';draft.second='';draft.eyes='auto'}
  function shuffle(){const names=['Alba','Aloé','Biscuit','Brume','Cobalt','Dune','Écho','Flocon','Ginkgo','Halo','Iris','Jaspe','Kumo','Litchi','Milo','Nébule','Ocre','Pistache','Quartz','Rêve','Silex','Taro','Umbra','Yuzu'];draft.name=names[Math.floor(Math.random()*names.length)]+' '+Math.floor(Math.random()*1000);auto();draft.state='idle'}
  function colorChoice(c:Tint){draft.color=c}
  async function copy(text:string){try{await navigator.clipboard.writeText(text);say('Copié.')}catch{say('Copie indisponible : sélectionne le texte pour le copier.')}}
  async function save(kind:'svg'|'animated'|'png'|'config'|'pose'){
    if(exporting)return
    exporting=true
    // Keep an immutable snapshot across the async yield.
    const options={...opts,size:512}
    const snapshot=structuredClone(plain),name=filename
    try{
      await new Promise(resolve=>setTimeout(resolve,0))
      if(kind==='svg')download(name+'.svg',renderStyledBotijo(options,snapshot.finish),'image/svg+xml')
      if(kind==='animated')download(name+'-anime.svg',styleBotijoSvg(await recordInWorker({...options,animate:true}),snapshot.finish),'image/svg+xml')
      if(kind==='png')download(name+'.png',await svgToPng(renderStyledBotijo({...options,size:1024},snapshot.finish),1024),'image/png')
      if(kind==='config')download(name+'.botijo.json',JSON.stringify(snapshot,null,2))
      if(kind==='pose')download(name+'.pose.json',JSON.stringify({...poseOf(options),...(hasStudioFilter(snapshot.finish)?{studioFinish:snapshot.finish}:{})},null,2))
      say('Export prêt.')
    }catch(e){say(e instanceof Error?e.message:'Export impossible.')}finally{exporting=false}
  }
  async function importDraft(file?:File){
    if(!file)return
    try{if(file.size>65536)throw Error('Fichier trop volumineux.');draft=readDraft(JSON.parse(await file.text()));say('Botijo importé.')}
    catch(e){say(e instanceof Error?e.message:'Import impossible.')}
  }
  function stopMic(){
    micToken++;meter?.stop();meter=undefined;stream?.getTracks().forEach(t=>t.stop());stream=undefined;micState='off'
  }
  async function startMic(){
    if(micState!=='off')return
    const token=++micToken;micState='pending'
    try {
      if(!navigator.mediaDevices?.getUserMedia)throw Error('Le microphone exige HTTPS et un navigateur compatible.')
      const media=await navigator.mediaDevices.getUserMedia({audio:true})
      if(token!==micToken){media.getTracks().forEach(t=>t.stop());return}
      stream=media;meter=createMeter(media);micState='on';draft.state='listening';say('Micro actif, analyse locale du volume uniquement.')
    }catch(e){if(token===micToken){stopMic();say(e instanceof Error?e.message:'Microphone indisponible.')}}
  }
  let controls=$state<HTMLElement>()
  function changeTab(next:typeof tab){tab=next;if(next==='sculpt')draft.shape='custom';if(next!=='motion'&&micState!=='off')stopMic()}
  function showExports(){changeTab('code');if(window.innerWidth<=850)controls?.scrollIntoView({block:'start'})}
  const tabs=[['design','Design'],['motion','Animation'],['sculpt','Sculpture'],['code','Intégration'],['uses','Situations']] as const
  let gazeTarget=$state<HTMLButtonElement>()
</script>

<section class="botijo-workshop" aria-label="Atelier Botijo" style:--tint={swatchTint}>
  {#if source==='shared'}
    <aside class="share-notice" aria-label="Avatar partagé">
      <div><b>Avatar partagé</b><p>Modifie-le et exporte-le librement. Ton brouillon local reste intact tant que tu ne gardes pas cet avatar.</p></div>
      <div class="share-actions"><button onclick={returnToWorkshop}>Mon atelier</button><button class="primary" onclick={adoptShare}>Garder cet avatar</button></div>
    </aside>
  {/if}
  <div class="work-area">
    <section class="preview-card" aria-label="Aperçu de l’avatar">
      <div class="preview-top">
        <div class="preview-title"><p class="eyebrow">ATELIER · FORMES LIBRES</p><h1>{draft.name||'Sans nom'}</h1><p>{draft.shape==='custom'?'Forme libre':shapes[resolvedShape(draft) as keyof typeof shapes]} · {finishes[draft.finish]}</p></div>
        <div class="theme-switch" role="group" aria-label="Fond de prévisualisation">
          <button title="Fond clair" aria-label="Fond clair" aria-pressed={!dark} onclick={()=>dark=false}>☀</button>
          <button title="Fond sombre" aria-label="Fond sombre" aria-pressed={dark} onclick={()=>dark=true}>☾</button>
        </div>
      </div>
      <div class:dark class="stage">
        <StyledBotijo studioFinish={draft.finish} bind:this={bot} {...liveOptions} size="100%" class="hero-bot"/>
        <div class="stage-caption"><span class="dot"></span>{states[draft.state]}</div>
      </div>
      <div class="preview-actions">
        <button class="primary" onclick={shuffle}>Surprise</button>
        <button onclick={()=>{void copy(shareUrl())}}>Partager</button>
        <button onclick={showExports}>Exporter</button>
      </div>
      <div class="mini-strip" aria-label="Aperçu aux tailles d’interface">
        {#each miniSizes as {size,url}}<div><img src={url} alt="" width={size} height={size} decoding="async"/><small>{size} px</small></div>{/each}
        <div class="identity"><b>Un petit monde vivant.</b><a class="source" href="https://github.com/zamarrowski/botijo" target="_blank" rel="noreferrer">Moteur Botijo · MIT ↗</a></div>
      </div>
    </section>
    <section class="controls" bind:this={controls} aria-label="Personnalisation Botijo">
      <div class="control-head">
        <div class="mobile-avatar"><img src={miniAvatar} alt="" width="44" height="44"/><div><b>{draft.name||'Botijo'}</b><small>{finishes[draft.finish]} · {states[draft.state]}</small></div></div>
        <div class="tabs" role="group" aria-label="Outils Botijo">
          {#each tabs as [key,label]}<button aria-pressed={tab===key} onclick={()=>changeTab(key)}>{label}</button>{/each}
        </div>
      </div>
      {#if tab==='design'}
        <fieldset class="finish-field"><MaterialPicker choices={finishThumbs} selected={materialForFinish(draft.finish).id} onselect={pickMaterial}/></fieldset>
        <fieldset><legend>Identité</legend><div class="inline"><label class="sr" for="bot-name">Nom du botijo</label><input id="bot-name" maxlength="80" bind:value={draft.name} placeholder="Donne-lui un nom"/><button onclick={auto}>Par le nom</button></div><p class="hint">Le même nom donne les mêmes traits. Personnalise ensuite chaque élément.</p></fieldset>
        <fieldset><legend>Silhouette <span>{draft.shape==='custom'?'Forme libre':shapes[resolvedShape(draft) as keyof typeof shapes]}</span></legend>
          <div class="shape-grid">{#each shapeThumbs as {shape,url}}<button title={shapes[shape]} aria-label={shapes[shape]} aria-pressed={resolvedShape(draft)===shape} onclick={()=>draft.shape=shape}><img src={url} alt="" decoding="async" loading="lazy"/><small>{shapes[shape]}</small></button>{/each}</div>
          <button class="subtle" onclick={()=>{draft.shape='custom';changeTab('sculpt')}}>Sculpter ma propre forme</button>
        </fieldset>
        <fieldset><legend>Yeux <span>{resolvedEyes(draft)}</span></legend><div class="eyes-grid">{#each eyesThumbs as {eyes,url}}<button aria-label={'Yeux '+eyes} title={eyes} aria-pressed={resolvedEyes(draft)===eyes} onclick={()=>draft.eyes=eyes}><img src={url} alt="" decoding="async" loading="lazy"/></button>{/each}</div></fieldset>
        <fieldset><legend>Couleurs <span>16 + personnalisées</span></legend>
          <div class="palette">{#each CATALOG.color as c}<button style:background={COLORS[c]} aria-label={'Couleur '+c} title={c} aria-pressed={resolvedColor(draft)===c} onclick={()=>colorChoice(c)}></button>{/each}
            <label class="custom-color" title="Couleur personnalisée"><span>+</span><input aria-label="Couleur personnalisée" type="color" value={hexColor(resolvedColor(draft))} oninput={e=>draft.color=e.currentTarget.value as Tint}/></label>
          </div>
          <label class="toggle"><input type="checkbox" checked={!!draft.second} onchange={e=>draft.second=e.currentTarget.checked?'lilac':''}/> Deuxième couleur</label>
          {#if draft.second}<div class="palette" aria-label="Seconde palette">{#each CATALOG.color as c}<button style:background={COLORS[c]} aria-label={'Deuxième couleur '+c} title={c} aria-pressed={draft.second===c} onclick={()=>draft.second=c}></button>{/each}<label class="custom-color"><span>+</span><input type="color" aria-label="Deuxième couleur personnalisée" value={hexColor(draft.second)} oninput={e=>draft.second=e.currentTarget.value as Tint}/></label></div>{/if}
        </fieldset>

      {:else if tab==='motion'}
        <fieldset><legend>État <span>25</span></legend><div class="state-grid">{#each CATALOG.state as state}<button aria-pressed={draft.state===state} onclick={()=>draft.state=state}>{states[state]}</button>{/each}</div></fieldset>
        <fieldset><legend>Gestes <span>9</span></legend><div class="state-grid">{#each CATALOG.gesture as gesture}<button onclick={()=>bot?.play(gesture)}>{gestures[gesture]}</button>{/each}</div><p class="hint">Le geste se joue par-dessus l’état et le bot reprend sa pose.</p></fieldset>
        <fieldset><legend>À l’écran</legend>
          <label class="field">Animation<select bind:value={draft.animate}><option value="always">Toujours</option><option value="hover">Au survol</option><option value="never">Immobile</option></select></label>
          <label class="field">Vitesse <output>{draft.speed.toFixed(2)}×</output><input aria-label="Vitesse d’animation" type="range" min=".25" max="2" step=".05" bind:value={draft.speed}/></label>
          <label class="toggle"><input type="checkbox" bind:checked={draft.follow}/> Suivre le pointeur</label><label class="toggle"><input type="checkbox" bind:checked={draft.interactive}/> Réagir au toucher</label><label class="toggle"><input type="checkbox" bind:checked={draft.shadow}/> Ombre douce</label>
          <div class="inline"><button bind:this={gazeTarget} onclick={()=>bot?.lookAt(gazeTarget??null)}>Regarde ici</button><button onclick={()=>bot?.lookAt(null)}>Libérer le regard</button></div>
        </fieldset>
        <fieldset><legend>Badge</legend><div class="two"><label class="field">Symbole<select bind:value={draft.badge}>{#each ['auto',...CATALOG.badge] as badge}<option value={badge}>{badges[badge as keyof typeof badges]}</option>{/each}</select></label><label class="field">Position<select bind:value={draft.badgeCorner}>{#each CATALOG.badgeCorner as corner}<option value={corner}>{corners[corner]}</option>{/each}</select></label></div><label class="field">Couleur du badge<input type="color" value={hexColor(draft.badgeColor)} oninput={e=>draft.badgeColor=e.currentTarget.value as Tint}/></label></fieldset>
        <fieldset><legend>Voix</legend><p class="hint">Simule l’intensité sonore ou autorise ton micro : rien n’est transmis ni enregistré.</p>
          <label class="field">Volume de simulation <output>{Math.round(draft.level*100)}%</output><input aria-label="Volume de simulation" type="range" min="0" max="1" step=".01" bind:value={draft.level} disabled={micState==='on'} oninput={()=>{if(draft.state!=='listening')draft.state='speaking'}}/></label>
          {#if micState==='off'}<button onclick={startMic}>Activer mon microphone</button>{:else}<button onclick={stopMic}>{micState==='pending'?'Annuler':'Couper le microphone'}</button>{/if}
        </fieldset>
      {:else if tab==='sculpt'}
        <fieldset><legend>Forme libre</legend><Sculptor bind:sculpt={draft.sculpt} onapply={()=>draft.shape='custom'}/></fieldset>
      {:else if tab==='code'}
        <fieldset><legend>Exporter</legend><div class="export-grid">
          <button disabled={exporting} onclick={()=>save('svg')}>SVG fixe</button><button disabled={exporting} onclick={()=>save('animated')}>SVG animé</button><button disabled={exporting} onclick={()=>save('png')}>PNG transparent</button>
          <button disabled={exporting} onclick={()=>save('config')}>JSON modifiable</button><button disabled={exporting} onclick={()=>save('pose')}>JSON de pose</button><button onclick={()=>fileInput?.click()}>Importer JSON</button>
          <input type="file" accept=".json,application/json" bind:this={fileInput} hidden onchange={e=>{void importDraft(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/>
        </div><p class="hint">{exporting?'Calcul de l’export…':'Le SVG animé boucle sans JavaScript et respecte les préférences de mouvement réduit.'}</p></fieldset>
        <fieldset><legend>Intégrer dans une app</legend><p class="hint"><code>npm i botijo@0.4.0</code></p>{#if hasStudioFilter(draft.finish)}<p class="hint">Le code inclut le filtre SVG Avatar Studio pour conserver cette matière.</p>{/if}
          <label class="field">Framework<select bind:value={framework}><option value="svelte">Svelte</option><option value="react">React</option><option value="vue">Vue</option><option value="solid">Solid</option><option value="preact">Preact</option><option value="vanilla">JavaScript</option><option value="server">Route serveur SVG</option></select></label>
          <pre>{snippet(plain,framework)}</pre>
          <button onclick={()=>copy(snippet(plain,framework))}>Copier le code</button>
        </fieldset>
        <fieldset><legend>Partager cette identité</legend><button onclick={()=>copy(shareUrl())}>Copier le lien exact</button><p class="hint">Le lien ouvre cette configuration dans Avatar Studio. Une URL SVG dynamique nécessite ton propre serveur.</p></fieldset>
      {:else}
        <fieldset><legend>En contexte</legend><p class="hint">Sept mini scénarios interactifs, sans connexion ni envoi de données.</p><DemoLab options={opts} studioFinish={draft.finish}/></fieldset>
      {/if}
    </section>
  </div>
  {#if note}<div class="notification" role="status">{note}</div>{/if}
</section>
<style>
  .botijo-workshop{--active-chip:color-mix(in oklab,var(--tint) 75%,#fcfbf7);background:var(--tint);padding:clamp(20px,3vw,48px) clamp(18px,4vw,70px) clamp(32px,5vw,72px);flex:1;min-width:0;width:100%}
  .eyebrow{font-size:.7rem;font-weight:700;letter-spacing:.14em;color:var(--muted);margin:0 0 7px}
  h1{font-size:clamp(2.4rem,5.4vw,5.2rem);line-height:.98;letter-spacing:-.06em;font-weight:850;margin:0;overflow-wrap:anywhere}
  .source{font-size:.8rem;color:var(--muted);text-decoration:underline;text-underline-offset:3px}
  .share-notice{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;margin:0 0 16px;background:var(--surface);border:1px solid var(--line);border-radius:20px}
  .share-notice b{font-size:.92rem}.share-notice p{font-size:.85rem;line-height:1.45;margin:3px 0 0}.share-actions{display:flex;gap:6px;flex-shrink:0}
  @media(max-width:600px){.share-notice{align-items:flex-start;flex-direction:column}.share-actions{width:100%}.share-actions button{flex:1}}
  .work-area{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);align-items:start;gap:clamp(22px,4vw,68px)}
  .preview-card{position:sticky;top:15px;min-width:0;padding:5px 0 0}
  .preview-top{display:flex;justify-content:space-between;align-items:start;margin-bottom:8px;gap:8px}.preview-title{min-width:0}
  .preview-top p:not(.eyebrow){font-size:1.05rem;margin:9px 0 0;color:var(--ink)}
  button{font:inherit;font-weight:600;font-size:.88rem;padding:9px 14px;border:1px solid var(--line);background:var(--surface);border-radius:99px;cursor:pointer;min-height:40px;touch-action:manipulation}
  button:disabled{opacity:.5;cursor:default}
  button:hover:not(:disabled){background:var(--active-chip)}
  button[aria-pressed=true]:not(.palette button){background:var(--active-chip);border-color:var(--ink);box-shadow:inset 0 0 0 .4px var(--ink)}
  button.primary{background:var(--ink);color:#fff;border-color:var(--ink)}
  button.primary:hover:not(:disabled){background:#353537}
  .theme-switch{display:flex;gap:4px}
  .theme-switch button{width:40px;padding:0;background:#fff8;border:1px solid transparent}
  .stage{height:clamp(320px,40vw,510px);display:flex;align-items:center;justify-content:center;position:relative;background:transparent;border-radius:28px;overflow:clip;transition:background .2s}
  .stage.dark{background:radial-gradient(ellipse at 50% 45%,#353b50,#181d2b 82%);color:white}
  .stage :global(svg.hero-bot){display:block;width:min(97%,520px)!important;height:auto!important;max-height:90%}
  .stage-caption{position:absolute;left:8px;bottom:8px;background:#ffffffa8;padding:6px 12px;border-radius:99px;color:#333137;font-size:.79rem;line-height:1.1}
  .dot{display:inline-block;width:7px;height:7px;border-radius:100%;margin-right:5px;background:#6c9370}
  .preview-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:15px 0}
  .preview-actions button:not(.primary){background:#ffffffa6;border:0}
  .preview-actions button{font-size:.98rem;min-height:46px;padding-inline:17px}
  .mini-strip{display:flex;align-items:center;gap:16px;border-top:1px solid color-mix(in oklab,var(--ink) 13%,transparent);padding-top:10px}
  .mini-strip>div{display:grid;justify-items:center;min-height:64px;align-content:center;gap:2px;position:relative}.mini-strip small{font-size:.7rem;color:var(--muted)}
  .mini-strip .identity{margin-inline-start:auto;justify-items:end;font-size:.85rem}
  .controls{background:var(--surface);min-width:0;border-radius:clamp(26px,3.2vw,44px);padding:clamp(15px,2.4vw,32px);box-shadow:0 18px 48px -36px #2f2c2350;scroll-margin-top:12px}
  .mobile-avatar{display:none}
  .tabs{display:flex;flex-wrap:wrap;gap:0;background:var(--chip);border-radius:24px;padding:4px;margin-bottom:12px;width:fit-content;max-width:100%}
  .tabs button{padding:8px clamp(8px,1vw,16px);border:0;background:transparent;min-height:39px;font-size:.95rem;white-space:nowrap;box-shadow:none}
  .tabs button[aria-pressed=true]{background:var(--ink)!important;color:#fff;box-shadow:none!important}
  fieldset{margin:0;padding:13px 0 16px;border:0;border-bottom:1px solid var(--line);min-width:0}
  fieldset:last-child{border-bottom:0}
  .finish-field{padding-top:2px}
  legend{font-size:1rem;font-weight:680;letter-spacing:-.01em;width:100%;padding:0}
  legend span{font-size:.88rem;color:var(--muted);font-weight:480;margin-left:6px}
  .inline,.two{display:flex;gap:8px;align-items:center}.inline input{flex:1;min-width:0}
  .two>label{flex:1;min-width:0}.hint{font-size:.86rem;color:var(--muted);line-height:1.45;margin:8px 0}
  input:not([type=checkbox],[type=range],[type=color],[type=file]),select{border:1px solid var(--line);border-radius:12px;padding:9px;background:var(--field);font:inherit;font-size:.93rem;min-width:0;width:100%;color:var(--ink)}
  .shape-grid,.eyes-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
  .shape-grid{grid-template-columns:repeat(9,minmax(0,1fr))}
  .shape-grid button,.eyes-grid button{padding:3px 2px 6px;min-width:0;display:grid;justify-items:center;align-content:center;background:var(--chip);border:1.5px solid transparent;border-radius:14px}
  .shape-grid img,.eyes-grid img{display:block;width:100%;height:auto;max-width:72px;aspect-ratio:1;object-fit:contain}
  .shape-grid small{font-size:.66rem;overflow-wrap:anywhere;line-height:1.1}.subtle{margin-top:8px;width:100%;background:var(--field)}
  .palette{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px;align-items:center}
  .palette button,.custom-color{width:30px;height:30px;min-height:30px;padding:0;border:1px solid #0001;border-radius:50%;position:relative}
  .palette button[aria-pressed=true]{outline:2px solid var(--ink);outline-offset:2px}
  .custom-color{display:grid;place-items:center;border:1px dashed #aaa;overflow:hidden;cursor:pointer;background:conic-gradient(#ff6a69,#ffed35,#62eea9,#55baff,#9761ff,#ff6a69)}
  .custom-color span{background:var(--surface);display:grid;place-items:center;border-radius:50%;width:19px;height:19px;font-size:.9rem}
  .custom-color input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
  .state-grid,.export-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  .state-grid button,.export-grid button{padding:7px 5px;line-height:1.15;border-radius:14px}
  .field{display:block;font-size:.9rem;margin:8px 0 13px}.field select,.field input[type=range]{display:block;width:100%;margin-top:5px}.field output{float:right}
  input[type=range],input[type=checkbox]{accent-color:#36363a}.toggle{display:flex;align-items:center;gap:6px;font-size:.9rem;margin:7px 0 10px}.field input[type=color]{display:block;width:44px;height:32px;margin-top:5px;border:0;background:none}
  pre{font:11.5px/1.5 ui-monospace,monospace;background:#202332;color:#dfe3f3;border-radius:12px;padding:12px;max-height:260px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
  .notification{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--ink);color:white;padding:12px 17px;border-radius:99px;font-size:.9rem;z-index:20;max-width:calc(100% - 24px)}
  .sr{position:absolute;clip:rect(0,0,0,0);width:1px;height:1px;overflow:hidden}
  @media(min-width:1500px){.botijo-workshop{padding-inline:max(4vw,calc((100vw - 1430px)/2))}}
  @media(max-width:1100px){.shape-grid{grid-template-columns:repeat(6,minmax(0,1fr))}}
  @media(max-width:900px){
    .botijo-workshop{padding:16px 12px 28px}
    .work-area{grid-template-columns:minmax(0,1fr);gap:14px}
    .preview-card{position:static;padding:0 8px}
    h1{font-size:clamp(2.1rem,9vw,3.6rem)}
    .stage{height:min(50vw,250px);min-height:165px;border-radius:20px}
    .stage :global(svg.hero-bot){width:min(55%,250px)!important;max-height:98%}
    .preview-actions{margin:8px 0}.preview-actions button{font-size:.84rem;min-height:42px}
    .mini-strip{gap:10px;padding-top:4px}.mini-strip>div{min-height:56px}
    .controls{padding:13px}
    .control-head{position:sticky;top:0;z-index:5;background:var(--surface);padding:8px 0 10px;border-bottom:1px solid var(--line)}
    .mobile-avatar{display:flex;align-items:center;gap:7px;margin-bottom:7px}.mobile-avatar img{object-fit:contain}.mobile-avatar div{display:grid;line-height:1.15}.mobile-avatar b{font-size:.89rem}.mobile-avatar small{font-size:.72rem;color:var(--muted)}
    .tabs{width:100%;margin-bottom:0;flex-wrap:nowrap;overflow-x:auto;border-radius:99px}.tabs button{flex:1;font-size:.85rem;padding:7px 6px;}
    .shape-grid small{font-size:.65rem}
  }
  @media(max-width:400px){h1{font-size:2.1rem}.tabs button{font-size:.78rem;padding-inline:4px}.mini-strip .identity{display:none}}
</style>
