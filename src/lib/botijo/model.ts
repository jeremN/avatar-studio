import { CATALOG, COLORS, defineShape, traitsOf, type BotijoOptions, type ShapeDefinition,
  type Shape, type Eyes, type State, type Badge, type BadgeCorner, type Tint } from 'botijo'
import { baseBotijoFinish, isStudioFinish, materials, type StudioFinish } from '../materials'
import { hasStudioFilter, studioFilter } from './styled'

export type Ball = [number, number, number]
export type Sculpt =
  | { kind: 'balls'; parts: Ball[]; softness: number }
  | { kind: 'contour'; contour: [number, number][] }
  | { kind: 'radii'; radii: number[] }

export type Draft = {
  version: 1
  name: string
  shape: Shape | 'auto' | 'custom'
  eyes: Eyes | 'auto'
  color: Tint | 'auto'
  second: Tint | ''
  finish: StudioFinish
  state: State
  badge: Badge | 'auto'
  badgeCorner: BadgeCorner
  badgeColor: Tint
  speed: number
  animate: 'always' | 'hover' | 'never'
  follow: boolean
  interactive: boolean
  shadow: boolean
  level: number
  sculpt: Sculpt
}

export const START_SCULPT: Sculpt = { kind:'balls', parts:[[0,9,29],[-23,-21,16],[23,-21,16]], softness:4 }
export const createDraft = (): Draft => ({
  version:1,name:'Dotty',shape:'auto',eyes:'auto',color:'auto',second:'',finish:'pearl',
  state:'idle',badge:'auto',badgeCorner:'top-right',badgeColor:'#f6aa37',speed:1,
  animate:'always',follow:true,interactive:true,shadow:true,level:0,sculpt:structuredClone(START_SCULPT),
})
const isObject = (v: unknown): v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v)
const finite = (n: unknown, min: number, max: number): n is number => typeof n==='number' && Number.isFinite(n) && n>=min && n<=max
const has = <T>(items: readonly T[], x:unknown): x is T => items.includes(x as T)
const tint = (s:unknown): s is Tint => typeof s==='string' && (has(CATALOG.color,s)||/^#[0-9a-f]{6}$/i.test(s))
function tuple(v:unknown, n:number): v is number[] {
  return Array.isArray(v)&&v.length===n&&v.every(x=>finite(x,-120,120))
}
export function readSculpt(v:unknown): Sculpt {
  if (!isObject(v)) throw Error('Forme invalide.')
  if(v.kind==='balls' && Array.isArray(v.parts) && v.parts.length>=1 && v.parts.length<=12 &&
      v.parts.every(b=>tuple(b,3)&&finite(b[2],3,60)) && finite(v.softness,1,12))
    return { kind:'balls',parts:v.parts.map(b=>[...b] as Ball),softness:v.softness }
  if(v.kind==='contour' && Array.isArray(v.contour) && v.contour.length>=3 && v.contour.length<=120 && v.contour.every(p=>tuple(p,2))){
    const contour=v.contour as [number,number][]
    const area=Math.abs(contour.reduce((a,[x,y],i)=>{const [u,w]=contour[(i+1)%contour.length];return a+x*w-y*u},0))
    if(area>1)return {kind:'contour',contour:contour.map(p=>[...p])}
  }
  if(v.kind==='radii' && Array.isArray(v.radii) && v.radii.length>=3 && v.radii.length<=144 && v.radii.every(r=>finite(r,.2,120)))
    return {kind:'radii',radii:[...v.radii]}
  throw Error('Forme invalide : vérifie les coordonnées, rayons et limites.')
}
export function readDraft(v:unknown): Draft {
  if(!isObject(v)||v.version!==1||typeof v.name!=='string'||v.name.length>80 ||
    !(v.shape==='auto'||v.shape==='custom'||has(CATALOG.shape,v.shape)) ||
    !(v.eyes==='auto'||has(CATALOG.eyes,v.eyes)) ||
    !(v.color==='auto'||tint(v.color)) || !(v.second===''||tint(v.second)) ||
    !isStudioFinish(v.finish)||!has(CATALOG.state,v.state)||
    !(v.badge==='auto'||has(CATALOG.badge,v.badge))||!has(CATALOG.badgeCorner,v.badgeCorner)||!tint(v.badgeColor)||
    !finite(v.speed,.25,2)||!has(['always','hover','never'] as const,v.animate)||
    typeof v.follow!=='boolean'||typeof v.interactive!=='boolean'||typeof v.shadow!=='boolean'||!finite(v.level,0,1))
    throw Error('Configuration Botijo invalide ou incompatible.')
  return {version:1,name:v.name,shape:v.shape,eyes:v.eyes,color:v.color,second:v.second,
    finish:v.finish,state:v.state,badge:v.badge,badgeCorner:v.badgeCorner,badgeColor:v.badgeColor,
    speed:v.speed,animate:v.animate,follow:v.follow,interactive:v.interactive,shadow:v.shadow,level:v.level,
    sculpt:readSculpt(v.sculpt)}
}
export const shapeDefinition = (s:Sculpt): ShapeDefinition =>
 s.kind==='balls'?{parts:s.parts,softness:s.softness}:s.kind==='contour'?{contour:s.contour}:{radii:s.radii}
export const resolvedColor = (d:Draft): Tint => d.color==='auto'?traitsOf(d.name).color:d.color
export const hexColor = (c:Tint) => c.startsWith('#')?c:COLORS[c as keyof typeof COLORS]
export const resolvedShape = (d:Draft) => d.shape==='auto'?traitsOf(d.name).shape:d.shape
export const resolvedEyes = (d:Draft) => d.eyes==='auto'?traitsOf(d.name).eyes:d.eyes

export function optionsOf(d:Draft): BotijoOptions {
  const shape = resolvedShape(d), color=resolvedColor(d)
  return {name:d.name,shape:shape==='custom'?defineShape(shapeDefinition(d.sculpt)):shape,
    eyes:resolvedEyes(d),color:d.second?[color,d.second]:color,finish:baseBotijoFinish(d.finish),state:d.state,
    badge:d.badge==='auto'?undefined:d.badge,badgeCorner:d.badgeCorner,badgeColor:d.badgeColor,
    animate:d.animate==='always'?true:d.animate==='hover'?'hover':false,shadow:d.shadow,follow:d.follow,
    interactive:d.interactive,speed:d.speed,level:d.level,label:d.name}
}

export const encodeDraft = (d:Draft) => '#botijo='+encodeURIComponent(JSON.stringify(readDraft(d)))
export function decodeDraft(hash:string): Draft|null {
  if(!hash.startsWith('#botijo='))return null
  if(hash.length>60000)throw Error('Lien trop long.')
  return readDraft(JSON.parse(decodeURIComponent(hash.slice(8))))
}

export const finishes = Object.fromEntries(materials.map(m=>[m.botijo,m.label])) as Record<StudioFinish,string>
export const shapes: Record<Shape,string> = {
 circle:'Rond',squircle:'Carré doux',pebble:'Galet',pill:'Capsule',egg:'Œuf',drop:'Goutte',triangle:'Triangle',
 diamond:'Losange',hexagon:'Hexagone',star:'Étoile',flower:'Fleur',clover:'Trèfle',heart:'Cœur',cloud:'Nuage',
 ghost:'Fantôme',cat:'Chat',bear:'Ours',bunny:'Lapin',
}
export const states: Record<State,string> = {
 idle:'Au repos',listening:'Écoute',thinking:'Réflexion',reading:'Lecture',searching:'Recherche',working:'Travail',
 writing:'Écriture',speaking:'Parole',waiting:'En attente',confused:'Perplexe',success:'Succès',error:'Erreur',
 warning:'Alerte',sleeping:'Sommeil',offline:'Hors ligne',happy:'Heureux',excited:'Enthousiaste',laughing:'Rire',
 love:'Amour',shy:'Timide',sad:'Triste',scared:'Effrayé',surprised:'Surpris',angry:'Fâché',dizzy:'Étourdi',
}
export const gestures:Record<string,string>={hop:'Saut',nod:'Oui',shake:'Non',wink:'Clin d’œil',spin:'Tour',flip:'Cabriole',pop:'Pop',gasp:'Oh !',sigh:'Soupir'}
export const badges:Record<Badge|'auto',string>={auto:'Selon l’état',none:'Aucun',dot:'Point',question:'Question',exclamation:'Attention',warning:'Alerte',error:'Erreur',success:'Succès',info:'Info'}
export const corners:Record<BadgeCorner,string>={'top-right':'Haut droit','bottom-right':'Bas droit','bottom-left':'Bas gauche','top-left':'Haut gauche'}

export const sculptPresets:Record<string,Ball[]> = {
 souris:[[0,10,29],[-26,-20,17],[26,-20,17]], champignon:[[0,-11,32],[0,20,17]],
 patte:[[0,10,27],[-27,-17,13],[0,-26,13],[27,-17,13]], nuage:[[-22,6,23],[0,-13,28],[22,4,22]],
}

export type Framework = 'svelte'|'react'|'vue'|'solid'|'preact'|'vanilla'|'server'
export function snippet(d:Draft,framework:Framework):string {
  const o=optionsOf(d)
  // Serializable options; use the public shape definition instead of the library's private mold.
  const custom=d.shape==='custom'
  const {shape,...rest}=o
  const serial={...rest,...(custom?{}:{shape})}
  const shapeCode=custom?'const shape = defineShape('+JSON.stringify(shapeDefinition(d.sculpt),null,2)+')\n':''
  const json=JSON.stringify(serial,null,2)
  const optionsCode='const options = '+(custom?json.slice(0,-2)+',\n  shape\n}':json)+' as const'
  const fx=hasStudioFilter(d.finish)
  const filterId='avatar-studio-fx-'+d.finish
  const filter=fx?studioFilter(d.finish, filterId):''
  const svgDefs=fx?'<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>'+filter+'</defs></svg>':''
  const svgAttr=fx?` filter="url(#${filterId})"`:''
  if(framework==='server'){
    if(fx)return "// Route serveur SVG (SvelteKit +server.ts). Configuration fixe de cet avatar.\nimport { renderBotijo, recordBotijo"+(custom?', defineShape':'')+" } from 'botijo'\n"+shapeCode+optionsCode+"\nexport function GET({url}: {url: URL}) {\n  const svg = url.searchParams.has('animate') ? recordBotijo(options) : renderBotijo(options)\n  const styled = svg.replace('<svg ', "+JSON.stringify('<svg filter="url(#'+filterId+')" ')+").replace('</svg>', "+JSON.stringify('<defs>'+filter+'</defs></svg>')+")\n  return new Response(styled, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } })\n}"
    return "// Route SvelteKit (+server.ts), sur une application avec serveur.\n// GitHub Pages ne peut pas exécuter ce handler.\nexport { serveBotijo as GET } from 'botijo/server'\n\n// Pour un modèle personnalisé, utilisez renderBotijo(options) ou recordBotijo(options)."
  }
  const imp=custom?"import { defineShape } from 'botijo'\n":''
  if(framework==='vanilla') return "import { mountBotijo"+(custom?', defineShape':'')+" } from 'botijo'\n"+shapeCode+optionsCode.replace(' as const','')+"\n\n"+(fx?"document.body.insertAdjacentHTML('beforeend', "+JSON.stringify(svgDefs)+")\n":'')+"const avatar = mountBotijo('#avatar', options)\n"+(fx?`avatar.element.setAttribute('filter', 'url(#${filterId})')\n`:'')+"// avatar.update({ state: 'working' })\n// avatar.destroy()"
  if(framework==='svelte')return '<script lang="ts">\n'+imp+"import { Botijo } from 'botijo/svelte'\n"+shapeCode+optionsCode+(fx?'\nconst filter = '+JSON.stringify(filter):'')+'\n</script>\n\n'+(fx?'<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>{@html filter}</defs></svg>\n':'')+'<Botijo {...options} size={96}'+svgAttr+' />'
  if(framework==='vue')return '<script setup lang="ts">\n'+imp+"import { Botijo } from 'botijo/vue'\n"+shapeCode+optionsCode+(fx?'\nconst filter = '+JSON.stringify(filter):'')+'\n</script>\n\n<template>\n  '+(fx?'<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs v-html="filter" /></svg>\n  ':'')+'<Botijo v-bind="options" :size="96"'+svgAttr+' />\n</template>'
  const defs=framework==='solid'?'<svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}><defs innerHTML={filter} /></svg>':'<svg width="0" height="0" aria-hidden="true" style={{position:"absolute"}}><defs dangerouslySetInnerHTML={{__html:filter}} /></svg>'
  return imp+`import { Botijo } from 'botijo/${framework}'\n`+shapeCode+optionsCode+(fx?'\nconst filter = '+JSON.stringify(filter):'')+'\n\nexport const Avatar = () => '+(fx?'<> '+defs+' ':'')+'<Botijo {...options} size={96}'+svgAttr+' />'+(fx?' </>':'')
}
