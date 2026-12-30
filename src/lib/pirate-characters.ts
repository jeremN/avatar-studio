import type { AvatarCharacter } from '@bible-strong/avatar-core'

type Part = AvatarCharacter['body']['nodes'][number]
type Shape = Part['surface']
type Hex = `#${string}`
const oval = (width: number, height: number, depth: number): Shape => ({ type: 'sphere', width, height, depth, roundness: 1 })
const box = (width: number, height: number, depth: number, roundness: number): Shape => ({ type: 'cube', width, height, depth, roundness })
const cylinder = (width: number, height: number, depth: number, roundness = .6): Shape => ({ type: 'cylinder', width, height, depth, roundness })
const part = (surface: Shape, position: Part['position'], color: Hex, tilt = 0): Part => ({ surface, position, color, rotation: [0, 0, tilt] })
const mirror = (p: Part): Part[] => [p, { ...p, position: [-p.position[0] || 0, p.position[1], p.position[2]], rotation: [0, 0, -p.rotation[2] || 0] }]
const face = (width = .74, height = .93, gap = .96, shiftY = .01): AvatarCharacter['face'] => ({ eyes: { width, height, gap, shiftY }, perspective: 1 })

// A fantasy crew inspired by adventure manga: original names, silhouettes and editable volumes.
// Accessories are ordinary body nodes; no external artwork, extra runtime or character-specific renderer.
export const piratePresets = [
  {
    id: 'mistral', description: 'Capitaine intrépide, chapeau de paille et ruban rouge',
    character: {
      name: 'Mistral', body: { primary: oval(196, 176, 166), nodes: [
        part(oval(111, 58, 76), [0, -107, -10], '#f4c559', -7),
        part(cylinder(116, 22, 76, .65), [0, -91, 13], '#d63f41', -7),
        part(oval(207, 32, 113), [0, -83, 24], '#f0b744', -7),
      ] }, colors: { body: '#ec5042', eyes: '#fff3de' }, face: face(.72, .96, .91, .04),
    } as AvatarCharacter,
  },
  {
    id: 'jade-bretteur', description: 'Bretteur de jade, bandana noué et boucle dorée',
    character: {
      name: 'Jade', body: { primary: box(192, 182, 161, .87), nodes: [
        part(oval(192, 34, 102), [0, -70, 55], '#183e34', 6),
        part(box(56, 20, 20, .58), [-100, -67, 10], '#235c49', -32),
        part(oval(43, 21, 20), [-111, -46, 8], '#235c49', 33),
        part(oval(16, 29, 16), [96, 25, 16], '#fbc653', -4),
        part(oval(12, 24, 13), [88, 39, 20], '#fbc653', -6),
      ] }, colors: { body: '#31bb68', eyes: '#103d35' }, face: face(.84, .61, .98, .07),
    } as AvatarCharacter,
  },
  {
    id: 'mangue', description: 'Navigatrice, casquette orange et boussole turquoise',
    character: {
      name: 'Mangue', body: { primary: oval(181, 184, 155), nodes: [
        part(oval(108, 48, 65), [-21, -93, -15], '#f5ac37', -14),
        part(oval(78, 20, 35), [-54, -75, 38], '#f5ac37', -14),
        part(oval(75, 24, 28), [9, 75, 24], '#148caa', 10),
        part(oval(38, 40, 16), [84, 36, 16], '#e6b747', -8),
        part(oval(26, 27, 11), [88, 36, 26], '#e5f7df', -8),
        part(box(7, 18, 8, .38), [91, 36, 33], '#24677b', 32),
      ] }, colors: { body: '#fd8737', eyes: '#522329' }, face: face(.75, .88, .91, -.02),
    } as AvatarCharacter,
  },
  {
    id: 'ramille', description: 'Petit médecin de bord, bois de renne et toque azur',
    character: {
      name: 'Ramille', body: { primary: oval(183, 166, 154), nodes: [
        ...mirror(part(oval(38, 50, 30), [77, -57, -22], '#c98c54', -28)),
        ...mirror(part(oval(20, 64, 24), [83, -101, -23], '#966e4e', -18)),
        ...mirror(part(oval(18, 33, 22), [104, -119, -25], '#966e4e', -42)),
        ...mirror(part(oval(17, 26, 22), [70, -129, -25], '#966e4e', 24)),
        part(box(114, 55, 74, .83), [0, -98, 4], '#42a9dc'),
        part(oval(130, 23, 73), [0, -76, 19], '#4279b6'),
        part(oval(33, 33, 12), [0, -100, 39], '#fbf4e1'),
        part(box(6, 18, 7, .28), [0, -100, 46], '#4279b6'),
        part(box(18, 6, 7, .28), [0, -100, 47], '#4279b6'),
      ] }, colors: { body: '#d887ba', eyes: '#3d2547' }, face: face(.79, .84, 1.01, .04),
    } as AvatarCharacter,
  },
  {
    id: 'safran', description: 'Cuisinier de bord, toque crème et nœud safran',
    character: {
      name: 'Safran', body: { primary: { type: 'capsule', width: 170, height: 190, depth: 154, roundness: 1 }, nodes: [
        part(box(94, 41, 58, .54), [0, -100, -5], '#f7ecdc'),
        part(oval(68, 53, 56), [0, -120, -13], '#fff8e9'),
        ...mirror(part(oval(57, 48, 48), [36, -117, -13], '#fff8e9', -10)),
        part(box(99, 13, 61, .68), [0, -83, 17], '#e6b74e'),
        ...mirror(part(oval(41, 22, 18), [17, 81, 35], '#e6b74e', 19)),
        part(oval(18, 22, 19), [0, 81, 42], '#f2ce64'),
      ] }, colors: { body: '#2c64d6', eyes: '#fff8e6' }, face: face(.69, 1.02, .92, .03),
    } as AvatarCharacter,
  },
  {
    id: 'nocturne', description: 'Musicien fantôme, chapeau haut-de-forme et nœud prune',
    character: {
      name: 'Nocturne', body: { primary: { type: 'trapezoid', width: 186, height: 178, depth: 157, roundness: 1.9, topScale: .92, bottomScale: 1.07 }, nodes: [
        part(cylinder(93, 62, 70, .31), [-9, -111, -3], '#312144', -9),
        part(cylinder(101, 15, 70, .42), [-7, -91, 3], '#bd6dc4', -9),
        part(oval(142, 22, 90), [-4, -78, 20], '#312144', -9),
        ...mirror(part(oval(39, 26, 20), [20, 71, 35], '#733c92', 25)),
        part(oval(18, 19, 17), [0, 71, 44], '#a45bbd'),
      ] }, colors: { body: '#e8e4ed', eyes: '#322743' }, face: { ...face(.87, .92, 1.05, -.01), nose: { enabled: true, shape: 'inverted-triangle', roundness: 55, width: 10, height: 8, x: 0, y: 20, angle: 0 }, mouth: { enabled: true, shape: 'rounded', curve: 0, width: 25, height: 6, x: 0, y: 34, angle: 0 } },
    } as AvatarCharacter,
  },
] as const
