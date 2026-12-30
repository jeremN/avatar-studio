import type { AvatarCharacter } from '@bible-strong/avatar-core'

type Part = AvatarCharacter['body']['nodes'][number]
type Shape = Part['surface']
type Hex = `#${string}`
const oval = (width: number, height: number, depth: number): Shape => ({ type: 'sphere', width, height, depth, roundness: 1 })
const box = (width: number, height: number, depth: number, roundness: number): Shape => ({ type: 'cube', width, height, depth, roundness })
const cylinder = (width: number, height: number, depth: number, roundness = .6): Shape => ({ type: 'cylinder', width, height, depth, roundness })
const taper = (width: number, height: number, depth: number): Shape => ({ type: 'cone', width, height, depth, roundness: 0, tipRoundness: .8, baseRoundness: .7 })
const part = (surface: Shape, position: Part['position'], color: Hex, tilt = 0): Part => ({ surface, position, color, rotation: [0, 0, tilt] })
const mirror = (p: Part): Part[] => [p, { ...p, position: [-p.position[0] || 0, p.position[1], p.position[2]], rotation: [0, 0, -p.rotation[2] || 0] }]
const face = (width = .74, height = .93, gap = .96, shiftY = .01, smile?: number): AvatarCharacter['face'] => ({
  eyes: { width, height, gap, shiftY }, perspective: 1,
  ...(smile === undefined ? {} : { mouth: { enabled: true, shape: 'curve' as const, curve: smile, width: 28, height: 8, x: 0, y: 33, angle: 0 } }),
})

// A fantasy crew inspired by adventure manga: original names, silhouettes and editable volumes.
// Each model has a different face and a distinctive profile, not just a colored sphere with a hat.
// Accessories are ordinary body nodes; no external artwork or character-specific renderer.
export const piratePresets = [
  {
    id: 'mistral', description: 'Capitaine intrépide, chapeau de paille, cicatrice et grand sourire',
    character: {
      name: 'Mistral', body: { primary: { type: 'trapezoid', width: 191, height: 174, depth: 165, roundness: 1.8, topScale: .91, bottomScale: 1.08 }, nodes: [
        part(oval(156, 80, 107), [0, -59, -35], '#242338'),
        ...[-61,-34,22,55].map((x,i) => part(oval(51, 42+i%2*9, 33), [x, -65, 36], '#242338', x < 0 ? 23 : -20)),
        part(cylinder(111, 58, 76, .68), [0, -108, -12], '#e8b44c', -7),
        part(cylinder(118, 17, 81, .59), [0, -88, 31], '#bb3445', -7),
        part(oval(210, 31, 123), [0, -77, 29], '#f3c362', -7),
        part(oval(17, 4, 8), [-39, 25, 82], '#8f4440', -18),
        part(oval(4, 10, 7), [-39, 25, 85], '#8f4440', 13),
        ...mirror(part(oval(43, 30, 30), [59, 66, 30], '#c63d43', -25)),
      ] }, colors: { body: '#f19952', eyes: '#292335' }, face: face(.81, 1.04, .91, .02, 75),
    } as AvatarCharacter,
  },
  {
    id: 'jade-bretteur', description: 'Bretteur de jade, crête verte, bandeau sombre, boucles dorées et regard déterminé',
    character: {
      name: 'Jade', body: { primary: box(188, 171, 162, .61), nodes: [
        ...[-45,-18,14,43].map((x,i) => part(taper(56, 49+i%2*14, 43), [x, -85-i%2*5, -12], i%2 ? '#359b58' : '#52bd66', x < 0 ? -12 : 13)),
        part(box(189, 27, 105, .52), [0, -64, 59], '#234638', 5),
        part(oval(57, 22, 23), [-104, -61, 8], '#234638', -29),
        part(oval(41, 19, 20), [-109, -43, 8], '#234638', 35),
        ...[21,36,51].map(y => part(oval(14, 26, 13), [96, y, 21], '#eac351', -7)),
        part(oval(5, 23, 8), [-36, 5, 84], '#335342', 18),
        part(box(105, 22, 32, .75), [0, 70, 38], '#275c44', -6),
      ] }, colors: { body: '#37a761', eyes: '#123628' }, face: face(.86, .58, .98, .10, -31),
    } as AvatarCharacter,
  },
  {
    id: 'mangue', description: 'Navigatrice, cheveux de cuivre, foulard marin et boussole',
    character: {
      name: 'Mangue', body: { primary: oval(171, 184, 155), nodes: [
        part(oval(152, 167, 107), [0, -19, -53], '#d75d24'),
        ...mirror(part(oval(62, 148, 42), [67, 2, -15], '#ec7c30', 14)),
        part(oval(139, 66, 68), [-8, -77, 22], '#f39535', -16),
        part(oval(89, 49, 35), [-41, -46, 60], '#f4a54b', -35),
        part(oval(57, 39, 27), [43, -66, 48], '#f39535', 39),
        part(oval(112, 22, 29), [0, 82, 29], '#136d89', 8),
        part(oval(33, 39, 18), [95, 31, 13], '#ca9942', -9),
        part(oval(22, 26, 12), [99, 31, 24], '#fff0c3', -9),
        part(box(7, 18, 8, .38), [102, 31, 32], '#265d67', 32),
      ] }, colors: { body: '#31b6b5', eyes: '#193948' }, face: face(.78, .96, .91, .08, 48),
    } as AvatarCharacter,
  },
  {
    id: 'ramille', description: 'Petit médecin de bord, grands bois, oreilles et chapeau framboise',
    character: {
      name: 'Ramille', body: { primary: oval(166, 152, 149), nodes: [
        ...mirror(part(oval(51, 46, 29), [72, -43, -16], '#a96138', -30)),
        ...mirror(part(oval(26, 24, 20), [78, -43, -3], '#db986d', -30)),
        ...mirror(part(oval(23, 77, 25), [86, -90, -23], '#805034', 24)),
        ...mirror(part(oval(19, 44, 24), [109, -113, -25], '#805034', 44)),
        ...mirror(part(oval(18, 36, 22), [78, -119, -25], '#805034', -29)),
        part(box(117, 67, 79, .84), [0, -96, 7], '#dd427e'),
        part(oval(146, 25, 81), [0, -64, 31], '#b93265'),
        part(oval(41, 41, 13), [0, -95, 49], '#fcf2d9'),
        part(box(9, 26, 8, .28), [0, -95, 58], '#356599'),
        part(box(26, 9, 8, .28), [0, -95, 59], '#356599'),
        part(oval(25, 18, 15), [0, 20, 77], '#356599'),
      ] }, colors: { body: '#c88b55', eyes: '#372536' }, face: face(.88, 1.04, .99, -.03, 39),
    } as AvatarCharacter,
  },
  {
    id: 'safran', description: 'Cuisinier de bord, mèche blonde asymétrique et veste marine',
    character: {
      name: 'Safran', body: { primary: { type: 'capsule', width: 172, height: 195, depth: 150, roundness: 1 }, nodes: [
        part(oval(147, 75, 96), [-9, -73, -13], '#e8b343', -17),
        part(oval(107, 46, 42), [-24, -57, 57], '#f3c654', -30),
        part(oval(63, 91, 33), [-46, -26, 68], '#eeb84b', -24),
        part(oval(33, 61, 26), [-61, -8, 64], '#e4aa36', -15),
        part(oval(69, 36, 30), [32, -65, 40], '#f1c257', 15),
        ...mirror(part(box(39, 44, 23, .62), [35, 75, 44], '#f5efdc', -19)),
        part(box(18, 50, 20, .58), [0, 77, 56], '#ad475e', 0),
        part(box(20, 19, 21, .5), [0, 53, 56], '#ad475e', 0),
      ] }, colors: { body: '#34518c', eyes: '#fff3da' }, face: face(.72, .94, .94, .04, 25),
    } as AvatarCharacter,
  },
  {
    id: 'nocturne', description: 'Musicien fantôme, afro sombre, crâne ivoire, haut-de-forme et nœud prune',
    character: {
      name: 'Nocturne', body: { primary: { type: 'trapezoid', width: 151, height: 157, depth: 131, roundness: 1.55, topScale: 1.05, bottomScale: .82 }, nodes: [
        part(oval(209, 195, 115), [0, -27, -72], '#262437'),
        ...[-65,-34,0,34,65].map((x,i) => part(oval(78, 74, 66), [x, -66-Math.round(19*(1-Math.abs(x)/65)), -46], i%2 ? '#2e293b' : '#262437')),
        ...mirror(part(oval(64, 89, 52), [85, -23, -40], '#29253a')),
        part(cylinder(70, 49, 61, .38), [26, -115, -3], '#392649', 15),
        part(cylinder(75, 14, 62, .5), [23, -94, 10], '#a869af', 15),
        part(oval(112, 22, 75), [20, -86, 21], '#392649', 15),
        ...mirror(part(oval(42, 24, 23), [20, 69, 35], '#a85bad', 24)),
        part(oval(19, 19, 19), [0, 69, 42], '#c47ac7'),
      ] }, colors: { body: '#f2e7d4', eyes: '#322743' }, face: {
        ...face(.97, .87, .96, -.10),
        nose: { enabled: true, shape: 'inverted-triangle', roundness: 35, width: 12, height: 10, x: 0, y: 17, angle: 0 },
        mouth: { enabled: true, shape: 'rounded', curve: 0, width: 28, height: 9, x: 0, y: 32, angle: 0 },
      },
    } as AvatarCharacter,
  },
] as const
