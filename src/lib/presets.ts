import {
  createAvatarEngine,
  engineFrame,
  renderCharacterFrame,
  seedOfName,
  setEnginePose,
  stopEngine,
  type AvatarCharacter,
} from '@bible-strong/avatar-core'

type Shape = Part['surface']
type Part = AvatarCharacter['body']['nodes'][number]
type Hex = `#${string}`

export type CharacterPreset = {
  id: string
  description: string
  character: AvatarCharacter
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
  {
    id: 'zephyr',
    description: 'Ballon pervenche, reflet doux et ruban pêche',
    character: {
      name: 'Zéphyr',
      body: {
        primary: oval(190, 211, 170),
        nodes: [
          // The knot and curled tip form the silhouette even in one colour.
          part(oval(18, 30, 21), [6, 105, -3], '#686ad1', -17),
          part(oval(27, 16, 15), [-4, 116, 0], '#ffb08f', -18),
          part(oval(29, 17, 15), [22, 118, 1], '#ffb08f', 22),
          part(oval(13, 30, 11), [4, 132, -3], '#ed887d', 29),
          part(oval(11, 28, 10), [20, 133, -2], '#f39b87', -26),
          part(oval(14, 14, 15), [9, 118, 8], '#ffc6a5'),
          // Highlights and blush are editable parts, not a pasted image.
          part(oval(37, 10, 12), [-43, -65, 58], '#cdd2ff', -33),
          part(oval(13, 9, 10), [-21, -77, 62], '#e8e8ff', -19),
          ...mirror(part(oval(22, 12, 12), [58, 25, 68], '#d7a2dc', -5)),
        ],
      },
      colors: { body: '#7b80e4', eyes: '#282955' },
      face: {
        ...face(1.18, .99, 1.06, -.15, 58),
        mouth: { enabled: true, shape: 'curve', curve: 58, width: 23, height: 7, x: -2, y: 29, angle: -7 },
      },
    },
  },
]

/** Compare the designs at the same scale and angle, without random idle turns. */
export const presetScene = (character: AvatarCharacter) => {
  const engine = createAvatarEngine({ seed: seedOfName(character.name ?? 'avatar') })
  stopEngine(engine)
  setEnginePose(engine, { rotation: [0, -8, 0] })
  return renderCharacterFrame(character, engineFrame(engine))
}
