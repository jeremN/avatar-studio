import {
  createAvatarEngine,
  engineFrame,
  renderCharacterFrame,
  seedOfName,
  setEnginePose,
  stopEngine,
  type AvatarCharacter,
} from '@bible-strong/avatar-core'

import { gelPresets } from './gel-characters'
import { piratePresets } from './pirate-characters'
import { glassPresets } from './glass-characters'
import type { Material } from './materials'

type Shape = Part['surface']
type Part = AvatarCharacter['body']['nodes'][number]
type Hex = `#${string}`

export type CharacterPreset = {
  id: string
  description: string
  character: AvatarCharacter
  preferredLook?: Material
}

const oval = (width: number, height: number, depth: number): Shape =>
  ({ type: 'sphere', width, height, depth, roundness: 1 })
const box = (width: number, height: number, depth: number, roundness: number): Shape =>
  ({ type: 'cube', width, height, depth, roundness })
const ear = (width: number, height: number, depth: number): Shape =>
  ({ type: 'cone', width, height, depth, roundness: 0, tipRoundness: 0.7, baseRoundness: 0.5 })
const part = (surface: Shape, position: Part['position'], color: Hex, tilt = 0): Part =>
  ({ surface, position, color, rotation: [0, 0, tilt] })
const mirror = (right: Part): Part[] => {
  const [x, y, z] = right.position
  return [right, { ...right, position: [-x, y, z], rotation: [0, 0, -right.rotation[2] || 0] }]
}
const face = (width: number, height: number, gap: number, shiftY: number, smile = 42): AvatarCharacter['face'] =>
  ({
    eyes: { width, height, gap, shiftY },
    mouth: { enabled: true, shape: 'curve', curve: smile, width: 21, height: 7, x: 0, y: 33, angle: 0 },
    perspective: 1,
  })

type PlushBot = {
  id: string
  name: string
  description: string
  fur: Hex
  shade: Hex
  tuft: Hex
  eyes: Hex
  shell: [number, number, number]
  ear: [number, number, number, number, number]
  eyeSize: [number, number]
  accent: 'crown' | 'side' | 'feet' | 'crest'
}

// The visor is the primary surface so the Studio's own eyes animate on it.
// The plush hood is modelled behind it, using editable volumes, not a texture.
const plushBot = ({
  id, name, description, fur, shade, tuft, eyes, shell,
  ear: [earX, earY, earW, earH, tilt], eyeSize, accent,
}: PlushBot): CharacterPreset => {
  const silhouette = {
    crown: [
      part(oval(53, 42, 30), [-31, -71, -47], fur, -29),
      part(oval(34, 36, 27), [-51, -72, -45], tuft, -33),
    ],
    side: [
      part(oval(55, 37, 32), [79, 45, -43], fur, -29),
      part(oval(34, 24, 24), [92, 48, -40], tuft, -28),
    ],
    feet: mirror(part(oval(45, 28, 37), [58, 65, -44], shade, 11)),
    crest: [
      part(oval(44, 44, 35), [16, -69, -44], fur, 20),
      part(oval(28, 31, 24), [32, -74, -42], tuft, 24),
    ],
  }[accent]
  return {
    id,
    description,
    character: {
      name,
      body: {
        primary: box(119, 72, 50, .79),
        nodes: [
          ...mirror(part(oval(earW, earH, 42), [earX, earY, -61], shade, tilt)),
          ...mirror(part(oval(earW - 13, earH - 12, 30), [earX + 2, earY - 2, -54], tuft, tilt)),
          part(oval(...shell), [0, 3, -64], fur),
          ...silhouette,
          part(box(134, 83, 24, .81), [0, 0, -17], shade),
          // A narrow offset highlight on the glass, above the animated eyes.
          part(oval(34, 5, 6), [-23, -24, 24], '#566078', -8),
        ],
      },
      colors: { body: '#262938', eyes },
      face: { eyes: { width: eyeSize[0], height: eyeSize[1], gap: 1.07, shiftY: .06 }, perspective: 1 },
    },
  }
}

const plushBotPresets: readonly CharacterPreset[] = [
  plushBot({
    id: 'caramel', name: 'Caramel', description: 'Robot peluche rouille, petite mèche de côté',
    fur: '#b87151', shade: '#75453c', tuft: '#d38f6a', eyes: '#ffe5ae',
    shell: [213, 171, 106], ear: [83, -44, 58, 51, -19], eyeSize: [1.01, 1.13], accent: 'crown',
  }),
  plushBot({
    id: 'sesame', name: 'Sésame', description: 'Robot peluche avoine, grandes oreilles douces',
    fur: '#dfbd91', shade: '#987351', tuft: '#f0d7b4', eyes: '#fff1c8',
    shell: [201, 168, 111], ear: [88, -45, 58, 62, -17], eyeSize: [1.13, 1.24], accent: 'side',
  }),
  plushBot({
    id: 'mousse', name: 'Mousse', description: 'Robot peluche sauge, yeux mi-clos',
    fur: '#8fa076', shade: '#55634a', tuft: '#b5c293', eyes: '#edffc6',
    shell: [221, 152, 108], ear: [87, -30, 60, 39, -23], eyeSize: [1.34, .44], accent: 'feet',
  }),
  plushBot({
    id: 'myosotis', name: 'Myosotis', description: 'Robot peluche bleu ardoise, houppette en crête',
    fur: '#748bb4', shade: '#454e74', tuft: '#a6b5d5', eyes: '#e5f5ff',
    shell: [202, 175, 103], ear: [81, -41, 54, 46, -16], eyeSize: [.91, 1.01], accent: 'crest',
  }),
]

// Everyday objects designed as editable volumes, with their own silhouettes.
const objectPresets: readonly CharacterPreset[] = [
  {
    id: 'luciole',
    description: 'Petite lanterne, globe ambré et poignée en arceau',
    character: {
      name: 'Luciole',
      body: {
        primary: oval(147, 147, 99),
        nodes: [
          part(box(148, 31, 96, .72), [0, -68, -12], '#405b60'),
          part(box(164, 37, 105, .68), [0, 68, -7], '#304b52'),
          part(box(139, 16, 94, .72), [0, 83, -5], '#274047'),
          ...mirror(part(oval(14, 53, 14), [35, -101, -11], '#405b60', 11)),
          part(oval(73, 15, 15), [0, -126, -11], '#405b60'),
          ...mirror(part(oval(14, 111, 19), [69, 0, -3], '#4a666a', 6)),
          part(oval(22, 8, 8), [0, 69, 48], '#f4c578'),
        ],
      },
      colors: { body: '#f5bc63', eyes: '#394347' },
      face: face(.79, .95, .88, -.12, 39),
    },
  },
  {
    id: 'bobine',
    description: 'Cassette corail, deux bobines et bandeau crème',
    character: {
      name: 'Bobine',
      body: {
        primary: box(205, 132, 70, .31),
        nodes: [
          part(box(177, 24, 11, .38), [0, -46, 37], '#ffe9bb'),
          ...mirror(part(oval(35, 29, 10), [47, 31, 38], '#743943')),
          ...mirror(part(oval(16, 15, 12), [47, 31, 42], '#ffe9bb')),
          part(box(54, 25, 10, .45), [0, 31, 40], '#934c51'),
          part(box(33, 7, 11, .36), [0, 31, 46], '#592d38'),
          ...mirror(part(oval(9, 9, 10), [86, 51, 35], '#743943')),
        ],
      },
      colors: { body: '#df7772', eyes: '#4c2938' },
      face: { eyes: { width: .84, height: .88, gap: 1.01, shiftY: -.22 }, perspective: 1 },
    },
  },
  {
    id: 'pistil',
    description: 'Petit pot en terre cuite, deux feuilles différentes',
    character: {
      name: 'Pistil',
      body: {
        primary: { type: 'trapezoid', width: 149, height: 139, depth: 112, roundness: 2, topScale: 1.15, bottomScale: .82 },
        nodes: [
          part(box(168, 29, 116, .67), [0, -52, -5], '#b96246'),
          part(oval(139, 22, 90), [0, -66, -13], '#704839'),
          part(oval(14, 84, 16), [1, -94, -15], '#507d54', -10),
          part(oval(38, 72, 22), [28, -112, -15], '#568765', 39),
          part(oval(37, 57, 21), [-25, -101, -9], '#86ae6c', -53),
          part(box(121, 15, 103, .78), [0, 63, -7], '#b96246'),
        ],
      },
      colors: { body: '#df9674', eyes: '#52383c' },
      face: face(.82, .91, .86, -.08, 46),
    },
  },
]

export const characterPresets: readonly CharacterPreset[] = [
  {
    id: 'bulle',
    description: 'Gelée menthe, houppette de travers',
    character: {
      name: 'Bulle',
      body: {
        primary: oval(213, 182, 170),
        nodes: [
          ...mirror(part(oval(50, 60, 38), [96, 38, -20], '#7ecfb6', -22)),
          part(oval(68, 51, 35), [-36, -79, -12], '#9ae1c9', -30),
          part(oval(36, 44, 27), [-57, -101, -11], '#baf0d8', -26),
        ],
      },
      colors: { body: '#7ecfb6', eyes: '#163d37' },
      face: face(1.05, 1.05, .96, -.13),
    },
  },
  {
    id: 'octet',
    description: 'Robot de poche, antenne dorée',
    character: {
      name: 'Octet',
      body: {
        primary: box(192, 174, 152, .33),
        nodes: [
          ...mirror(part(box(41, 63, 35, .59), [98, 1, -22], '#5d80a0')),
          ...mirror(part(oval(16, 29, 13), [113, 1, 1], '#92e8d4')),
          ...mirror(part(box(46, 31, 39, .55), [54, 81, -6], '#30455f')),
          part(box(13, 61, 13, .5), [24, -98, -14], '#6c91b4', 9),
          part(oval(31, 31, 24), [30, -125, -14], '#f8cc72'),
        ],
      },
      colors: { body: '#405c7b', eyes: '#d8fff1' },
      face: face(.91, .88, 1.06, -.06, 28),
    },
  },
  {
    id: 'mochi',
    description: 'Lapin crème, grandes oreilles',
    character: {
      name: 'Mochi',
      body: {
        primary: oval(181, 176, 154),
        nodes: [
          ...mirror(part(oval(48, 96, 30), [51, -99, -13], '#f3e5d5', 13)),
          ...mirror(part(oval(24, 66, 14), [53, -101, 2], '#e7a5a9', 13)),
          ...mirror(part(oval(50, 32, 32), [54, 81, -7], '#e4cbb7')),
        ],
      },
      colors: { body: '#f3e5d5', eyes: '#52394b' },
      face: {
        ...face(1.02, 1.02, 1.04, .01, 50),
        nose: { enabled: true, shape: 'inverted-triangle', roundness: 50, width: 14, height: 9, x: 0, y: 21, angle: 0 },
      },
    },
  },
  {
    id: 'pollen',
    description: 'Soleil miniature, pétales en couronne',
    character: {
      name: 'Pollen',
      body: {
        primary: oval(171, 168, 138),
        nodes: Array.from({ length: 8 }, (_, i) => {
          const a = i * Math.PI / 4
          return part(
            oval(55, 74, 34),
            [Math.round(Math.sin(a) * 97) || 0, Math.round(-Math.cos(a) * 97) || 0, -24],
            i % 2 === 0 ? '#ec9355' : '#f5ad60',
            i * 45 > 180 ? i * 45 - 360 : i * 45,
          )
        }),
      },
      colors: { body: '#f8cb68', eyes: '#57351f' },
      face: face(.99, .99, 1.05, -.13, 64),
    },
  },
  {
    id: 'miso',
    description: 'Chat prune, queue en crochet',
    character: {
      name: 'Miso',
      body: {
        primary: {
          type: 'trapezoid',
          width: 191, height: 171, depth: 151, roundness: 2,
          topScale: .92, bottomScale: 1.08,
        },
        nodes: [
          ...mirror(part(ear(67, 86, 34), [59, -98, -15], '#74588f', 16)),
          ...mirror(part(ear(34, 52, 13), [60, -101, 0], '#d9a1ca', 16)),
          part(oval(49, 37, 32), [98, 54, -24], '#74588f', -28),
          part(oval(39, 61, 26), [119, 36, -25], '#74588f', 20),
          part(oval(30, 34, 24), [113, 12, -24], '#d9a1ca', 30),
        ],
      },
      colors: { body: '#74588f', eyes: '#fff2db' },
      face: {
        ...face(.97, .97, .91, -.08, 36),
        nose: { enabled: true, shape: 'inverted-triangle', roundness: 50, width: 12, height: 8, x: 0, y: 19, angle: 0 },
      },
    },
  },
  {
    id: 'brume',
    description: 'Nuage bleu, contour tout en volutes',
    character: {
      name: 'Brume',
      body: {
        primary: oval(190, 143, 143),
        nodes: [
          part(oval(91, 94, 43), [-43, -53, -23], '#b5cbed', -8),
          part(oval(99, 82, 45), [32, -40, -26], '#b5cbed', 7),
          ...mirror(part(oval(74, 70, 38), [89, 11, -23], '#d7e5f7', -18)),
          ...mirror(part(oval(59, 57, 34), [58, 45, -19], '#b5cbed')),
        ],
      },
      colors: { body: '#b5cbed', eyes: '#294868' },
      face: face(1.07, 1.03, .94, -.17, 47),
    },
  },
  ...plushBotPresets.map(preset=>({...preset,preferredLook:'fur' as const})),
  ...objectPresets,
  ...gelPresets.map(preset => ({ ...preset, preferredLook: 'gel' as const })),
  ...piratePresets.map(preset => ({ ...preset, preferredLook: 'gel' as const })),
  ...glassPresets.map(preset => ({ ...preset, preferredLook: 'glass' as const })),
]

export const presetGroups = [
  { label: 'Galets', ids: glassPresets.map(({ id }): string => id) },
  { label: 'Formes gel', ids: gelPresets.map(({ id }): string => id) },
  { label: 'Équipage pirate', ids: piratePresets.map(({ id }): string => id) },
  { label: 'Objets vivants', ids: objectPresets.map(({ id }) => id) },
  { label: 'Petits persos', ids: characterPresets.slice(0, 6).map(({ id }) => id) },
  { label: 'Robots', ids: plushBotPresets.map(({ id }) => id) },
] as const

/** Compare the designs at the same scale and angle, without random idle turns. */
export const presetFrame = (character: AvatarCharacter) => {
  const engine = createAvatarEngine({ seed: seedOfName(character.name ?? 'avatar') })
  stopEngine(engine)
  setEnginePose(engine, { rotation: [0, -8, 0] })
  return engineFrame(engine)
}
export const presetScene = (character: AvatarCharacter) => renderCharacterFrame(character, presetFrame(character))
