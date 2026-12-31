import type { Finish } from 'botijo'

// The shared artistic vocabulary. A material changes the way a model is drawn,
// never its identity, body, accessories, sculpt, eyes or animation.
export const materials = [
  { id: 'vector', label: 'Lisse', detail: 'Aplat', botijo: 'flat' },
  { id: 'matte', label: 'Mat', detail: 'Céramique douce', botijo: 'matte' },
  { id: 'gel', label: 'Gel 3D', detail: 'Brillant', botijo: 'gloss' },
  { id: 'glass', label: 'Verre', detail: 'Translucide', botijo: 'glass' },
  { id: 'pearl', label: 'Nacre', detail: 'Irisé', botijo: 'pearl' },
  { id: 'fur', label: 'Peluche 3D', detail: 'Fibres', botijo: 'plush' },
  { id: 'fuzz', label: 'Duvet', detail: 'Poils courts', botijo: 'fuzz' },
  { id: 'crochet', label: 'Crochet', detail: 'Mailles', botijo: 'crochet' },
  { id: 'paint', label: 'Peint', detail: 'Pigments', botijo: 'paint' },
  { id: 'line', label: 'Contour', detail: 'Trait', botijo: 'line' },
  { id: 'pixel', label: 'Pixel art', detail: 'Pixels', botijo: 'pixel' },
] as const satisfies readonly { id: string; label: string; detail: string; botijo: Finish | 'paint' | 'pixel' }[]

export type Material = typeof materials[number]['id']
export type StudioFinish = typeof materials[number]['botijo']
export type NativeLook = 'smooth' | Exclude<Material,'vector'|'pixel'>
export const isMaterial = (value: unknown): value is Material => materials.some(m => m.id === value)
export const isStudioFinish = (value: unknown): value is StudioFinish => materials.some(m => m.botijo === value)
export const materialOf = (id: Material) => materials.find(m => m.id === id)!
export const materialForFinish = (finish: StudioFinish) => materials.find(m => m.botijo === finish)!
export const lookFor = (id: Material): NativeLook => id === 'vector' || id === 'pixel' ? 'smooth' : id
export const baseBotijoFinish = (finish: StudioFinish): Finish => finish === 'paint' || finish === 'pixel' ? 'matte' : finish
