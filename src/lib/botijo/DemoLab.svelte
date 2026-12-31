<script lang="ts">
  import { onDestroy } from 'svelte'
  import StyledBotijo from './StyledBotijo.svelte'
  import type { StudioFinish } from '../materials'
  import type { BotijoOptions,State } from 'botijo'
  let {options,studioFinish}:{options:BotijoOptions;studioFinish:StudioFinish}=$props()
  const modes=[['chat','Agent'],['login','Connexion'],['file','Transfert'],['meeting','Réunion'],['tasks','Tâches'],['rating','Avis'],['tour','Guide']] as const
  type Mode=typeof modes[number][0]
  let mode=$state<Mode>('chat')
  let demoState=$state<State>('idle')
  let bot:StyledBotijo|undefined=$state()
  let input=$state('')
  let status=$state('Pose une question à ton agent de démonstration.')
  let waiting=$state(false)
  let progress=$state(0)
  let transfer:ReturnType<typeof setInterval>|undefined
  let timer:ReturnType<typeof setTimeout>|undefined
  let speaker=$state('Milo')
  let tasks=$state<{id:number;text:string;done:boolean}[]>([])
  let nextId=0
  let rating=$state(3)
  let step=$state(0)
  const people=['Milo','Nacre','Pia','Zig']
  const tour=['Vue d’ensemble','Activité récente','Tes paramètres','Terminé !']
  let hotspots:HTMLButtonElement[]=$state([])
  function clear(){clearTimeout(timer);clearInterval(transfer);timer=undefined;transfer=undefined;waiting=false}
  onDestroy(clear)
  function pick(m:Mode){clear();mode=m;demoState=m==='tasks'?'sleeping':m==='meeting'?'listening':'idle';input='';progress=0;step=0;rating=3;tasks=[];status=m==='chat'?'Pose une question à ton agent de démonstration.':'';bot?.lookAt(null)}
  function chat(){if(!input.trim())return;clear();demoState='thinking';status='Je prépare une proposition…';input='';timer=setTimeout(()=>{demoState='waiting';status='Proposition prête. Dois-je continuer ?';waiting=true},900)}
  function answer(yes:boolean){waiting=false;demoState=yes?'success':'idle';status=yes?'Terminé, tout est prêt.':'Bien reçu, je ne continue pas.';if(yes)bot?.play('hop')}
  function send(){clear();progress=0;demoState='working';transfer=setInterval(()=>{progress=Math.min(100,progress+5);if(progress===100){clear();demoState='success';bot?.play('hop')}},100)}
  function add(){if(!input.trim())return;tasks=[...tasks,{id:++nextId,text:input.trim(),done:false}];input='';demoState='working'}
  function done(id:number){tasks=tasks.map(t=>t.id===id?{...t,done:!t.done}:t);demoState=tasks.every(t=>t.done)?'success':'working';if(demoState==='success')bot?.play('hop')}
  function rate(v:number){rating=v;demoState=(['angry','sad','idle','happy','love'] as State[])[v-1]}
  function advance(){step=Math.min(3,step+1);demoState=step===3?'success':'speaking';bot?.lookAt(hotspots[step]??null)}
</script>
<div class="modes" role="group" aria-label="Scénarios">
  {#each modes as [key,label]}<button aria-pressed={mode===key} onclick={()=>pick(key)}>{label}</button>{/each}
</div>
<div class="demo">
  {#if mode==='meeting'}
    <div class="participants">
      {#each people as name}<button class="person" aria-label={name} aria-pressed={speaker===name} onclick={()=>{speaker=name}}><StyledBotijo {studioFinish} {...options} name={name} state={speaker===name?'speaking':'listening'} shape={undefined} eyes={undefined} color={undefined} size={64} level={speaker===name ? .75 : 0}/><small>{name}</small></button>{/each}
    </div><p>{speaker} parle. Les autres écoutent.</p>
  {:else}
    <div class="status">
      <StyledBotijo {studioFinish} {...options} bind:this={bot} state={demoState} size={85} follow={false} animate={true} level={demoState==='speaking' ? .65 : 0}/>
      <div><b>{modes.find(([key])=>key===mode)?.[1]}</b><p>{status||'Démonstration locale'}</p></div>
    </div>
    {#if mode==='chat'}
      {#if waiting}<div class="row"><button onclick={()=>answer(true)}>Valider</button><button onclick={()=>answer(false)}>Annuler</button></div>{:else}
        <form class="row" onsubmit={e=>{e.preventDefault();chat()}}><input aria-label="Message de démonstration" maxlength="160" placeholder="Une question…" bind:value={input}/><button type="submit">Envoyer</button></form>
      {/if}
    {:else if mode==='login'}
      <label>Identifiant fictif<input placeholder="Exemple" onfocus={e=>{demoState='reading';bot?.lookAt(e.currentTarget)}} onblur={()=>bot?.lookAt(null)}/></label>
      <label>Secret fictif<input placeholder="Ne saisis pas de vrai mot de passe" type="password" onfocus={()=>{demoState='shy';bot?.lookAt(null)}} onblur={()=>demoState='idle'}/></label>
      <button onclick={()=>{demoState='success';status='Connexion simulée, aucune donnée envoyée.'}}>Simuler la connexion</button>
    {:else if mode==='file'}
      <p>Transfert fictif d’un document</p><progress value={progress} max="100"></progress><p>{progress}%</p>
      <div class="row"><button onclick={send}>Démarrer</button><button onclick={()=>{clear();demoState='warning';status='Transfert interrompu.'}}>Interrompre</button></div>
    {:else if mode==='tasks'}
      <form class="row" onsubmit={e=>{e.preventDefault();add()}}><input aria-label="Nouvelle tâche" maxlength="80" bind:value={input} placeholder="Nouvelle tâche…"/><button type="submit">Ajouter</button></form>
      {#each tasks as task}<label class="task"><input type="checkbox" checked={task.done} onchange={()=>done(task.id)}/>{task.text}</label>{/each}
      {#if !tasks.length}<p>Rien à faire pour l’instant.</p>{/if}
    {:else if mode==='rating'}
      <label>Ton avis : {rating}/5<input type="range" min="1" max="5" value={rating} oninput={e=>rate(+e.currentTarget.value)}/></label><div class="row labels"><span>Déçu</span><span>Ravi</span></div>
    {:else if mode==='tour'}
      <div class="tour">{#each tour as label,i}<button bind:this={hotspots[i]} aria-pressed={step===i} onclick={()=>{step=i;demoState=i===3?'success':'speaking';bot?.lookAt(hotspots[i])}}>{label}</button>{/each}</div>
      <button onclick={advance} disabled={step===3}>Suivant</button>
    {/if}
  {/if}
</div>
<style>
  .modes,.row{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
  button{font:inherit;font-size:.75rem;padding:8px 10px;border:1px solid #e4e1da;background:white;border-radius:8px;cursor:pointer}
  button[aria-pressed=true]{background:#e8e1fa;border-color:#967bc9}button:disabled{opacity:.5}
  .demo{background:#f8f6f2;border:1px solid #e6e2d9;border-radius:15px;padding:13px;font-size:.83rem}
  .status{display:flex;align-items:center;gap:10px;min-height:90px}.status p,.demo p{font-size:.77rem;line-height:1.45;color:#6b7180;margin:6px 0}
  input:not([type=checkbox],[type=range]){flex:1;min-width:0;background:white;border:1px solid #ddd7cd;font:inherit;padding:9px;border-radius:8px;width:100%}
  label{display:block;font-size:.78rem;margin:10px 0}label input:not([type=checkbox]){display:block;margin-top:5px;width:100%}
  input[type=range],input[type=checkbox],progress{accent-color:#745bc3}progress{width:100%}
  .task{display:flex;gap:6px;align-items:center}.labels{justify-content:space-between;font-size:.7rem}
  .participants,.tour{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.person{display:grid;justify-items:center;gap:5px}.tour{margin:8px 0}
</style>
