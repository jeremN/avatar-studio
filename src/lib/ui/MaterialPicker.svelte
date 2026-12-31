<script lang="ts">
  import type { Material } from '#lib/materials.js'
  type Choice = { id:Material; label:string; detail:string; src:string }
  let { choices, selected, onselect }: { choices:Choice[]; selected:Material; onselect:(value:Material)=>void } = $props()
</script>

<div class="material-picker">
  <div class="picker-heading"><b>Matière</b><span>{choices.find(c=>c.id===selected)?.label}</span></div>
  <div class="material-grid" role="group" aria-label="Matières">
    {#each choices as c (c.id)}
      <button type="button" aria-label={'Matière '+c.label} aria-pressed={selected===c.id} title={c.detail} onclick={()=>onselect(c.id)}>
        <img src={c.src} alt="" draggable="false" decoding="async" width="64" height="64"/>
        <span>{c.label}</span>
      </button>
    {/each}
  </div>
</div>
<style>
  .material-picker {min-width:0}
  .picker-heading {display:flex;align-items:baseline;gap:8px;margin-bottom:8px;font-size:1rem}
  .picker-heading span {color:var(--muted);font-size:.87rem}
  .material-grid {display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
  button {min-width:0;display:grid;place-items:center;gap:0;align-content:space-between;font:inherit;font-size:.73rem;line-height:1.04;font-weight:600;background:var(--chip,#eeede7);border:1.5px solid transparent;border-radius:14px;padding:4px 2px 6px;cursor:pointer}
  button img {width:min(100%,66px);height:auto;aspect-ratio:1;display:block;object-fit:contain}
  button span {overflow-wrap:anywhere;min-height:1.45em;text-align:center;display:grid;place-items:center}
  button[aria-pressed=true] {border-color:var(--ink);background:var(--active-chip,#e2e8cf)}
  button:hover {background:var(--active-chip,#e2e8cf)}
  button:focus-visible {outline:3px solid var(--ink);outline-offset:2px}
  @media(max-width:500px){.material-grid{grid-template-columns:repeat(4,minmax(0,1fr))}button{font-size:.72rem}button img{max-width:57px}}
</style>
