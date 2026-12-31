import { hexOf, mix, rgbOf, type Rgb } from './colors'

// A hue-shifted transmitted light: a tinted gel is more luminous at its lower edge.
// This is an SVG material, not WebGL and not a baked image. Every projected volume uses
// the same light rig, and the gradients travel with the existing animated geometry.
const hueShift = (color: string, degrees: number) => {
  const [r, g, b] = rgbOf(color).map(x => x / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min
  let h = delta === 0 ? 0 : max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  h = ((h * 60 + degrees) % 360 + 360) % 360
  const sat = Math.max(.58, delta / Math.max(max, .001)), v = Math.max(.85, max)
  const c = v * sat, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c
  const channels = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return hexOf(channels.map(value => Math.round((value + m) * 255)) as Rgb)
}

export const gelColors = (color: string) => {
  // Red -> amber, violet -> turquoise, green -> lime. The direction is chosen from the palette
  // rather than adding a second editable color field to every existing character.
  const [r,g,b] = rgbOf(color)
  if (Math.max(r,g,b) - Math.min(r,g,b) < 45) {
    const bright = mix(color, '#cad8f3', .34)
    return { dark: mix(color, '#222943', .27), bright, rim: mix(bright, '#ffffff', .32) }
  }
  const earth = r > g && g > b && r < 225 && g >= r * .62 && b >= r * .35
  const shift = earth ? 12 : b > r && b > g ? -55 : r >= g && r >= b ? (g > r * .5 && g > b ? 22 : 42) : -35
  return { dark: mix(color, '#10102e', .48), bright: hueShift(color, shift), rim: mix(hueShift(color, shift), '#fff9df', .42) }
}

export const gelMaterialDefs = (id: string, color: string, accessory = false) => {
  // Hats, hair and cloth should keep their own color rather than read as extra jelly.
  const { dark, bright, rim } = accessory
    ? { dark: mix(color, '#141425', .32), bright: mix(color, '#ffefc7', .18), rim: mix(color, '#ffffff', .25) }
    : gelColors(color)
  return `<linearGradient id="${id}-body" x1=".23" y1="0" x2=".72" y2="1">` +
    `<stop offset="0" stop-color="${dark}"/><stop offset=".24" stop-color="${mix(color, dark, .24)}"/>` +
    `<stop offset=".58" stop-color="${color}"/><stop offset=".86" stop-color="${bright}"/><stop offset="1" stop-color="${rim}"/></linearGradient>` +
    `<radialGradient id="${id}-rim" cx=".48" cy=".42" r=".58">` +
    `<stop offset=".55" stop-color="${rim}" stop-opacity="0"/><stop offset=".78" stop-color="${rim}" stop-opacity=".16"/>` +
    `<stop offset="1" stop-color="${rim}" stop-opacity="${accessory ? .50 : .88}"/></radialGradient>` +
    `<radialGradient id="${id}-glint" cx=".28" cy=".12" r=".49">` +
    `<stop offset="0" stop-color="#ffffff" stop-opacity="${accessory ? .36 : .75}"/><stop offset=".25" stop-color="#ffffff" stop-opacity=".27"/>` +
    `<stop offset=".66" stop-color="#ffffff" stop-opacity=".06"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`
}
