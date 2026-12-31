import {
  bodyFromDefinition, frameOrientation, multiplyQuaternions, quaternionFromEuler,
  radians, rotateWithQuaternion, surfaceSampleAt, type AvatarCharacter,
  type EngineFrame, type Point3, type Quaternion,
} from '@bible-strong/avatar-core'
import type { SurfaceConfig } from '@bible-strong/avatar-core/surfaces'
import { mix } from './colors'

export type FurFrame = Pick<EngineFrame, 'rotation' | 'orientation'>
type Fibre = { root: Point3; normal: Point3; bend: Point3; tip: Point3; shade: number }
type FurPart = { svg: string }
const identity: Quaternion = [1, 0, 0, 0]
const camera = 620 // The same camera distance as the SVG projection in avatar-core 1.2.
const normalize = ([x, y, z]: Point3): Point3 => {
  const size = Math.hypot(x, y, z) || 1
  return [x / size, y / size, z / size]
}
const dot = (a: Point3, b: Point3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const add = (a: Point3, b: Point3, scale = 1): Point3 =>
  [a[0]+scale*b[0], a[1]+scale*b[1], a[2]+scale*b[2]]
const frac = (x: number) => x - Math.floor(x)
const rand = (seed: number) => {
  let x = Math.imul(seed + 1, 0x9e3779b1)
  x = Math.imul(x ^ x >>> 16, 0x21f0aaad)
  return ((x ^ x >>> 15) >>> 0) / 4294967296
}
const light = normalize([-.55,-.77,.7])
const rim = normalize([.81,-.15,-.52])
const coord = (x: number) => Math.round(x * 10) / 10

// Fibres grow only on round masses. The visor, its thin glint and hard trims remain bare.
const isFur = (s: SurfaceConfig) => s.type === 'sphere' && Math.min(s.width, s.height, s.depth) >= 10
const cache = new Map<string, Fibre[]>()
function groom(s: SurfaceConfig, seed: number, density: number, short: boolean) {
  const key = JSON.stringify([s,seed,density,short])
  const stored = cache.get(key)
  if (stored) return stored
  const area = (s.width * s.height + s.width * s.depth + s.height * s.depth) / 3
  const count = Math.min(7800, Math.ceil(Math.max(100, area * .245) * density))
  const length = Math.min(8.7, Math.max(2.4, Math.min(s.width, s.height) * .052)) * (short ? .44 : 1)
  const fibres = Array.from({length:count}, (_, index): Fibre => {
    const k = index + seed * 7919
    // A jittered low-discrepancy distribution on the sphere; never sample at render time.
    const u = frac(.5 + index * .754877666 + (rand(k * 5) - .5) / Math.sqrt(count))
    const v = frac(.5 + index * .569840291 + (rand(k * 5 + 1) - .5) / Math.sqrt(count))
    const {point:root, normal} = surfaceSampleAt(s,(u * 2 - 1) * Math.PI, Math.asin(v*2-1))
    const tuft = .22*Math.sin(root[0]*.19+root[1]*.11)+.16*Math.sin(root[2]*.19)
    const direction:Point3 = [.12 + tuft + (rand(k * 5+2)-.5)*.49, .85, -.22]
    const lay = normalize(add(direction, normal, -dot(direction, normal)))
    const l = length * (.35 + rand(k * 5+3) * .78)
    const bend = add(add(root, normal, l*.47), lay, l*.38)
    const tip = add(add(root, normal, l*.63), lay, l*.98)
    return {root, normal, bend, tip, shade:rand(k * 5+4)}
  })
  if (cache.size >= 45) cache.delete(cache.keys().next().value!)
  cache.set(key, fibres)
  return fibres
}

/** Render curved hairs sampled in object space, with the same pose and camera as the SVG. */
export function projectFur(character: Readonly<AvatarCharacter>, frame: FurFrame, density = 1, variant: 'fur' | 'fuzz' = 'fur') {
  const head = frameOrientation(frame)
  const {primary,nodes} = bodyFromDefinition(character.body)
  // The existing plush robots have a small dark glass visor in front of a
  // larger round hood. Keep that deliberate hard trim, but allow a rounded
  // cube, trapezoid, capsule etc. to be a plush body, not an untextured visor.
  const visor = primary.type === 'cube' && character.colors.body === '#262938' &&
    nodes.some(n => n.surface.type === 'sphere' && n.position[2] < -20 && n.surface.width > primary.width * 1.35)
  const short = variant === 'fuzz'
  const project = ([x, y, z]: Point3) => {
    const scale = camera / (camera-z*character.face.perspective)
    return coord(x*scale)+' '+coord(y*scale)
  }
  const draw = (s: SurfaceConfig, colour: string, seed: number, rotation: Quaternion, position: Point3, main = false): FurPart | undefined => {
    if (!(isFur(s) || main && !visor && Math.min(s.width,s.height,s.depth) >= 10)) return
    const groups = ['', '', '', '', '', '', '']
    for (const fibre of groom(s, seed, short ? Math.min(1,density*1.35) : density, short)) {
      const normal = rotateWithQuaternion(rotation, fibre.normal)
      const root = add(rotateWithQuaternion(rotation,fibre.root),position)
      const toEye: Point3 = [-root[0]*character.face.perspective,-root[1]*character.face.perspective,camera-root[2]*character.face.perspective]
      // Leave a narrow band at the silhouette for hairs that reach over the edge.
      if (dot(normal,toEye) < -28) continue
      const lift = dot(normal, light)
      const edge = Math.max(0,dot(normal,rim))
      const tone = .45 + lift*.19 + edge*.13 + (fibre.shade-.5)*.66
      const toneIndex = Math.max(0, Math.min(6, Math.floor(tone * 7)))
      const bend = add(rotateWithQuaternion(rotation,fibre.bend),position)
      const tip = add(rotateWithQuaternion(rotation,fibre.tip),position)
      groups[toneIndex] += 'M'+project(root)+'Q'+project(bend)+' '+project(tip)
    }
    const palette = [
      mix(colour,'#1f1621',.58),mix(colour,'#32222a',.43),mix(colour,'#443037',.25),
      mix(colour,'#753e28',.095),mix(colour,'#ffeece',.24),mix(colour,'#ffeac9',.43),
      mix(colour,'#fff0d6',.63),
    ]
    const widths = [.83,.79,.69,.66,.64,.59,.56].map(w=>short?w*.82:w)
    const strokes = groups.map((d,i)=> d && `<path d="${d}" stroke="${palette[i]}" stroke-width="${widths[i]}"/>`).join('')
    return {svg:`<g data-fibres="" fill="none" stroke-linecap="round" opacity=".92">${strokes}</g>`}
  }
  const parts = new Map<string,FurPart>()
  nodes.forEach((node,i)=>{
    const parent = node.followsHead === false ? identity : head
    const rotation = multiplyQuaternions(parent, quaternionFromEuler(radians(node.rotation[0]),radians(node.rotation[1]),radians(node.rotation[2])))
    const part = draw(node.surface,node.color ?? character.colors.body,i+1,rotation,rotateWithQuaternion(parent,node.position))
    if (part) parts.set(node.id,part)
  })
  return {primary:draw(primary, character.colors.body,0,head,[0,0,0],true),parts}
}
