<script lang="ts">
  import { untrack } from 'svelte'
  import { readSculpt, sculptPresets, type Sculpt, type Ball } from './model'
  let { sculpt=$bindable(), onapply }:{sculpt:Sculpt;onapply:()=>void}=$props()
  let mode=$state<'balls'|'contour'|'radii'>('balls')
  let text=$state('')
  let issue=$state('')
  let board=$state<SVGSVGElement>()
  let drag:{index:number;radius:boolean;id:number}|null=null
  const defaults={ contour:'[[0,-42],[35,-24],[43,5],[19,41],[-19,41],[-43,5],[-35,-24]]',
    radii:'[42,30,42,30,42,30,42,30,42,30,42,30]' }
  let lastKind:Sculpt['kind']|null=null
  $effect(()=>{
    const kind=sculpt.kind
    if(kind===lastKind)return
    lastKind=kind
    untrack(()=>{
      mode=kind
      if(sculpt.kind==='contour')text=JSON.stringify(sculpt.contour)
      if(sculpt.kind==='radii')text=JSON.stringify(sculpt.radii)
    })
  })
  function balls(p:Ball[],softness=4){sculpt={kind:'balls',parts:p,softness};onapply();issue=''}
  let modePress:{id:number;x:number;y:number;kind:typeof mode}|null=null
  function beginMode(e:PointerEvent,kind:typeof mode){if(e.pointerType==='touch')modePress={id:e.pointerId,x:e.clientX,y:e.clientY,kind}}
  function releaseMode(e:PointerEvent,kind:typeof mode){
    const press=modePress;modePress=null
    if(press&&press.id===e.pointerId&&press.kind===kind&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<8)select(kind)
  }
  function select(kind:typeof mode){
    mode=kind;issue=''
    if(kind==='balls'){if(sculpt.kind!=='balls')balls(structuredClone(sculptPresets.souris))}
    else text=sculpt.kind===kind?JSON.stringify(kind==='contour'?(sculpt as Extract<Sculpt,{kind:'contour'}>).contour:(sculpt as Extract<Sculpt,{kind:'radii'}>).radii):defaults[kind]
  }
  function applyText(){try{const raw=JSON.parse(text);sculpt=readSculpt(mode==='contour'?{kind:mode,contour:raw}:{kind:mode,radii:raw});onapply();issue=''}catch(e){issue=e instanceof Error?e.message:'JSON invalide.'}}
  function change(index:number,axis:number,value:number){
    if(sculpt.kind!=='balls'||!Number.isFinite(value))return
    const arr=sculpt.parts.map(p=>[...p] as Ball)
    const min=axis===2?3:-60, max=axis===2?55:60
    arr[index][axis]=Math.round(Math.max(min,Math.min(max,value))*10)/10
    balls(arr,sculpt.softness)
  }
  function start(e:PointerEvent,index:number,radius:boolean){
    drag={index,radius,id:e.pointerId};board?.setPointerCapture(e.pointerId)
  }
  function end(e:PointerEvent){
    if(drag?.id!==e.pointerId)return
    drag=null
    if(board?.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId)
  }
  function move(e:PointerEvent){
    if(!drag||drag.id!==e.pointerId||sculpt.kind!=='balls')return
    if(!board)return
    const r=board.getBoundingClientRect()
    const x=(e.clientX-r.left)/r.width*128-64,y=(e.clientY-r.top)/r.height*128-64
    const p=sculpt.parts[drag.index]
    if(drag.radius)change(drag.index,2,Math.hypot(x-p[0],y-p[1]))
    else {const arr=sculpt.parts.map(p=>[...p] as Ball);arr[drag.index]=[Math.round(Math.max(-60,Math.min(60,x))*10)/10,Math.round(Math.max(-60,Math.min(60,y))*10)/10,p[2]];balls(arr,sculpt.softness)}
  }
</script>

<div class="seg" role="group" aria-label="Méthode de sculpture">
  {#each [['balls','Volumes'],['contour','Contour'],['radii','Rayons']] as [kind,label]}
    <button aria-pressed={mode===kind} onpointerdown={e=>beginMode(e,kind as typeof mode)} onpointerup={e=>releaseMode(e,kind as typeof mode)} onpointercancel={()=>modePress=null} onclick={()=>select(kind as typeof mode)}>{label}</button>
  {/each}
</div>
{#if mode==='balls' && sculpt.kind==='balls'}
  <p>Déplace les volumes ou tire sur les poignées bleues. Le moteur fusionne la silhouette et place le visage.</p>
  <div class="presets">
    {#each Object.entries(sculptPresets) as [label,parts]}<button onclick={()=>balls(structuredClone(parts))}>{label}</button>{/each}
  </div>
  <svg class="board" viewBox="-64 -64 128 128" bind:this={board} onpointermove={move} onpointerup={end} onpointercancel={end} onlostpointercapture={end} role="img" aria-label="Volumes de sculpture; ajustement numérique accessible ci-dessous">
    <defs><pattern id="sculpt-grid" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="#dededc" stroke-width=".25"/></pattern></defs>
    <rect x="-64" y="-64" width="128" height="128" fill="url(#sculpt-grid)"/>
    {#each sculpt.parts as [x,y,r],index}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <circle cx={x} cy={y} r={r} fill="#bba9fa" fill-opacity=".4" stroke="#6651ac" stroke-width=".5" onpointerdown={e=>start(e,index,false)}/>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <circle class="handle" cx={x+r} cy={y} r="3" stroke="white" stroke-width=".8" fill="#453eac" onpointerdown={e=>start(e,index,true)}/>
    {/each}
  </svg>
  <label>Fusion <output>{sculpt.softness}</output><input type="range" min="1" max="12" value={sculpt.softness} oninput={e=>{if(sculpt.kind==='balls')balls(sculpt.parts,+e.currentTarget.value)}}/></label>
  <div class="presets">
    <button disabled={sculpt.parts.length>=12} onclick={()=>{if(sculpt.kind==='balls')balls([...sculpt.parts,[20,0,14]],sculpt.softness)}}>+ Ajouter un volume</button>
    <button disabled={sculpt.parts.length<=1} onclick={()=>{if(sculpt.kind==='balls')balls(sculpt.parts.slice(0,-1),sculpt.softness)}}>Retirer le dernier</button>
  </div>
  <details><summary>Coordonnées précises</summary>
    {#each sculpt.parts as ball,index}
      <div class="coordinates"><span>#{index+1}</span>{#each ['X','Y','R'] as axis,j}
        <label>{axis}<input aria-label={`Volume ${index+1} ${axis}`} type="number" min={j===2?3:-60} max={j===2?55:60} step=".5" value={ball[j]} onchange={e=>change(index,j,+e.currentTarget.value)} /></label>
      {/each}</div>
    {/each}
  </details>
{:else}
  <p>{mode==='contour'?'Colle un polygone fermé en coordonnées [x, y]. Le contour est ajusté automatiquement.':'Renseigne des rayons positifs, distribués à angles égaux depuis la droite.'}</p>
  <textarea aria-label={mode==='contour'?'Contour JSON':'Rayons JSON'} bind:value={text} maxlength="10000" rows="5"></textarea>
  <button class="primary" onclick={applyText}>Appliquer la forme</button>
{/if}
{#if issue}<p role="alert" class="error">{issue}</p>{/if}
<style>
  .seg,.presets{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
  .seg button,.presets button,button.primary{font:inherit;font-size:.81rem;padding:8px 11px;background:white;border:1px solid #e4e1da;border-radius:9px;cursor:pointer;touch-action:manipulation}
  .seg button[aria-pressed=true],button.primary{background:#242835;color:white;border-color:#242835}
  p{font-size:.84rem;color:#686e7d;line-height:1.55;margin:10px 0}
  .board{display:block;width:min(100%,340px);aspect-ratio:1;margin:8px auto 13px;border:1px solid #e4e1da;border-radius:16px;background:#faf9f7;touch-action:none}
  .board circle{cursor:grab}.handle{cursor:ew-resize!important}
  label{font-size:.81rem;display:block;margin-bottom:10px}output{float:right}input[type=range]{width:100%;accent-color:#624db9}
  .coordinates{display:grid;grid-template-columns:26px repeat(3,minmax(0,1fr));gap:7px;align-items:center;margin-top:8px}
  .coordinates input,textarea{width:100%;font:inherit;padding:8px;border:1px solid #e4e1da;border-radius:8px;background:#fff}
  details{font-size:.83rem;margin-top:12px}summary{cursor:pointer}
  textarea{margin:8px 0 12px;font:13px ui-monospace,monospace;resize:vertical}
  .error{color:#ab302c}button:disabled{opacity:.45;cursor:default}
</style>
