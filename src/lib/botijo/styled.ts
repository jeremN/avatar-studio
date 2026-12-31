import { renderBotijo, type BotijoOptions } from 'botijo'
import type { StudioFinish } from '../materials'

// A tiny, locally generated displacement-map tile: the red/green channels
// point inward toward the centre of each pixel cell. Tiled over a real SVG
// this samples square blocks, including the moving contour, eyes and badge.
// The vector filter also works in a standalone SMIL SVG, with no JS.
const pixelTile = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAKUlEQVR4nGP8/r3hAwMDJvqITfADAwMLwwcGksCoBuI0fKS5DaMaCAMA9OIezottT5kAAAAASUVORK5CYII='
export const hasStudioFilter = (finish: StudioFinish) => finish === 'paint' || finish === 'pixel'
export function studioFilter(finish: StudioFinish, id: string): string {
  if (finish === 'pixel') {
    const cell = 1/40
    return `<filter id="${id}" x="-0.16" y="-0.16" width="1.32" height="1.32" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"><feImage href="${pixelTile}" x="0" y="0" width="${cell}" height="${cell}" preserveAspectRatio="none" result="tile"/><feTile in="tile" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${cell}" xChannelSelector="R" yChannelSelector="G" result="pixels"/><feComponentTransfer in="pixels"><feFuncR type="discrete" tableValues="0 .067 .133 .2 .267 .333 .4 .467 .533 .6 .667 .733 .8 .867 .933 1"/><feFuncG type="discrete" tableValues="0 .067 .133 .2 .267 .333 .4 .467 .533 .6 .667 .733 .8 .867 .933 1"/><feFuncB type="discrete" tableValues="0 .067 .133 .2 .267 .333 .4 .467 .533 .6 .667 .733 .8 .867 .933 1"/></feComponentTransfer></filter>`
  }
  if (finish === 'paint') return `<filter id="${id}" x="-24%" y="-24%" width="148%" height="148%" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".092 .12" numOctaves="2" seed="4" result="warp"/><feDisplacementMap in="SourceGraphic" in2="warp" scale="2.1" xChannelSelector="R" yChannelSelector="G" result="shape"/><feTurbulence type="fractalNoise" baseFrequency=".075 .21" numOctaves="3" seed="11" result="streaks"/><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="2" result="paper"/><feComposite in="streaks" in2="paper" operator="arithmetic" k2=".78" k3=".22" result="texture"/><feColorMatrix in="texture" type="saturate" values="0" result="grain"/><feBlend in="shape" in2="grain" mode="soft-light" result="grained"/><feComposite in="grained" in2="shape" operator="arithmetic" k2=".7" k3=".3" result="mixed"/><feColorMatrix in="mixed" type="saturate" values="1.18" result="vivid"/><feComposite in="vivid" in2="shape" operator="in" result="wash"/><feMorphology in="shape" operator="erode" radius=".6" result="inside"/><feComposite in="shape" in2="inside" operator="out" result="edge"/><feGaussianBlur in="edge" stdDeviation=".4" result="softEdge"/><feColorMatrix in="softEdge" type="matrix" values=".65 0 0 0 0 0 .58 0 0 0 0 0 .72 0 0 0 0 0 .18 0" result="pigment"/><feComposite in="pigment" in2="shape" operator="in" result="rim"/><feMerge><feMergeNode in="wash"/><feMergeNode in="rim"/></feMerge></filter>`
  return ''
}
export function styleBotijoSvg(svg:string,finish:StudioFinish,id='studio-material'):string {
  if (!hasStudioFilter(finish)) return svg
  // Only Botijo's own renderer output is passed here. The fixed filter uses
  // no external address, user-supplied markup, script or CSS.
  return svg.replace('<svg ', `<svg filter="url(#${id})" `).replace(/<\/svg>\s*$/,`<defs>${studioFilter(finish,id)}</defs></svg>`)
}
export const renderStyledBotijo = (options: BotijoOptions,finish:StudioFinish) => styleBotijoSvg(renderBotijo(options),finish)
export const styledBotijoUri = (options: BotijoOptions,finish:StudioFinish) => 'data:image/svg+xml,'+encodeURIComponent(renderStyledBotijo(options,finish))
