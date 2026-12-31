import { readCharacter, type AvatarCharacter } from '@bible-strong/avatar-core'
import { isMaterial, type Material } from './materials'
import { pixelResolutions, type PixelSettings } from './avatar/pixel'

// Short links. A character is packed field by field into variable-length integers, then written
// in base64url: a plain sphere fits in about 30 characters, a detailed one in a few hundred,
// against several kilobytes of JSON in the address. Numbers are kept at the precision the
// editor offers (whole units for sizes and positions, hundredths for factors), so a character
// that comes out of the editor goes through a link unchanged.

type Surface = AvatarCharacter['body']['primary']
type Node = AvatarCharacter['body']['nodes'][number]
type Nose = NonNullable<AvatarCharacter['face']['nose']>
type Mouth = NonNullable<AvatarCharacter['face']['mouth']>

const VERSION = 1
const surfaceTypes = ['sphere', 'cube', 'capsule', 'cylinder', 'cone', 'diamond', 'trapezoid', 'mickey', 'cursor'] as const
const noseShapes = ['ellipse', 'inverted-triangle', 'rounded'] as const
const mouthShapes = ['curve', 'ellipse', 'rounded', 'rounded-triangle'] as const
const optionalSurfaceKeys = ['morphRoundness', 'tipRoundness', 'baseRoundness', 'topScale', 'bottomScale'] as const

// ---------- writing ----------

class Writer {
  bytes: number[] = []
  uint(value: number) {
    let v = Math.max(0, Math.round(value))
    do {
      let byte = v & 0x7f
      v = Math.floor(v / 128)
      if (v > 0) byte |= 0x80
      this.bytes.push(byte)
    } while (v > 0)
  }
  /** Zigzag, so that small negative numbers stay small. */
  int(value: number) {
    const v = Math.round(value)
    this.uint(v >= 0 ? v * 2 : -v * 2 - 1)
  }
  /** A number at a precision: hundredths by default. */
  fixed(value: number, scale = 100) {
    this.int(value * scale)
  }
  color(hex: string) {
    const n = parseInt(hex.slice(1, 7), 16)
    this.bytes.push((n >> 16) & 255, (n >> 8) & 255, n & 255)
  }
  text(value: string) {
    const encoded = new TextEncoder().encode(value.slice(0, 60))
    this.uint(encoded.length)
    this.bytes.push(...encoded)
  }
}

const writeSurface = (w: Writer, s: Surface) => {
  w.uint(Math.max(0, surfaceTypes.indexOf(s.type)))
  w.uint(s.width)
  w.uint(s.height)
  w.uint(s.depth)
  w.fixed(s.roundness)
  let mask = 0
  optionalSurfaceKeys.forEach((key, i) => {
    if (s[key] !== undefined) mask |= 1 << i
  })
  w.uint(mask)
  for (const key of optionalSurfaceKeys) if (s[key] !== undefined) w.fixed(s[key])
}

export const encodeCharacter = (character: Readonly<AvatarCharacter>) => {
  const w = new Writer()
  w.uint(VERSION)
  w.text(character.name ?? '')
  writeSurface(w, character.body.primary)
  w.color(character.colors.body)
  w.color(character.colors.eyes)

  const outline = character.style?.outline
  const { nose, mouth } = character.face
  const flags =
    (outline ? 1 : 0) | (outline?.enabled ? 2 : 0) | (nose ? 4 : 0) | (nose?.enabled ? 8 : 0) | (mouth ? 16 : 0) | (mouth?.enabled ? 32 : 0) | (nose?.roundness !== undefined ? 64 : 0)
  w.uint(flags)
  if (outline) {
    w.color(outline.color)
    w.fixed(outline.width, 10)
    w.fixed(outline.opacity)
  }
  const { eyes } = character.face
  w.fixed(eyes.width)
  w.fixed(eyes.height)
  w.fixed(eyes.gap)
  w.fixed(eyes.shiftY)
  w.fixed(character.face.perspective)
  if (nose) {
    w.uint(Math.max(0, noseShapes.indexOf(nose.shape)))
    if (nose.roundness !== undefined) w.uint(nose.roundness)
    for (const v of [nose.width, nose.height, nose.x, nose.y, nose.angle]) w.fixed(v, 10)
  }
  if (mouth) {
    w.uint(Math.max(0, mouthShapes.indexOf(mouth.shape)))
    for (const v of [mouth.curve, mouth.width, mouth.height, mouth.x, mouth.y, mouth.angle]) w.fixed(v, 10)
  }

  w.uint(character.body.nodes.length)
  for (const node of character.body.nodes) {
    w.uint((node.color ? 1 : 0) | (node.followsHead === false ? 2 : 0) | (node.followsHead === true ? 4 : 0))
    if (node.color) w.color(node.color)
    writeSurface(w, node.surface)
    for (const v of node.position) w.int(v)
    for (const v of node.rotation) w.int(v)
  }
  return toBase64Url(w.bytes)
}

// ---------- reading ----------

class Reader {
  at = 0
  constructor(private bytes: Uint8Array) {}
  uint() {
    let value = 0
    let factor = 1
    for (;;) {
      if (this.at >= this.bytes.length) throw new Error('Lien tronqué')
      const byte = this.bytes[this.at++]
      value += (byte & 0x7f) * factor
      if (!(byte & 0x80)) return value
      factor *= 128
    }
  }
  int() {
    const v = this.uint()
    return v % 2 === 0 ? v / 2 : -(v + 1) / 2
  }
  fixed(scale = 100) {
    return this.int() / scale
  }
  color(): `#${string}` {
    if (this.at + 3 > this.bytes.length) throw new Error('Lien tronqué')
    const hex = Array.from(this.bytes.slice(this.at, this.at + 3), b => b.toString(16).padStart(2, '0')).join('')
    this.at += 3
    return `#${hex}`
  }
  text() {
    const length = this.uint()
    const slice = this.bytes.slice(this.at, this.at + length)
    this.at += length
    return new TextDecoder().decode(slice)
  }
}

const pickEnum = <T extends readonly string[]>(list: T, index: number): T[number] => {
  const value = list[index]
  if (value === undefined) throw new Error('Lien invalide')
  return value
}

const readSurface = (r: Reader): Surface => {
  const surface: Surface = {
    type: pickEnum(surfaceTypes, r.uint()),
    width: r.uint(),
    height: r.uint(),
    depth: r.uint(),
    roundness: r.fixed(),
  }
  const mask = r.uint()
  optionalSurfaceKeys.forEach((key, i) => {
    if (mask & (1 << i)) surface[key] = r.fixed()
  })
  return surface
}

export const decodeCharacter = (code: string): AvatarCharacter => {
  const r = new Reader(fromBase64Url(code))
  if (r.uint() !== VERSION) throw new Error('Version de lien inconnue')
  const name = r.text()
  const primary = readSurface(r)
  const colors = { body: r.color(), eyes: r.color() }
  const flags = r.uint()
  const outline = flags & 1 ? { enabled: Boolean(flags & 2), color: r.color(), width: r.fixed(10), opacity: r.fixed() } : undefined
  const eyes = { width: r.fixed(), height: r.fixed(), gap: r.fixed(), shiftY: r.fixed() }
  const perspective = r.fixed()
  let nose: Nose | undefined
  if (flags & 4) {
    const shape = pickEnum(noseShapes, r.uint())
    const roundness = flags & 64 ? r.uint() : undefined
    const [width, height, x, y, angle] = [r.fixed(10), r.fixed(10), r.fixed(10), r.fixed(10), r.fixed(10)]
    nose = { enabled: Boolean(flags & 8), shape, ...(roundness !== undefined ? { roundness } : {}), width, height, x, y, angle }
  }
  let mouth: Mouth | undefined
  if (flags & 16) {
    const shape = pickEnum(mouthShapes, r.uint())
    const [curve, width, height, x, y, angle] = [r.fixed(10), r.fixed(10), r.fixed(10), r.fixed(10), r.fixed(10), r.fixed(10)]
    mouth = { enabled: Boolean(flags & 32), shape, curve, width, height, x, y, angle }
  }
  const count = r.uint()
  if (count > 16) throw new Error('Lien invalide')
  const nodes: Node[] = []
  for (let i = 0; i < count; i += 1) {
    const nodeFlags = r.uint()
    const color = nodeFlags & 1 ? r.color() : undefined
    const surface = readSurface(r) as Node['surface']
    const position: [number, number, number] = [r.int(), r.int(), r.int()]
    const rotation: [number, number, number] = [r.int(), r.int(), r.int()]
    nodes.push({
      ...(color ? { color } : {}),
      ...(nodeFlags & 2 ? { followsHead: false } : nodeFlags & 4 ? { followsHead: true } : {}),
      surface,
      position,
      rotation,
    })
  }

  const character: AvatarCharacter = {
    ...(name ? { name } : {}),
    body: { primary, nodes },
    colors,
    ...(outline ? { style: { outline } } : {}),
    face: { eyes, ...(nose ? { nose } : {}), ...(mouth ? { mouth } : {}), perspective },
  }
  const read = readCharacter(character)
  if (!read.ok) throw new Error(`Personnage invalide : ${read.errors[0].path} ${read.errors[0].message}`)
  return read.value as AvatarCharacter
}

// ---------- base64url ----------

const toBase64Url = (bytes: number[]) => {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

const fromBase64Url = (text: string) => {
  const base64 = text.replaceAll('-', '+').replaceAll('_', '/')
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  return Uint8Array.from(binary, c => c.charCodeAt(0))
}

// ---------- links ----------

/**
 * What the address says: a seed (`#s=k3x9`), a character (`#c=…`) or a team (`#t=…~…`).
 * A seed is the shortest: it is used as long as the character is still the one drawn from it.
 */
export type LinkTarget = (
  | { kind: 'seed'; seed: number }
  | { kind: 'character'; code: string }
  | { kind: 'team'; codes: string[] }
) & { material?: Material; pixel?: PixelSettings }

export const linkOf = (target: LinkTarget) => {
  const identity=target.kind === 'seed' ? `s=${target.seed.toString(36)}` : target.kind==='character' ? `c=${target.code}` : `t=${target.codes.join('~')}`
  const p=target.pixel
  const style=target.material?`&m=${target.material}`:''
  return identity+style+(target.material==='pixel'&&p?`&p=${p.resolution},${p.fps},${Number(p.shading)},${Number(p.outline)}`:'')
}

export const parseLink = (hash: string): LinkTarget | null => {
  const [text,...extra] = hash.replace(/^#/, '').split('&')
  const [key, value] = [text.slice(0, 2), text.slice(2)]
  if (!value) return null
  const params=new URLSearchParams(extra.join('&'))
  const material=params.get('m')
  const mode=isMaterial(material)?{material}:{}
  const [resolution,fps,shading,outline]=params.get('p')?.split(',').map(Number)??[]
  const pixel = material==='pixel' && pixelResolutions.some(r=>r===resolution) && [0,8,12,24].includes(fps) && [0,1].includes(shading) && [0,1].includes(outline)
    ? {pixel:{resolution,fps,shading:!!shading,outline:!!outline}} : {}
  const appearance={...mode,...pixel}
  if (key === 's=') {
    const seed = /^[0-9a-z]+$/i.test(value)?parseInt(value,36):NaN
    return Number.isFinite(seed) ? { kind: 'seed', seed, ...appearance } : null
  }
  if (key === 'c=') return { kind: 'character', code: value, ...appearance }
  if (key === 't=') return { kind: 'team', codes: value.split('~').filter(Boolean), ...appearance }
  return null
}
