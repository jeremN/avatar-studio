<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { CATALOG, COLORS, botijoDataUri, renderBotijo, poseOf, type BotijoOptions, type Tint } from 'botijo'
  import { Botijo } from 'botijo/svelte'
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
  let bot:Botijo|undefined=$state()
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
  const shapeThumbs=CATALOG.shape.map(shape=>({shape,url:botijoDataUri({shape,name:'atelier',color:'lilac',eyes:'pill',finish:'matte',size:80})}))
  const finishThumbs=CATALOG.finish.map(finish=>({finish,url:botijoDataUri({shape:'pebble',name:'matiere',color:['grape','sky'],eyes:'pill',finish,size:96,shadow:true})}))
  const eyesThumbs=CATALOG.eyes.map(eyes=>({eyes,url:botijoDataUri({shape:'circle',name:'yeux',color:'milk',eyes,finish:'flat',size:64})}))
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
  function shuffle(){const names=['Alba','Aloé','Biscuit','Brume','Cobalt','Dune','Écho','Flocon','Ginkgo','Halo','Iris','Jaspe','Kumo','Litchi','Milo','Nébule','Ocre','Pistache','Quartz','Rêve','Silex','Taro','Umbra','Yuzu'];draft.name=names[Math.floor(Math.random()*names.length)]+' '+Math.floor(Math.random()*1000);auto();draft.finish=CATALOG.finish[Math.floor(Math.random()*CATALOG.finish.length)];draft.state='idle'}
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
      if(kind==='svg')download(name+'.svg',renderBotijo(options),'image/svg+xml')
      if(kind==='animated')download(name+'-anime.svg',await recordInWorker({...options,animate:true}),'image/svg+xml')
      if(kind==='png')download(name+'.png',await svgToPng(renderBotijo({...options,size:1024}),1024),'image/png')
      if(kind==='config')download(name+'.botijo.json',JSON.stringify(snapshot,null,2))
      if(kind==='pose')download(name+'.pose.json',JSON.stringify(poseOf(options),null,2))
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

<section class="botijo-workshop" aria-label="Atelier Botijo">
  <div class="intro">
    <div><p class="eyebrow">AVATAR STUDIO / FORMES LIBRES</p><h1>Un petit monde vivant.</h1><p>Une silhouette, deux yeux, une infinité de personnalités.</p></div>
    <a class="source" href="https://github.com/zamarrowski/botijo" target="_blank" rel="noreferrer">Moteur Botijo · MIT</a>
  </div>
  {#if source==='shared'}
    <aside class="share-notice" aria-label="Avatar partagé">
      <div><b>Avatar partagé</b><p>Modifie-le et exporte-le librement. Ton brouillon local reste intact tant que tu ne gardes pas cet avatar.</p></div>
      <div class="share-actions"><button onclick={returnToWorkshop}>Mon atelier</button><button class="primary" onclick={adoptShare}>Garder cet avatar</button></div>
    </aside>
  {/if}
  <div class="work-area">
    <section class="preview-card" aria-label="Aperçu de l’avatar">
      <div class="preview-top">
        <div><h2>{draft.name||'Sans nom'}</h2><p>{draft.shape==='custom'?'Forme libre':shapes[resolvedShape(draft) as keyof typeof shapes]} · {finishes[draft.finish]}</p></div>
        <div class="theme-switch" role="group" aria-label="Fond de prévisualisation">
          <button title="Fond clair" aria-label="Fond clair" aria-pressed={!dark} onclick={()=>dark=false}>☀</button>
          <button title="Fond sombre" aria-label="Fond sombre" aria-pressed={dark} onclick={()=>dark=true}>☾</button>
        </div>
      </div>
      <div class:dark class="stage">
        <Botijo bind:this={bot} {...liveOptions} size="min(100%, 300px)" class="hero-bot"/>
        <div class="stage-caption"><span class="dot"></span>{states[draft.state]}</div>
      </div>
      <div class="preview-actions">
        <button class="primary" onclick={shuffle}>Surprise</button>
        <button onclick={()=>{void copy(shareUrl())}}>Partager</button>
        <button onclick={showExports}>Exporter</button>
      </div>
      <div class="mini-strip" aria-label="Aperçu aux tailles d’interface">
        {#each [32,48,64] as size}<div><Botijo {...opts} size={size} animate={false} follow={false} interactive={false}/><small>{size} px</small></div>{/each}
        <div class="identity"><b>{draft.name||'Botijo'}</b><small>Identité déterministe</small></div>
      </div>
    </section>
    <section class="controls" bind:this={controls} aria-label="Personnalisation Botijo">
      <div class="control-head">
        <div class="mobile-avatar"><Botijo {...opts} size={44} animate={false} follow={false} interactive={false}/><div><b>{draft.name||'Botijo'}</b><small>{finishes[draft.finish]} · {states[draft.state]}</small></div></div>
        <div class="tabs" role="group" aria-label="Outils Botijo">
          {#each tabs as [key,label]}<button aria-pressed={tab===key} onclick={()=>changeTab(key)}>{label}</button>{/each}
        </div>
      </div>
      {#if tab==='design'}
        <fieldset><legend>Identité</legend><div class="inline"><label class="sr" for="bot-name">Nom du botijo</label><input id="bot-name" maxlength="80" bind:value={draft.name} placeholder="Donne-lui un nom"/><button onclick={auto}>Par le nom</button></div><p class="hint">Le même nom donne les mêmes traits. Personnalise ensuite chaque élément.</p></fieldset>
        <fieldset><legend>Silhouettes <span>18</span></legend>
          <div class="shape-grid">{#each shapeThumbs as {shape,url}}<button title={shapes[shape]} aria-label={shapes[shape]} aria-pressed={resolvedShape(draft)===shape} onclick={()=>draft.shape=shape}><img src={url} alt=""/><small>{shapes[shape]}</small></button>{/each}</div>
          <button class="subtle" onclick={()=>{draft.shape='custom';changeTab('sculpt')}}>Sculpter ma propre forme</button>
        </fieldset>
        <fieldset><legend>Yeux <span>6</span></legend><div class="eyes-grid">{#each eyesThumbs as {eyes,url}}<button aria-label={'Yeux '+eyes} title={eyes} aria-pressed={resolvedEyes(draft)===eyes} onclick={()=>draft.eyes=eyes}><img src={url} alt=""/></button>{/each}</div></fieldset>
        <fieldset><legend>Couleurs <span>16 + personnalisées</span></legend>
          <div class="palette">{#each CATALOG.color as c}<button style:background={COLORS[c]} aria-label={'Couleur '+c} title={c} aria-pressed={resolvedColor(draft)===c} onclick={()=>colorChoice(c)}></button>{/each}
            <label class="custom-color" title="Couleur personnalisée"><span>+</span><input aria-label="Couleur personnalisée" type="color" value={hexColor(resolvedColor(draft))} oninput={e=>draft.color=e.currentTarget.value as Tint}/></label>
          </div>
          <label class="toggle"><input type="checkbox" checked={!!draft.second} onchange={e=>draft.second=e.currentTarget.checked?'lilac':''}/> Deuxième couleur</label>
          {#if draft.second}<div class="palette" aria-label="Seconde palette">{#each CATALOG.color as c}<button style:background={COLORS[c]} aria-label={'Deuxième couleur '+c} title={c} aria-pressed={draft.second===c} onclick={()=>draft.second=c}></button>{/each}<label class="custom-color"><span>+</span><input type="color" aria-label="Deuxième couleur personnalisée" value={hexColor(draft.second)} oninput={e=>draft.second=e.currentTarget.value as Tint}/></label></div>{/if}
        </fieldset>
        <fieldset><legend>Matières <span>9</span></legend><div class="finish-grid">{#each finishThumbs as {finish,url}}<button aria-pressed={draft.finish===finish} onclick={()=>draft.finish=finish}><img src={url} alt=""/><b>{finishes[finish]}</b></button>{/each}</div></fieldset>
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
        <fieldset><legend>Intégrer dans une app</legend><p class="hint"><code>npm i botijo@0.4.0</code></p>
          <label class="field">Framework<select bind:value={framework}><option value="svelte">Svelte</option><option value="react">React</option><option value="vue">Vue</option><option value="solid">Solid</option><option value="preact">Preact</option><option value="vanilla">JavaScript</option><option value="server">Route serveur SVG</option></select></label>
          <pre>{snippet(plain,framework)}</pre>
          <button onclick={()=>copy(snippet(plain,framework))}>Copier le code</button>
        </fieldset>
        <fieldset><legend>Partager cette identité</legend><button onclick={()=>copy(shareUrl())}>Copier le lien exact</button><p class="hint">Le lien ouvre cette configuration dans Avatar Studio. Une URL SVG dynamique nécessite ton propre serveur.</p></fieldset>
      {:else}
        <fieldset><legend>En contexte</legend><p class="hint">Sept mini scénarios interactifs, sans connexion ni envoi de données.</p><DemoLab options={opts}/></fieldset>
      {/if}
    </section>
  </div>
  {#if note}<div class="notification" role="status">{note}</div>{/if}
</section>
<style>
  .botijo-workshop{padding:10px 24px 36px;max-width:1320px;width:100%;margin:auto}
  .intro{display:flex;justify-content:space-between;align-items:end;gap:12px;padding:10px 4px 20px}
  .eyebrow{font-size:.68rem!important;font-weight:700;letter-spacing:.13em;color:#7568ad!important;margin:0 0 7px!important}
  h1{font-size:clamp(1.7rem,3.8vw,2.4rem);line-height:1.04;letter-spacing:-.045em;margin:0 0 6px}
  .intro p{font-size:.91rem;color:#686e7d;margin:0}.source{font-size:.76rem;color:#686e7d;text-decoration:none;white-space:nowrap;padding:9px 11px;border:1px solid #e4e1da;border-radius:20px}
  .share-notice{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;margin:0 0 16px;background:#efebfa;border:1px solid #dcd3ee;border-radius:12px;color:#33236b}
  .share-notice b{font-size:.87rem}.share-notice p{font-size:.78rem;line-height:1.45;margin:3px 0 0}.share-actions{display:flex;gap:6px;flex-shrink:0}
  @media(max-width:600px){.share-notice{align-items:flex-start;flex-direction:column}.share-actions{width:100%}.share-actions button{flex:1}}
  .work-area{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);align-items:start;gap:16px}
  .preview-card,.controls{background:#fff;border:1px solid #e4e1da;border-radius:19px;min-width:0}
  .preview-card{position:sticky;top:10px;padding:16px}
  .preview-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
  .preview-top h2{margin:0;font-size:1.4rem;letter-spacing:-.035em}.preview-top p{font-size:.79rem;margin:4px 0 0;color:#6b7180}
  button{font:inherit;font-size:.81rem;padding:9px 12px;border:1px solid #e4e1da;background:#fff;border-radius:9px;cursor:pointer;min-height:36px;touch-action:manipulation}
  button:disabled{opacity:.5;cursor:default}button:hover:not(:disabled){border-color:#b9abd7}
  button[aria-pressed=true]:not(.palette button){background:#efebfa;border-color:#947ec7;color:#33236b}
  .theme-switch{display:flex;gap:5px}.theme-switch button{width:37px;padding:0}
  .stage{height:clamp(240px,36vw,395px);display:flex;align-items:center;justify-content:center;position:relative;background:radial-gradient(ellipse at 50% 40%,#fff 10%,#f0eef5 100%);border-radius:15px;overflow:hidden}
  .stage.dark{background:radial-gradient(ellipse at 50% 45%,#353b50,#181d2b 82%);color:white}
  .stage :global(svg.hero-bot){display:block;width:min(78%,300px)!important;height:auto!important;max-height:88%}
  .stage-caption{position:absolute;left:14px;bottom:14px;background:#ffffffb8;border:1px solid #dfdae8;padding:6px 10px;border-radius:99px;color:#44415c;font-size:.76rem}
  .dot{display:inline-block;width:7px;height:7px;background:#9c85d9;border-radius:100%;margin-right:5px}
  .preview-actions{display:flex;gap:8px;justify-content:center;margin:14px 0}
  button.primary{background:#242835;color:white;border-color:#242835}
  .mini-strip{display:flex;align-items:center;gap:15px;border-top:1px solid #eeeae2;padding-top:12px}
  .mini-strip>div{display:grid;justify-items:center;min-height:64px;align-content:center;gap:2px}.mini-strip small{font-size:.68rem;color:#6b7180}
  .mini-strip .identity{margin-inline-start:auto;justify-items:end;font-size:.8rem}
  .controls{padding:13px;overflow:clip}
  .mobile-avatar{display:none}
  .tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;background:#f4f2ee;border-radius:12px;padding:4px;margin-bottom:12px}
  .tabs button{padding:7px 3px;border:0;background:transparent;min-height:37px;font-size:.77rem;white-space:nowrap}
  .tabs button[aria-pressed=true]{background:#fff!important;box-shadow:0 1px 5px #1a1b2915;color:#2d225a}
  fieldset{margin:0 0 0;padding:13px 3px 16px;border:0;border-bottom:1px solid #ece9e2;min-width:0}
  fieldset:last-child{border-bottom:0}legend{font-size:.88rem;font-weight:680;letter-spacing:-.01em;width:100%;padding:0 3px}
  legend span{font-size:.69rem;color:#818192;font-weight:500;float:right}
  .inline,.two{display:flex;gap:8px;align-items:center}.inline input{flex:1;min-width:0}
  .two>label{flex:1;min-width:0}.hint{font-size:.77rem;color:#747584;line-height:1.5;margin:8px 0}
  input:not([type=checkbox],[type=range],[type=color],[type=file]),select{border:1px solid #e4e1da;border-radius:8px;padding:9px;background:#fbfaf8;font:inherit;font-size:.84rem;min-width:0;width:100%;color:#25263c}
  .shape-grid,.eyes-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
  .shape-grid button,.eyes-grid button,.finish-grid button{padding:3px 2px 6px;min-width:0;display:grid;justify-items:center;align-content:center;background:#faf9f7}
  .shape-grid img,.eyes-grid img,.finish-grid img{display:block;width:100%;height:auto;max-width:70px;aspect-ratio:1}
  .shape-grid small{font-size:.65rem;overflow-wrap:anywhere;line-height:1.1}.subtle{margin-top:8px;width:100%;background:#fbfaf8}
  .palette{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;align-items:center}
  .palette button,.custom-color{width:31px;height:31px;min-height:31px;padding:0;border:1px solid #0001;border-radius:50%;position:relative}
  .palette button[aria-pressed=true]{outline:2px solid #4f398d;outline-offset:2px}
  .custom-color{display:grid;place-items:center;border:1px dashed #aaa;overflow:hidden;cursor:pointer}
  .custom-color input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
  .finish-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  .finish-grid button{padding:4px 4px 7px}.finish-grid img{max-width:92px}.finish-grid b{font-size:.75rem;font-weight:560}
  .state-grid,.export-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  .state-grid button,.export-grid button{padding:7px 5px;line-height:1.2}
  .field{display:block;font-size:.79rem;margin:8px 0 13px}.field select,.field input[type=range]{display:block;width:100%;margin-top:5px}.field output{float:right}
  input[type=range],input[type=checkbox]{accent-color:#725bbc}.toggle{display:flex;align-items:center;gap:6px;font-size:.83rem;margin:7px 0 10px}.field input[type=color]{display:block;width:44px;height:32px;margin-top:5px;border:0;background:none}
  pre{font:11.5px/1.5 ui-monospace,monospace;background:#202332;color:#dfe3f3;border-radius:10px;padding:12px;max-height:260px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
  .notification{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#242835;color:white;padding:12px 17px;border-radius:12px;font-size:.84rem;z-index:10;max-width:calc(100% - 24px)}
  .sr{position:absolute;clip:rect(0,0,0,0);width:1px;height:1px;overflow:hidden}
  @media(max-width:850px){.work-area{grid-template-columns:1fr}.preview-card{position:static}.controls{overflow:visible}.control-head{position:sticky;top:0;z-index:3;background:white;padding-top:5px;border-bottom:1px solid #e4e1da;border-radius:12px 12px 0 0}.mobile-avatar{display:flex;align-items:center;gap:7px;padding:3px 4px 5px}.mobile-avatar div{display:grid;gap:2px}.mobile-avatar b{font-size:.77rem}.mobile-avatar small{font-size:.68rem;color:#686e7d}.stage{height:260px}.botijo-workshop{padding:7px 12px 20px}.intro{align-items:start}.source{font-size:.65rem;padding:7px 9px}}
  @media(max-width:430px){.intro{flex-direction:column;gap:8px}.preview-card{padding:12px}.stage{height:230px}.controls{padding:10px}.tabs button{font-size:.68rem}.shape-grid{grid-template-columns:repeat(6,minmax(0,1fr))}.mini-strip{gap:9px}.mini-strip .identity{display:none}.shape-grid small{font-size:.57rem}}
</style>
