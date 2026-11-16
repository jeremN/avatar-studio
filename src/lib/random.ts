import type { AvatarCharacter } from '@bible-strong/avatar-core'

// "Surprise me": a character drawn from a seed. The same seed always gives the same character,
// so a seed alone is a complete link. Everything stays inside the house style of the engine:
// standard eyes, flat colours, soft shapes, parts flattened behind the head.

type Hex = `#${string}`
type Node = AvatarCharacter['body']['nodes'][number]
type Primary = AvatarCharacter['body']['primary']

/** mulberry32: small, fast, and good enough for picking shapes. */
export const rng = (seed: number) => {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    range: (min: number, max: number) => min + next() * (max - min),
    int: (min: number, max: number) => Math.floor(min + next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    chance: (p: number) => next() < p,
  }
}
export type Rng = ReturnType<typeof rng>

export const randomSeed = () => Math.floor(Math.random() * 0x7fffffff)

// Palettes: a body, an accent for one or two parts, and eyes that read on the body.
export const palettes: readonly { name: string; body: Hex; accent: Hex; eyes: Hex }[] = [
  { name: 'Myrtille', body: '#5b7fe5', accent: '#c9d6ff', eyes: '#16213f' },
  { name: 'Mandarine', body: '#f08a3c', accent: '#fff1e2', eyes: '#2a1608' },
  { name: 'Menthe', body: '#5cc8a1', accent: '#e4fff4', eyes: '#0f3328' },
  { name: 'Framboise', body: '#e85a7a', accent: '#ffe0e8', eyes: '#3a0f1b' },
  { name: 'Citron', body: '#f2cf3d', accent: '#fff8d6', eyes: '#3a2e05' },
  { name: 'Lavande', body: '#a98be8', accent: '#efe6ff', eyes: '#24164a' },
  { name: 'Nuit', body: '#22252b', accent: '#5b7fe5', eyes: '#ffffff' },
  { name: 'Argile', body: '#c9744f', accent: '#f6d8c6', eyes: '#ffffff' },
  { name: 'Lagon', body: '#2fb3d1', accent: '#d8f6ff', eyes: '#083240' },
  { name: 'Mousse', body: '#7ea04a', accent: '#e9f3d6', eyes: '#1d2a0c' },
  { name: 'Corail', body: '#ff7a6b', accent: '#ffe7d9', eyes: '#3d0f0a' },
  { name: 'Ardoise', body: '#5d6b82', accent: '#f2c14e', eyes: '#ffffff' },
  { name: 'Nuage', body: '#eef1f6', accent: '#ffb4c2', eyes: '#1d2230' },
  { name: 'Prune', body: '#6b3f8f', accent: '#ffcf6b', eyes: '#ffffff' },
]

// `|| 0` turns -0 into 0, so a character survives a trip through JSON or a link unchanged.
const round = (value: number) => Math.round(value) || 0

const primaries: readonly ((r: Rng) => { primary: Primary; shiftY: number })[] = [
  r => {
    const size = round(r.range(200, 240))
    return {
      primary: {
        type: 'sphere',
        width: size,
        height: round(size * r.range(0.9, 1)),
        depth: round(size * r.range(0.85, 1)),
        roundness: 1,
      },
      shiftY: round(r.range(-12, 6)) / 100,
    }
  },
  r => ({
    primary: {
      type: 'cube',
      width: round(r.range(200, 225)),
      height: round(r.range(195, 220)),
      depth: round(r.range(180, 205)),
      roundness: round(r.range(55, 95)) / 100,
    },
    shiftY: round(r.range(-8, 4)) / 100,
  }),
  r => ({
    primary: {
      type: 'capsule',
      width: round(r.range(180, 205)),
      height: round(r.range(225, 260)),
      depth: round(r.range(175, 200)),
      roundness: 1,
    },
    shiftY: round(r.range(-14, -4)) / 100,
  }),
  r => ({
    // A drop, a lemon or a rice ball.
    primary: {
      type: 'cone',
      width: round(r.range(225, 250)),
      height: round(r.range(225, 255)),
      depth: round(r.range(195, 220)),
      roundness: 0,
      morphRoundness: round(r.range(100, 125)) / 100,
      tipRoundness: round(r.range(70, 200)) / 100,
      baseRoundness: round(r.range(120, 200)) / 100,
    },
    shiftY: round(r.range(16, 21)) / 100,
  }),
  r => ({
    primary: {
      type: 'trapezoid',
      width: round(r.range(205, 230)),
      height: round(r.range(195, 215)),
      depth: round(r.range(180, 200)),
      roundness: round(r.range(150, 300)) / 100,
      topScale: round(r.range(78, 92)) / 100,
      bottomScale: round(r.range(100, 112)) / 100,
    },
    shiftY: round(r.range(-4, 6)) / 100,
  }),
  r => ({
    primary: {
      type: 'cylinder',
      width: round(r.range(205, 235)),
      height: round(r.range(205, 240)),
      depth: round(r.range(190, 210)),
      roundness: round(r.range(60, 140)) / 100,
      morphRoundness: round(r.range(30, 90)) / 100,
    },
    shiftY: round(r.range(-6, 4)) / 100,
  }),
]

const sphere = (width: number, height: number, depth: number) => ({
  type: 'sphere' as const,
  width: round(width),
  height: round(height),
  depth: round(depth),
  roundness: 1,
})

const neg = (value: number) => (value === 0 ? 0 : -value)

/** A pair of parts mirrored on x. */
const pair = (node: Node): Node[] => [
  node,
  {
    ...node,
    position: [neg(node.position[0]), node.position[1], node.position[2]],
    rotation: [node.rotation[0], neg(node.rotation[1]), neg(node.rotation[2])],
  },
]

type Ctx = { r: Rng; w: number; h: number; accent: Hex }
export type Feature = { name: string; label: string; zone: 'top' | 'side' | 'bottom' | 'ring' | 'back'; make: (c: Ctx) => Node[] }

export const features: readonly Feature[] = [
  {
    name: 'round-ears',
    label: 'Oreilles rondes',
    zone: 'top',
    make: ({ r, w, h, accent }) => {
      const size = r.range(70, 95)
      const ear: Node = {
        surface: sphere(size, size, size * 0.45),
        position: [round(w * 0.36), round(-h * 0.34), -18],
        rotation: [0, 0, 0],
      }
      const inner: Node | null = r.chance(0.5)
        ? {
            color: accent,
            surface: sphere(size * 0.55, size * 0.55, size * 0.2),
            position: [round(w * 0.36), round(-h * 0.34), -12],
            rotation: [0, 0, 0],
          }
        : null
      return [...pair(ear), ...(inner ? pair(inner) : [])]
    },
  },
  {
    name: 'pointy-ears',
    label: 'Oreilles pointues',
    zone: 'top',
    make: ({ r, w, h, accent }) => {
      const lean = round(r.range(12, 26))
      const ear: Node = {
        surface: {
          type: 'cone',
          width: round(r.range(75, 92)),
          height: round(r.range(95, 120)),
          depth: 32,
          roundness: 0,
          tipRoundness: round(r.range(30, 80)) / 100,
          baseRoundness: 0.4,
        },
        position: [round(-w * 0.3), round(-h * 0.38), -16],
        rotation: [0, 0, -lean],
      }
      const inner: Node = {
        color: accent,
        surface: { type: 'cone', width: 46, height: 60, depth: 14, roundness: 0, tipRoundness: 0.5, baseRoundness: 0.4 },
        position: [round(-w * 0.3), round(-h * 0.38) + 8, -8],
        rotation: [0, 0, -lean],
      }
      return r.chance(0.6) ? [...pair(ear), ...pair(inner)] : pair(ear)
    },
  },
  {
    name: 'antenna',
    label: 'Antenne',
    zone: 'top',
    make: ({ r, h, accent }) => {
      // The ball stays inside the picture, even on a tall body.
      const stem = round(Math.min(r.range(50, 70), Math.max(26, 150 - h / 2)))
      return [
        {
          surface: { type: 'cylinder', width: 12, height: stem, depth: 12, roundness: 0.4 },
          position: [0, round(-h / 2 - stem / 2 + 14), -10],
          rotation: [0, 0, 0],
        },
        {
          color: accent,
          surface: sphere(30, 30, 30),
          position: [0, round(-h / 2 - stem + 10), -10],
          rotation: [0, 0, 0],
        },
      ]
    },
  },
  {
    name: 'tuft',
    label: 'Houppette',
    zone: 'top',
    make: ({ r, h }) => {
      const count = r.int(2, 3)
      return Array.from({ length: count }, (_, i): Node => {
        const t = count === 1 ? 0 : i / (count - 1) - 0.5
        return {
          surface: { type: 'cone', width: 44, height: round(r.range(60, 80)), depth: 26, roundness: 0, tipRoundness: 0.6, baseRoundness: 0.5 },
          position: [round(t * 50), round(-h * 0.48), -14],
          rotation: [0, 0, round(t * 50)],
        }
      })
    },
  },
  {
    name: 'horns',
    label: 'Cornes',
    zone: 'top',
    make: ({ r, w, h, accent }) =>
      pair({
        color: accent,
        surface: { type: 'cone', width: 34, height: round(r.range(50, 70)), depth: 34, roundness: 0, tipRoundness: 0.5, baseRoundness: 0.3 },
        position: [round(-w * 0.24), round(-h * 0.46), -6],
        rotation: [0, 0, -18],
      }),
  },
  {
    name: 'feet',
    label: 'Pieds',
    zone: 'bottom',
    make: ({ r, w, h }) =>
      pair({
        surface: sphere(r.range(70, 90), r.range(44, 56), r.range(60, 80)),
        position: [round(w * 0.3), round(h * 0.42), -10],
        rotation: [0, 0, 15],
      }),
  },
  {
    name: 'arms',
    label: 'Bras',
    zone: 'side',
    make: ({ r, w }) =>
      pair({
        surface: sphere(r.range(42, 54), r.range(66, 82), r.range(38, 48)),
        position: [round(w * 0.5), round(r.range(10, 30)), -14],
        rotation: [0, 0, -28],
      }),
  },
  {
    name: 'rays',
    label: 'Rayons',
    zone: 'ring',
    make: ({ r, w, h }) => {
      const count = r.pick([6, 8, 10])
      const size = r.range(46, 58)
      const reach = Math.min(Math.max(w, h) * 0.55, 140 - size / 2)
      return Array.from({ length: count }, (_, i): Node => {
        const a = (i / count) * Math.PI * 2
        return {
          surface: sphere(size, size, size * 0.45),
          position: [round(Math.sin(a) * reach), round(-Math.cos(a) * reach), -20],
          rotation: [0, 0, 0],
        }
      })
    },
  },
  {
    name: 'puffs',
    label: 'Nuage',
    zone: 'back',
    make: ({ r, w, h }) =>
      Array.from({ length: 4 }, (_, i): Node => {
        const a = -Math.PI * 0.9 + (i / 3) * Math.PI * 0.8
        const size = r.range(90, 120)
        return {
          surface: sphere(size, size * 0.9, size * 0.6),
          position: [round(Math.cos(a) * w * 0.42), round(Math.sin(a) * h * 0.36), -24],
          rotation: [0, 0, 0],
        }
      }),
  },
]

export type GenerateOptions = {
  name?: string
  /** Forces a body shape (an index into the shapes), for a team that looks like one family. */
  shape?: number
  /** Forces a palette (an index into `palettes`). */
  palette?: number
}

export const shapeCount = primaries.length

/** A character from a seed. */
export const generateCharacter = (seed: number, options: GenerateOptions = {}): AvatarCharacter => {
  const r = rng(seed)
  const pickedPalette = r.pick(palettes)
  const pickedShape = r.pick(primaries)
  const palette = options.palette === undefined ? pickedPalette : palettes[options.palette % palettes.length]
  const { primary, shiftY } = (options.shape === undefined ? pickedShape : primaries[options.shape % primaries.length])(r)
  const ctx: Ctx = { r, w: primary.width, h: primary.height, accent: palette.accent }

  // Zero to two features, never two in the same zone.
  const count = r.pick([0, 1, 1, 1, 2, 2])
  const nodes: Node[] = []
  const used = new Set<string>()
  for (let i = 0; i < count; i += 1) {
    const feature = r.pick(features)
    if (used.has(feature.zone)) continue
    if (feature.zone === 'ring' && nodes.length) continue
    used.add(feature.zone)
    nodes.push(...feature.make(ctx))
  }

  const eyeSize = round(r.range(90, 115)) / 100
  return {
    name: options.name ?? nameOf(seed),
    body: { primary, nodes: nodes.slice(0, 16) },
    colors: { body: palette.body, eyes: palette.eyes },
    face: {
      eyes: { width: eyeSize, height: eyeSize, gap: round(r.range(90, 120)) / 100, shiftY },
      perspective: 1,
    },
  }
}

const syllables = ['po', 'ki', 'lu', 'mo', 'za', 'bi', 'nu', 'to', 'ri', 'pa', 'fi', 'do', 'ya', 'mi', 'zo', 'be']

/** A short, friendly name from a seed. */
export const nameOf = (seed: number) => {
  const r = rng(seed ^ 0x9e3779b9)
  const text = Array.from({ length: r.int(2, 3) }, () => r.pick(syllables)).join('')
  return text[0].toUpperCase() + text.slice(1)
}

/** Parts for a feature, sized for a character: the editor's "add a part". */
export const featureNodes = (character: Readonly<AvatarCharacter>, name: string, seed = randomSeed()) => {
  const feature = features.find(f => f.name === name)
  if (!feature) return []
  const accent = palettes.find(p => p.body === character.colors.body)?.accent ?? '#ffffff'
  return feature.make({
    r: rng(seed),
    w: character.body.primary.width,
    h: character.body.primary.height,
    accent: accent as Hex,
  })
}

/**
 * A team: characters that look like one family. They share a body shape and their palettes sit
 * next to each other, while each keeps its own parts, proportions and name.
 */
export const generateTeam = (seed: number, size = 4): AvatarCharacter[] => {
  const r = rng(seed)
  const shape = r.int(0, primaries.length - 1)
  const firstPalette = r.int(0, palettes.length - 1)
  const step = r.pick([1, 2, 3, 5])
  return Array.from({ length: size }, (_, i) =>
    generateCharacter(Math.floor(r.next() * 0x7fffffff), {
      shape: r.chance(0.75) ? shape : undefined,
      palette: (firstPalette + i * step) % palettes.length,
    })
  )
}
