import type { AvatarCharacter } from '@bible-strong/avatar-core'
import { nameOf, rng, type Rng } from './random'

type Hex = `#${string}`
type Shape = AvatarCharacter['body']['primary']
type Part = AvatarCharacter['body']['nodes'][number]
const oval = (width: number, height: number, depth: number): Part['surface'] => ({ type: 'sphere', width, height, depth, roundness: 1 })
const box = (width: number, height: number, depth: number, roundness: number): Part['surface'] => ({ type: 'cube', width, height, depth, roundness })
const part = (surface: Part['surface'], position: Part['position'], color: Hex, tilt = 0): Part => ({ surface, position, color, rotation: [0, 0, tilt] })
const pair = (node: Part): Part[] => [node, { ...node, position: [-node.position[0] || 0, node.position[1], node.position[2]], rotation: [0, 0, -node.rotation[2] || 0] }]
const shapes: readonly Shape[] = [
  oval(205, 184, 176), box(194, 193, 172, .89),
  { type: 'cone', width: 209, height: 207, depth: 176, roundness: 0, tipRoundness: 1.55, baseRoundness: 1.65, morphRoundness: 1.1 },
  { type: 'capsule', width: 170, height: 198, depth: 156, roundness: 1 },
  { type: 'diamond', width: 209, height: 198, depth: 167, roundness: 1.65 },
  { type: 'trapezoid', width: 202, height: 180, depth: 174, roundness: 1.85, topScale: .74, bottomScale: 1.06 },
]
export const gelPalettes: readonly { body: Hex; accent: Hex; eyes: Hex }[] = [
  { body: '#e32f78', accent: '#ffac28', eyes: '#fff5e3' },
  { body: '#4d43e8', accent: '#ffdf36', eyes: '#f5ffff' },
  { body: '#10ad9c', accent: '#f6df72', eyes: '#092d36' },
  { body: '#f68926', accent: '#6036ce', eyes: '#421837' },
  { body: '#57c825', accent: '#8f4ffd', eyes: '#19362d' },
  { body: '#8a38de', accent: '#ff7d9f', eyes: '#fff5f9' },
  { body: '#137ee7', accent: '#f37cc7', eyes: '#efffff' },
  { body: '#e94437', accent: '#4fddbb', eyes: '#fff9e8' },
]
type Ctx = { w: number; h: number; body: Hex; accent: Hex; r: Rng }
const top = ({ h }: Ctx) => -Math.round(h * .42)
const accessories: readonly ((c: Ctx) => Part[])[] = [
  () => [],
  // Two plump leaves, not a separate sprite: they follow the character's pose.
  c => [part(oval(14, 39, 13), [0, top(c) - 13, -16], c.body), ...pair(part(oval(48, 26, 24), [22, top(c) - 34, -17], c.accent, -28))],
  c => pair(part(oval(49, 55, 39), [Math.round(c.w * .34), top(c)-14, -25], c.body, -16)),
  c => [part(oval(16, 43, 16), [39, top(c) - 14, -17], c.accent, 22), part(oval(37, 37, 33), [47, top(c) - 34, -16], c.accent)],
  c => [part(oval(76, 43, 39), [-23, top(c) - 23, -18], c.accent, -20), part(oval(38, 40, 29), [-46, top(c) - 30, -18], c.accent, -30)],
  c => pair(part(oval(43, 66, 34), [Math.round(c.w * .51), 4, -10], c.accent, -12)),
  c => [part(box(105, 25, 30, .71), [0, top(c) - 1, -14], c.accent), ...[-34, 0, 34].map((x,i) => part({ type: 'cone', width: 42, height: i === 1 ? 47 : 36, depth: 25, roundness: 0, tipRoundness: .75, baseRoundness: .7 }, [x, top(c) - 24, -16], c.accent, Math.round(x / 4)))],
  c => [part(oval(76, 21, 21), [0, Math.round(c.h * .43), 31], c.accent, -12)],
]
const eyes = [
  { width: .68, height: 1.01, gap: .92, shiftY: -.05 },
  { width: .79, height: .84, gap: .96, shiftY: -.02 },
  { width: .83, height: .54, gap: 1.02, shiftY: -.06 },
  { width: .65, height: 1.16, gap: .90, shiftY: -.02 },
] as const

export type GelOptions = { name?: string; shape?: number; palette?: number; accessory?: number; expression?: number }
export const generateGelCharacter = (seed: number, options: GelOptions = {}): AvatarCharacter => {
  const r = rng(seed)
  const primary = { ...shapes[options.shape ?? r.int(0, shapes.length - 1)] }
  const palette = gelPalettes[options.palette ?? r.int(0, gelPalettes.length - 1)]
  const accessoryIndex = options.accessory ?? r.int(0, accessories.length - 1)
  const accessory = accessories[accessoryIndex]
  const expression = eyes[options.expression ?? r.int(0, eyes.length - 1)]
  const ctx = { w: primary.width, h: primary.height, body: palette.body, accent: palette.accent, r }
  const nodes = accessory(ctx)
  // Mix independent zones, never stack two headpieces on each other. Curated models stay exact.
  if (options.accessory === undefined && accessoryIndex !== 0 && r.chance(.36)) {
    const side = accessoryIndex === 5 || accessoryIndex === 7
    nodes.push(...accessories[r.pick(side ? [1,2,3,4,6] : [5,7])](ctx))
  }
  // The face belongs to the primary geometry, so normal state/gesture animation still works.
  return { name: options.name ?? nameOf(seed), body: { primary, nodes }, colors: { body: palette.body, eyes: palette.eyes }, face: { eyes: { ...expression, shiftY: primary.type === 'cone' ? .16 : expression.shiftY }, perspective: 1 } }
}

export const gelPresets = [
  { id: 'rubis', description: 'Gel framboise, mèche souple', character: generateGelCharacter(1, { name: 'Rubis', shape: 0, palette: 0, accessory: 4, expression: 0 }) },
  { id: 'azur', description: 'Gel indigo, oreilles rondes', character: generateGelCharacter(2, { name: 'Azur', shape: 1, palette: 1, accessory: 2, expression: 3 }) },
  { id: 'pepino', description: 'Goutte lagon, deux feuilles lumineuses', character: generateGelCharacter(3, { name: 'Pépino', shape: 2, palette: 2, accessory: 1, expression: 1 }) },
  { id: 'solstice', description: 'Gel mandarine, petite antenne', character: generateGelCharacter(4, { name: 'Solstice', shape: 3, palette: 3, accessory: 3, expression: 0 }) },
  { id: 'cristal', description: 'Prisme violet, couronne souple', character: generateGelCharacter(5, { name: 'Cristal', shape: 4, palette: 5, accessory: 6, expression: 2 }) },
  { id: 'zest', description: 'Gel anis, deux petites poignées', character: generateGelCharacter(6, { name: 'Zest', shape: 5, palette: 4, accessory: 5, expression: 1 }) },
] as const
