// Colour helpers shared by the looks: shades that move in hue, as painters and pixel artists do.

export type Rgb = [number, number, number]

export const rgbOf = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1, 7), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export const hexOf = ([r, g, b]: Rgb) => `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`

export const mix = (hex: string, toward: string, amount: number) => {
  const a = rgbOf(hex)
  const b = rgbOf(toward)
  return hexOf(a.map((c, i) => Math.round(c + (b[i] - c) * amount)) as Rgb)
}

/** A darker shade of a colour: the outline that suits a body. */
export const darken = (hex: string, amount = 0.55): string => {
  const [r, g, b] = rgbOf(hex)
  return hexOf([r, g, b].map(c => Math.round(c * (1 - amount))) as Rgb)
}

// The light is warm and the shadow cool: shades move in hue, not only in brightness, which
// keeps them from looking grey.
export const LIGHT = '#fff4d6'
export const SHADE = '#2b1d55'
export const lightOf = (hex: string, amount = 0.32) => mix(hex, LIGHT, amount)
export const shadeOf = (hex: string, amount = 0.3) => mix(hex, SHADE, amount)
