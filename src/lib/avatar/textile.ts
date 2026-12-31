import { lightOf, mix, shadeOf } from './colors'

export type ExtraLook = 'matte' | 'pearl' | 'crochet' | 'line'
export const isExtraLook = (look: string): look is ExtraLook => ['matte','pearl','crochet','line'].includes(look)

const stop = (o: number, color:string, opacity?:number) =>
  `<stop offset="${o}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`
const radial = (id:string, stops:string, cx='.36',cy='.27',r='.76') =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops}</radialGradient>`

/** SVG materials drawn in the same moving, projected contours as the other looks. */
export function extraMaterial(id:string,color:string,look:ExtraLook) {
  const cream=lightOf(color,.53), dark=shadeOf(color,.44)
  if(look==='line')return {defs:'',fill:'none',stroke:mix(color,'#30263c',.48),width:4}
  if(look==='matte'){
    return {defs:radial(id,stop(0,cream)+stop(.44,lightOf(color,.18))+stop(.72,color)+stop(1,dark)),fill:`url(#${id})`}
  }
  if(look==='pearl'){
    const base=radial(id,stop(0,mix(color,'#fff7e6',.81))+stop(.39,lightOf(color,.47))+stop(.72,mix(color,'#a8a6ef',.34))+stop(1,shadeOf(color,.34)))
    const glow=`<linearGradient id="${id}-lustre" x1="0" y1="0" x2="1" y2="1">${stop(0,'#fff5d5',.2)+stop(.25,'#ffffff',.72)+stop(.45,'#eadcfc',0)+stop(.68,'#b3f3eb',.38)+stop(1,'#716fe0',.18)}</linearGradient>`
    return {defs:base+glow,fill:`url(#${id})`,overlay:`url(#${id}-lustre)`}
  }
  const base=radial(id,stop(0,lightOf(color,.28))+stop(.54,color)+stop(1,dark))
  // Alternating interlocking knit loops, with distinct shadow and highlight yarn.
  // The paths are painted through each actual silhouette; pattern never escapes it.
  const path='M-2 2Q3 1 5 5Q7 9 10 5Q13 1 16 2M0 10Q4 6 8 10Q10 13 14 10'
  const weave=`<pattern id="${id}-knit" width="14" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)"><path d="${path}" fill="none" stroke="${shadeOf(color,.68)}" stroke-width="3.3" stroke-linecap="round" opacity=".8" transform="translate(0 1.05)"/><path d="${path}" fill="none" stroke="${lightOf(color,.38)}" stroke-width="2.7" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${lightOf(color,.75)}" stroke-width=".66" opacity=".68" transform="translate(0 -.5)"/></pattern>`
  return {defs:base+weave,fill:`url(#${id})`,overlay:`url(#${id}-knit)`}
}
