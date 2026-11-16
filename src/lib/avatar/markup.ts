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

export type MarkupOptions = {
  /** Unique per picture on the page: clip paths are found by id. */
  id: string
  /** A background drawn behind the avatar, or none. */
  background?: string | null
  /** Width and height written on the root element, for files. */
  size?: number
}

/** The inner content of the SVG for a scene (everything inside `<svg>`). */
export const sceneContent = (
  character: Readonly<AvatarCharacter>,
  scene: CharacterScene,
  id: string
) => {
  const { geometry, colors, bodyColors, transform, spinner } = scene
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

  const back = geometry.backPaths
    .map((d, index) => path(d, { fill: bodyColors.back[index] ?? colors.body }))
    .join('')
  const front = geometry.frontPaths
    .map((d, index) =>
      path(d, {
        fill: bodyColors.front[index] ?? colors.body,
        'clip-path': geometry.frontClipPaths[index] ? `url(#${id}-front-${index})` : undefined,
      })
    )
    .join('')

  const face =
    `<g clip-path="url(#${id}-head)" fill="${colors.eyes}" opacity="${fading}">` +
    (geometry.leftVisible ? path(geometry.leftPath) : '') +
    (geometry.rightVisible ? path(geometry.rightPath) : '') +
    path(geometry.nosePath) +
    path(geometry.mouthPath) +
    '</g>'

  const head = round >= 0.999 ? '' : path(geometry.headPath, { fill: colors.body })
  const disc = spinner && round > 0 ? path(spinner.disc, { fill: colors.body, opacity: round }) : ''

  return (
    `<defs>${clips.join('')}</defs>` +
    marks +
    `<g transform="matrix(${transform.join(' ')})" opacity="${scene.opacity}">` +
    outlineGroup +
    `<g opacity="${fading}">${back}</g>` +
    head +
    face +
    `<g opacity="${fading}">${front}</g>` +
    disc +
    '</g>'
  )
}

/** A whole SVG document for a scene. */
export const sceneMarkup = (
  character: Readonly<AvatarCharacter>,
  scene: CharacterScene,
  { id, background = null, size }: MarkupOptions
) => {
  const dims = size ? ` width="${size}" height="${size}"` : ''
  const bg = background ? `<rect x="-150" y="-150" width="300" height="300" fill="${background}"/>` : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-150 -150 300 300"${dims} overflow="visible">` +
    bg +
    sceneContent(character, scene, id) +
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
