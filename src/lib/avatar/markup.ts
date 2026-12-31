import {
  advanceEngine,
  createAvatarEngine,
  engineFrame,
  renderCharacterFrame,
  seedOfName,
  setEngineState,
  type AvatarCharacter,
  type CharacterScene,
} from '@bible-strong/avatar-core'
import { lightOf, mix, shadeOf } from './colors'
import { gelMaterialDefs } from './gel'
import { glassMaterialDefs, glassPasses } from './glass'
import { projectFur, type FurFrame } from './fur'
import type { NativeLook } from '../materials'
import { extraMaterial, isExtraLook } from './textile'

// One picture of a character, as a string of SVG. The live avatar, the gallery and the exports all
// draw through it, so what you copy is exactly what you see.

const escapeAttr = (value: string) =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

const path = (d: string, attrs: Record<string, string | number | undefined> = {}) => {
  if (!d) return ''
  const rest = Object.entries(attrs)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => ` ${key}="${escapeAttr(String(value))}"`)
    .join('')
  return `<path d="${d}"${rest}/>`
}

/** How a scene is drawn: flat shapes, or painted by hand. */
export type Look = NativeLook

/**
 * The painted look, after the watercolour, impressionist style of games such as Skyward Sword:
 * every shape lit by a soft gradient (warm light at the top left, cool shade below), edges that
 * wander a little, pigment that pools along them, the grain of brush and paper, and a soft glow.
 * All of it is SVG: the same picture on the stage, in a copied SVG and in a PNG.
 */
const paintDefs = (id: string, colorsUsed: string[], eyes: string) => {
  const gradients = colorsUsed
    .map(
      (color, index) =>
        `<radialGradient id="${id}-g${index}" cx="0.45" cy="0.42" r="0.68" fx="0.3" fy="0.24">` +
        `<stop offset="0" stop-color="${lightOf(color, 0.55)}"/>` +
        `<stop offset="0.28" stop-color="${lightOf(color, 0.18)}"/>` +
        `<stop offset="0.62" stop-color="${color}"/>` +
        `<stop offset="1" stop-color="${shadeOf(color, 0.42)}"/>` +
        '</radialGradient>'
    )
    .join('')
  const eyeGradient =
    `<linearGradient id="${id}-eyes" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="${mix(eyes, '#ffffff', 0.22)}"/>` +
    `<stop offset="0.55" stop-color="${eyes}"/>` +
    '</linearGradient>'
  // Units are those of the drawing (a head is about 240 wide), whatever the size on screen.
  const filter =
    `<filter id="${id}-paint" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">` +
    // Edges that wander, as a brush does.
    '<feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="2" seed="4" result="warp"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="warp" scale="7" xChannelSelector="R" yChannelSelector="G" result="shape"/>' +
    // Brush strokes and paper: soft diagonal strokes, a finer grain over them, laid lightly.
    '<feTurbulence type="fractalNoise" baseFrequency="0.018 0.045" numOctaves="3" seed="11" result="streaks"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="2" result="paper"/>' +
    '<feComposite in="streaks" in2="paper" operator="arithmetic" k2="0.7" k3="0.3" result="texture"/>' +
    '<feColorMatrix in="texture" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="grain"/>' +
    '<feBlend in="shape" in2="grain" mode="soft-light" result="grained"/>' +
    // Only a quarter of the texture is kept: it should be felt, not seen as a pattern.
    '<feComposite in="grained" in2="shape" operator="arithmetic" k2="0.28" k3="0.72" result="mixed"/>' +
    // Watercolour stays bright: a little more colour, as the grain takes some away.
    '<feColorMatrix in="mixed" type="saturate" values="1.22" result="vivid"/>' +
    '<feComposite in="vivid" in2="shape" operator="in" result="painted"/>' +
    // Pigment pools along the edges of a wash: a darker rim inside the silhouette.
    '<feMorphology in="shape" operator="erode" radius="3" result="inner"/>' +
    '<feComposite in="shape" in2="inner" operator="out" result="rimArea"/>' +
    '<feGaussianBlur in="rimArea" stdDeviation="1.6" result="rimSoft"/>' +
    '<feColorMatrix in="rimSoft" type="matrix" values="0.55 0 0 0 0  0 0.5 0 0 0  0 0 0.62 0 0  0 0 0 0.35 0" result="rimDark"/>' +
    '<feComposite in="rimDark" in2="shape" operator="in" result="rim"/>' +
    // A soft glow round the whole, as of light through the air.
    '<feGaussianBlur in="painted" stdDeviation="9" result="blur"/>' +
    '<feColorMatrix in="blur" type="matrix" values="1 0 0 0 0.08  0 1 0 0 0.08  0 0 1 0 0.06  0 0 0 0.32 0" result="glow"/>' +
    '<feMerge><feMergeNode in="glow"/><feMergeNode in="painted"/><feMergeNode in="rim"/></feMerge>' +
    '</filter>'
  return gradients + eyeGradient + filter
}

export type MarkupOptions = {
  /** Unique per picture on the page: clip paths are found by id. */
  id: string
  /** A background drawn behind the avatar, or none. */
  background?: string | null
  /** Width and height written on the root element, for files. */
  size?: number
  look?: Look
  frame?: FurFrame
  furDensity?: number
}

/** The inner content of the SVG for a scene (everything inside `<svg>`). */
export const sceneContent = (
  character: Readonly<AvatarCharacter>,
  scene: CharacterScene,
  id: string,
  look: Look = 'smooth',
  frame?: FurFrame,
  furDensity = 1,
) => {
  const { geometry, colors, bodyColors, transform, spinner } = scene
  const painted = look === 'paint'
  const plush = look === 'fur' || look === 'fuzz'
  const gel = look === 'gel'
  const glass = look === 'glass'
  const translucent = gel || glass
  const gelGradients = new Map<string, string>()
  const gelPaths: string[] = []
  const shadowId = id + '-gel-shadow'
  const gelShadow = translucent ? `<radialGradient id="${shadowId}"><stop offset="0" stop-color="${colors.body}" stop-opacity=".47"/><stop offset=".46" stop-color="${colors.body}" stop-opacity=".25"/><stop offset="1" stop-color="${colors.body}" stop-opacity="0"/></radialGradient>` : ''
  const gelPiece = (d: string, color: string, accessory = false) => {
    const ref = id + '-gel-' + (accessory ? 'trim-' : '') + color.replace('#', '')
    if (!gelGradients.has(ref)) gelGradients.set(ref, glass ? glassMaterialDefs(ref, color, accessory) : gelMaterialDefs(ref, color, accessory))
    if (!d) return ''
    const shapeId = id + '-gel-shape-' + gelPaths.length
    // Share each projected contour across three light passes instead of serializing it three times.
    gelPaths.push(path(d, { id: shapeId }))
    if (glass && !accessory) gelPaths.push(`<clipPath id="${shapeId}-bevel"><use href="#${shapeId}"/></clipPath>`)
    const passes = glass ? glassPasses(accessory) : ['body', 'rim', 'glint']
    const lit = passes.map(pass => `<use href="#${shapeId}" fill="url(#${ref}-${pass})"/>`).join('')
    // The thin bright bevel traces the actual moving silhouette, not its bounding box.
    return lit + (glass && !accessory ? `<g clip-path="url(#${shapeId}-bevel)"><use href="#${shapeId}" fill="none" stroke="url(#${ref}-bevel)" stroke-width="7" opacity=".61"/><use href="#${shapeId}" fill="none" stroke="#f4fbff" stroke-width="1.8" opacity=".72"/></g>` : '')
  }
  const fibres = plush && frame && (scene.spinner?.round ?? 0) < .99 ? projectFur(character, frame, furDensity, look === 'fuzz' ? 'fuzz' : 'fur') : null
  const plushGradients = new Map<string,string>()
  const material = (color: string, soft: boolean) => {
    if (!plush) return paint(color)
    const key = (soft ? 'p' : 'h') + color.replace('#', '')
    const ref = id + '-material-' + key
    if (!plushGradients.has(key)) {
      const stops = soft
        ? [[0, mix(color,'#ffecce',.63)], [.38,mix(color,'#ffdec6',.20)], [.67,color], [1,mix(color,'#211624',.62)]]
        : [[0,mix(color,'#fef5d0',.38)], [.24,mix(color,'#8e9ba8',.22)], [.50,mix(color,'#2d2736',.25)], [1,mix(color,'#100d17',.72)]]
      plushGradients.set(key, `<radialGradient id="${ref}" cx=".48" cy=".45" r=".65" fx=".29" fy=".2">` +
        stops.map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join('') + '</radialGradient>')
    }
    return `url(#${ref})`
  }
  const glowId = id+'-visor-glow'
  const glow = plush ? `<filter id="${glowId}" x="-40%" y="-70%" width="180%" height="240%"><feGaussianBlur stdDeviation="3"/></filter>` : ''
  // In the painted look each colour is a gradient of its own.
  const colorsUsed: string[] = []
  const paint = (color: string) => {
    if (!painted) return color
    let index = colorsUsed.indexOf(color)
    if (index === -1) index = colorsUsed.push(color) - 1
    return `url(#${id}-g${index})`
  }
  const round = spinner?.round ?? 0
  const fading = 1 - round
  const outline = character.style?.outline?.enabled ? character.style.outline : null

  const clips: string[] = [`<clipPath id="${id}-head">${path(geometry.headPath)}</clipPath>`]
  geometry.frontClipPaths.forEach((clip, index) => {
    if (clip) clips.push(`<clipPath id="${id}-front-${index}">${path(clip)}</clipPath>`)
  })

  const marks = (spinner?.marks ?? [])
    .map(mark =>
      mark.strokeWidth === undefined
        ? path(mark.d, { fill: colors.body, opacity: mark.opacity })
        : path(mark.d, {
            fill: 'none',
            stroke: colors.body,
            'stroke-width': mark.strokeWidth,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            opacity: mark.opacity,
          })
    )
    .join('')

  // The outline goes round the whole silhouette: every shape stroked underneath, twice as wide,
  // and the fills over it hide the inner half.
  const outlineGroup = outline
    ? `<g fill="none" stroke="${outline.color}" stroke-width="${outline.width * 2}" stroke-linejoin="round" opacity="${outline.opacity * fading}">` +
      geometry.backPaths.map(d => path(d)).join('') +
      (round >= 0.999 ? '' : path(geometry.headPath)) +
      geometry.frontPaths.map(d => path(d)).join('') +
      '</g>'
    : ''

  const finishDefs = new Map<string,string>()
  const finishPiece = (d:string,color:string) => {
    if(!isExtraLook(look)) return path(d,{fill:paint(color)})
    const ref=id+'-finish-'+color.slice(1)
    const m=extraMaterial(ref,color,look)
    finishDefs.set(ref,m.defs)
    return path(d,{fill:m.fill,stroke:m.stroke,'stroke-width':m.width,'stroke-linejoin':'round'}) +
      (m.overlay ? path(d,{fill:m.overlay}) : '')
  }
  const piece = (d: string, color: string, nodeID: string | null, clip?: string) => {
    if (translucent) {
      const shape = gelPiece(d, color, color !== colors.body)
      return clip ? `<g clip-path="${clip}">${shape}</g>` : shape
    }
    if (!plush) {
      const shape=finishPiece(d,color)
      return clip ? `<g clip-path="${clip}">${shape}</g>` : shape
    }
    const fur = nodeID ? fibres?.parts.get(nodeID) : undefined
    const shape = path(d, { fill: material(color, !!fur) })
    const drawn = shape + (fur?.svg ?? '')
    return clip ? `<g clip-path="${clip}">${drawn}</g>` : drawn
  }
  const back = geometry.backPaths
    .map((d, index) => piece(d, bodyColors.back[index] ?? colors.body, geometry.backNodeIds[index]))
    .join('')
  const front = geometry.frontPaths
    .map((d, index) => piece(d, bodyColors.front[index] ?? colors.body, geometry.frontNodeIds[index],
      geometry.frontClipPaths[index] ? `url(#${id}-front-${index})` : undefined))
    .join('')

  const eyes = (geometry.leftVisible ? path(geometry.leftPath) : '') +
    (geometry.rightVisible ? path(geometry.rightPath) : '')
  const face =
    `<g clip-path="url(#${id}-head)" fill="${painted ? `url(#${id}-eyes)` : colors.eyes}" opacity="${fading}">` +
    (plush && !fibres?.primary ? `<g opacity=".82" filter="url(#${glowId})">${eyes}</g>` : '') +
    eyes + path(geometry.nosePath) + path(geometry.mouthPath) +
    '</g>'

  const head = round >= 0.999 ? '' : translucent ? gelPiece(geometry.headPath, colors.body) : plush ? path(geometry.headPath, { fill: material(colors.body, !!fibres?.primary) }) + (fibres?.primary?.svg ?? '') : finishPiece(geometry.headPath,colors.body)
  const disc = spinner && round > 0 ? translucent ? `<g opacity="${round}">${gelPiece(spinner.disc, colors.body)}</g>` : `<g opacity="${round}">${finishPiece(spinner.disc,colors.body)}</g>` : ''

  // The paint filter sits inside the moved group, so the strokes move with the body rather than
  // the body sliding under a fixed texture.
  const primary = character.body.primary
  const shadow = translucent && round < .99 ? `<ellipse cx="0" cy="${primary.height / 2 + 11}" rx="${primary.width * .38}" ry="${primary.width * .075}" fill="url(#${shadowId})" opacity="${fading}"/>` : ''
  const body =
    shadow + outlineGroup + `<g opacity="${fading}">${back}</g>` + head + face + `<g opacity="${fading}">${front}</g>` + disc
  return (
    `<defs>${clips.join('')}${[...finishDefs.values()].join('')}${[...plushGradients.values()].join('')}${[...gelGradients.values()].join('')}${gelPaths.join('')}${gelShadow}${glow}${painted ? paintDefs(id, colorsUsed, colors.eyes) : ''}</defs>` +
    marks +
    `<g transform="matrix(${transform.join(' ')})" opacity="${scene.opacity}">` +
    (painted ? `<g filter="url(#${id}-paint)">${body}</g>` : body) +
    '</g>'
  )
}

/** A whole SVG document for a scene. */
export const sceneMarkup = (
  character: Readonly<AvatarCharacter>,
  scene: CharacterScene,
  { id, background = null, size, look = 'smooth', frame, furDensity }: MarkupOptions
) => {
  const dims = size ? ` width="${size}" height="${size}"` : ''
  const bg = background ? `<rect x="-150" y="-150" width="300" height="300" fill="${background}"/>` : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-150 -150 300 300"${dims} overflow="visible">` +
    bg +
    sceneContent(character, scene, id, look, frame, furDensity) +
    '</svg>'
  )
}

/**
 * The character at rest, eyes open: what a still picture should show. The engine runs `idle`
 * for a moment from a fixed seed, so the same character always gives the same picture.
 */
export const restingScene = (character: Readonly<AvatarCharacter>) => {
  const engine = createAvatarEngine({ seed: seedOfName(character.name ?? 'avatar') })
  setEngineState(engine, 'idle')
  // A tenth of a second lands on the starting pose of the clip, before it moves or blinks.
  advanceEngine(engine, 0)
  return renderCharacterFrame(character as AvatarCharacter, engineFrame(engine))
}

let counter = 0
export const uniqueId = (prefix = 'av') => `${prefix}${(++counter).toString(36)}`
