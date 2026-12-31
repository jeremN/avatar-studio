import { mix, rgbOf } from './colors'

/** A polished, cloudy gemstone. The directional transmitted light and pearly
 * internal caustics are separately coloured, not a transparent overlay on the
 * page, so the appearance survives standalone SVG and PNG export. */
export const glassColors = (color: string) => {
  const [r, g, b] = rgbOf(color)
  const value = (r * .2126 + g * .7152 + b * .0722) / 255
  const spread = Math.max(r,g,b) - Math.min(r,g,b)
  // Cold colours pick up pink-violet light; warm colours refract pale gold.
  const neutral = spread < 35
  const warm = !neutral && r >= g && r > b
  const green = !warm && g > r && g > b
  const transmitted = !warm && !green ? '#a5f8ee' : warm ? '#ffe4a0' : '#c8ffd9'
  const reflection = warm ? '#ffd4db' : green ? '#d2f3ff' : '#f6d5ff'
  const deep = mix(color, '#131b3d', value > .75 ? .09 : .21)
  const core = mix(color, '#162344', value > .7 ? .05 : .11)
  const bottom = mix(color, transmitted, value < .20 ? .40 : .57)
  const top = mix(color, reflection, value < .20 ? .30 : .32)
  return { deep, core, top, bottom, reflection, rim: mix(top, '#f4fcff', .62) }
}
const stop = (at: number, color: string, opacity?: number) =>
  `<stop offset="${at}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`

export const glassMaterialDefs = (id: string, color: string, accessory = false) => {
  if (accessory) {
    // Opaque metal/acetate stays distinct from the gemstones; a quiet,
    // reflected highlight rather than a second glowing glass body.
    return `<linearGradient id="${id}-base" x1=".2" y1="0" x2=".8" y2="1">` +
      stop(0, mix(color,'#ffffff',.24)) + stop(.45,color) + stop(1,mix(color,'#17192a',.28)) +
      '</linearGradient>'
  }
  const { deep, core, top, bottom, reflection, rim } = glassColors(color)
  return `<linearGradient id="${id}-base" x1=".26" y1="0" x2=".76" y2="1">` +
    stop(0,top) + stop(.19,core) + stop(.45,deep) + stop(.66,color) + stop(1,bottom) + '</linearGradient>' +
    // Elliptical reflected light, diffused through the mass.
    `<radialGradient id="${id}-caustic" cx=".59" cy=".98" r=".79" gradientTransform="translate(0 .39) scale(1 .60)">` +
    stop(0,bottom,.95)+stop(.32,bottom,.75)+stop(.62,bottom,.18)+stop(1,bottom,0)+'</radialGradient>'+
    `<radialGradient id="${id}-pearl" cx=".29" cy=".085" r=".49">` +
    stop(0,'#ffffff',.72)+stop(.19,reflection,.59)+stop(.41,reflection,.23)+stop(.76,reflection,.02)+stop(1,reflection,0)+'</radialGradient>'+
    `<radialGradient id="${id}-edge" cx=".49" cy=".49" r=".67">` +
    stop(.48,rim,0)+stop(.62,rim,.02)+stop(.79,rim,.30)+stop(1,rim,.78)+'</radialGradient>' +
    `<linearGradient id="${id}-bevel" x1=".2" y1="0" x2=".8" y2="1">`+
    stop(0,'#ffffff',.85)+stop(.19,rim,.38)+stop(.47,rim,.12)+stop(.76,bottom,.45)+stop(1,'#e6ffff',.76)+'</linearGradient>'
}

export const glassPasses = (accessory: boolean) => accessory
  ? ['base'] as const
  : ['base', 'caustic', 'pearl', 'edge'] as const
