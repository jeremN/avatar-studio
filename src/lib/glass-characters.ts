import type { AvatarCharacter } from '@bible-strong/avatar-core'
import { nameOf, rng } from './random'

type Shape = AvatarCharacter['body']['primary']
type Part = AvatarCharacter['body']['nodes'][number]
type Hex = `#${string}`
const oval = (width: number,height: number,depth: number): Part['surface'] =>
  ({ type:'sphere',width,height,depth,roundness:1 })
const rod = (width: number,height: number,depth: number,position: Part['position'],color:Hex,tilt = 0): Part =>
  ({ surface:{ type:'cube',width,height,depth,roundness:.67 },position,color,rotation:[0,0,tilt] })

// Native editable volumes assembled into a thin frame. Front placement follows
// the avatar pose rather than being a decal fixed to screen coordinates.
const frames = (z: number, color: Hex, octagonal = false): Part[] => {
  const lenses = [-32,32].flatMap(x => {
    const top = octagonal ? 26 : 30
    const width = octagonal ? 31 : 54
    const pieces = [
      rod(width,6,6,[x,-top,z],color),
      rod(width,6,6,[x,top,z],color),
    ]
    if (octagonal) {
      // Six connected sides per lens, leaving room for the bridge in the
      // core character format's maximum number of editable nodes.
      for (const [dx,dy,angle] of [[-19,-13,30],[19,-13,-30],[-19,13,-30],[19,13,30]]) {
        pieces.push(rod(6,35,6,[x+dx,dy,z],color,angle))
      }
    } else {
      pieces.push(rod(6,65,6,[x-24,0,z],color),rod(6,65,6,[x+24,0,z],color))
    }
    return pieces
  })
  return [...lenses,rod(19,6,6,[0,-6,z],color)]
}

const shapes: readonly Shape[] = [
  { type:'diamond',width:200,height:188,depth:160,roundness:1.75 },
  { type:'cone',width:209,height:199,depth:174,roundness:0,tipRoundness:1.82,baseRoundness:1.94,morphRoundness:1.3 },
  oval(214,165,169),
  { type:'cube',width:184,height:192,depth:160,roundness:.80 },
  { type:'trapezoid',width:193,height:177,depth:165,roundness:1.75,topScale:.77,bottomScale:1.04 },
  { type:'capsule',width:163,height:216,depth:151,roundness:1 },
]
const palettes: readonly {body:Hex;eyes:Hex}[] = [
  {body:'#bfc9ee',eyes:'#28304d'},   // nacre froide
  {body:'#fa935c',eyes:'#56332e'},   // orange opalin
  {body:'#42b99d',eyes:'#173c41'},   // verre de mer
  {body:'#6574a7',eyes:'#f0f3ff'},   // ardoise
  {body:'#9764d4',eyes:'#282044'},   // améthyste
  {body:'#23314c',eyes:'#e4f6ff'},   // verre fumé
  {body:'#c96586',eyes:'#fff8f1'},
  {body:'#76bccc',eyes:'#163946'},
]
const faces: readonly AvatarCharacter['face']['eyes'][] = [
  { width:.68,height:.83,gap:.99,shiftY:-.03 },
  { width:.81,height:.69,gap:.93,shiftY:.13 },
  { width:.68,height:.50,gap:1.08,shiftY:.01 },
  { width:.59,height:.89,gap:1.02,shiftY:0 },
  { width:.82,height:1.01,gap:.95,shiftY:.01 },
  { width:.76,height:.74,gap:.99,shiftY:.02 },
]

type Options = {name?:string;shape?:number;palette?:number;expression?:number;eyewear?:'slate'|'gold'|'none'}
export const generateGlassCharacter = (seed:number, o:Options = {}): AvatarCharacter => {
  const r=rng(seed), index=o.shape ?? r.int(0,shapes.length-1)
  const primary={...shapes[index]}
  const colors={...palettes[o.palette ?? r.int(0,palettes.length-1)]}
  const eyes={...faces[o.expression ?? r.int(0,faces.length-1)]}
  if (primary.type === 'cone') eyes.shiftY=.19
  const eyewear=o.eyewear ?? (index===3 && r.chance(.4) ? 'slate' : 'none')
  const nodes= eyewear==='slate' ? frames(Math.round(primary.depth/2)+3,'#202d49')
    : eyewear==='gold' ? frames(Math.round(primary.depth/2)+3,'#a47944',true) : []
  if (eyewear!=='none') Object.assign(eyes,{width:.61,height:.71,gap:.94,shiftY:0})
  return {name:o.name ?? nameOf(seed),body:{primary,nodes},colors,face:{eyes,perspective:1}}
}

export const glassPresets = [
  {id:'nacre', description:'Nacre irisée, prisme arrondi',character:generateGlassCharacter(1,{name:'Nacre',shape:0,palette:0,expression:0})},
  {id:'ambre-opale', description:'Goutte d’ambre aux reflets miel',character:generateGlassCharacter(2,{name:'Ambre',shape:1,palette:1,expression:1})},
  {id:'equinoxe', description:'Galet de mer aplati, regard paisible',character:generateGlassCharacter(3,{name:'Équinoxe',shape:2,palette:2,expression:2})},
  {id:'ardoise-verre', description:'Cube d’ardoise et monture sombre',character:generateGlassCharacter(4,{name:'Ardoise',shape:3,palette:3,expression:3,eyewear:'slate'})},
  {id:'amethyste', description:'Trapèze améthyste et monture dorée',character:generateGlassCharacter(5,{name:'Améthyste',shape:4,palette:4,expression:4,eyewear:'gold'})},
  {id:'eclipse', description:'Verre fumé, capsule nocturne',character:generateGlassCharacter(6,{name:'Éclipse',shape:5,palette:5,expression:5})},
] as const
