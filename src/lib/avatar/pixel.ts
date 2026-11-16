import type { AvatarCharacter, CharacterScene } from '@bible-strong/avatar-core'

// Pixel art. The engine still draws smooth shapes; each frame is drawn on a tiny canvas, then
// cleaned into real pixels: a pixel is either empty or exactly one of the character's colours
// (no blended edges), and an optional one-pixel outline goes round the silhouette. The pure
// steps (snapping, outline, export) work on a plain grid and are tested without a browser.

export type PixelSettings = {
  /** Pixels across the 300-unit picture of the character. */
  resolution: number
  /** A one-pixel line round the silhouette. */
  outline: boolean
  /** Frames per second: low rates give the stepped motion of sprites. 0 is every frame. */
  fps: number
  /** Light from the top left: a lit edge above, a shadow below, on the body and its parts. */
  shading: boolean
}

export const defaultPixelSettings: PixelSettings = { resolution: 32, outline: true, fps: 12, shading: true }
export const pixelResolutions = [24, 32, 48, 64] as const

/** Room around the picture for clips that move the body past it, as a share of each side. */
export const PIXEL_MARGIN = 0.1

/** The side of the grid, margin included. */
export const gridSize = (resolution: number) => Math.round(resolution * (1 + 2 * PIXEL_MARGIN))

/** A grid of pixels: each cell an index into `colors`, or -1 when empty. */
export type PixelGrid = { size: number; cells: Int16Array; colors: string[] }

type Rgb = [number, number, number]
const rgbOf = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1, 7), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const hexOf = ([r, g, b]: Rgb) => `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`

/** A darker shade of a colour: the outline that suits a body. */
export const darken = (hex: string, amount = 0.55): string => {
  const [r, g, b] = rgbOf(hex)
  return hexOf([r, g, b].map(c => Math.round(c * (1 - amount))) as Rgb)
}

/** The colours a character may use, in a fixed order: body, eyes, then each part's own. */
export const paletteOf = (character: Readonly<AvatarCharacter>) => {
  const colors = [character.colors.body, character.colors.eyes]
  for (const node of character.body.nodes) if (node.color) colors.push(node.color)
  return [...new Set(colors.map(c => c.toLowerCase()))]
}

/**
 * Snaps raw RGBA pixels to a palette. A pixel more than half transparent is empty; any other
 * takes the nearest colour, so the blended edges between two shapes disappear.
 */
export const snapToPalette = (rgba: Uint8ClampedArray, size: number, palette: string[]): PixelGrid => {
  const targets = palette.map(rgbOf)
  const cells = new Int16Array(size * size).fill(-1)
  for (let i = 0; i < size * size; i += 1) {
    const o = i * 4
    if (rgba[o + 3] < 128) continue
    let best = 0
    let bestDistance = Infinity
    for (let c = 0; c < targets.length; c += 1) {
      const [r, g, b] = targets[c]
      // Weighted to how the eye sees: green counts most.
      const d = 2 * (rgba[o] - r) ** 2 + 4 * (rgba[o + 1] - g) ** 2 + 3 * (rgba[o + 2] - b) ** 2
      if (d < bestDistance) {
        bestDistance = d
        best = c
      }
    }
    cells[i] = best
  }
  return { size, cells, colors: [...palette] }
}

/** How many samples a pixel is drawn from, on each axis. */
export const SUPERSAMPLE = 4

/**
 * Snaps a drawing made `factor` times larger than the grid. Each sample is snapped on its own,
 * where colours are pure, then each pixel takes what most of its samples show: blended edges
 * cannot invent a colour. The body's colour (index 0) counts a little less, so thin details
 * such as the eyes survive when they cover a good part of a pixel.
 */
export const snapSupersampled = (rgba: Uint8ClampedArray, size: number, factor: number, palette: string[]): PixelGrid => {
  const fine = snapToPalette(rgba, size * factor, palette)
  const cells = new Int16Array(size * size).fill(-1)
  const counts = new Float32Array(palette.length)
  const samples = factor * factor
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      counts.fill(0)
      let filled = 0
      for (let sy = 0; sy < factor; sy += 1) {
        const row = (y * factor + sy) * size * factor
        for (let sx = 0; sx < factor; sx += 1) {
          const c = fine.cells[row + x * factor + sx]
          if (c === -1) continue
          filled += 1
          counts[c] += c === 0 ? 1 : 1.5
        }
      }
      if (filled * 2 < samples) continue
      let best = 0
      for (let c = 1; c < counts.length; c += 1) if (counts[c] > counts[best]) best = c
      cells[y * size + x] = best
    }
  }
  return { size, cells, colors: [...palette] }
}

const mix = (hex: string, toward: string, amount: number) => {
  const a = rgbOf(hex)
  const b = rgbOf(toward)
  return hexOf(a.map((c, i) => Math.round(c + (b[i] - c) * amount)) as Rgb)
}

// As pixel artists do, the light is warm and the shadow cool: shades move in hue, not only in
// brightness, which keeps them from looking grey.
const LIGHT = '#fff4d6'
const SHADE = '#2b1d55'
export const lightOf = (hex: string) => mix(hex, LIGHT, 0.32)
export const shadeOf = (hex: string) => mix(hex, SHADE, 0.3)

/**
 * Shades a grid with a light from the top left. In each area of one colour, a pixel whose
 * neighbour above or to the left is not of that area is lit; one with the edge below or to the
 * right within `depth` pixels is in shadow. Lit wins where both apply, so thin parts keep a
 * highlight. Colours listed in `skip` (the eyes) stay flat.
 */
export const shadeGrid = (grid: PixelGrid, { skip = [] as number[], depth = 2 } = {}): PixelGrid => {
  const { size, cells } = grid
  const colors = [...grid.colors]
  const lit = new Map<number, number>()
  const shaded = new Map<number, number>()
  const variant = (map: Map<number, number>, c: number, make: (hex: string) => string) => {
    let index = map.get(c)
    if (index === undefined) {
      index = colors.push(make(grid.colors[c])) - 1
      map.set(c, index)
    }
    return index
  }
  // The face sits on the body: next to an eye, the body goes on as if the eye were not there,
  // so the eyes get no halo.
  const at = (x: number, y: number, c: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return -1
    const value = cells[y * size + x]
    return skip.includes(value) ? c : value
  }
  const next = cells.slice()
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const c = cells[y * size + x]
      if (c === -1 || skip.includes(c)) continue
      if (at(x, y - 1, c) !== c || at(x - 1, y, c) !== c) {
        next[y * size + x] = variant(lit, c, lightOf)
        continue
      }
      let edge = false
      for (let d = 1; d <= depth && !edge; d += 1) {
        // The shadow is deeper below than to the right: the light comes mostly from above.
        edge = at(x, y + d, c) !== c || (d === 1 && at(x + 1, y, c) !== c)
      }
      if (edge) next[y * size + x] = variant(shaded, c, shadeOf)
    }
  }
  return { size, cells: next, colors }
}

/** Adds a one-pixel line, in `color`, on every empty pixel that touches the silhouette. */
export const outlineGrid = (grid: PixelGrid, color: string): PixelGrid => {
  const { size, cells } = grid
  const colors = [...grid.colors, color]
  const line = colors.length - 1
  const next = cells.slice()
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x
      if (cells[i] !== -1) continue
      const touches =
        (x > 0 && cells[i - 1] !== -1) ||
        (x < size - 1 && cells[i + 1] !== -1) ||
        (y > 0 && cells[i - size] !== -1) ||
        (y < size - 1 && cells[i + size] !== -1)
      if (touches) next[i] = line
    }
  }
  return { size, cells: next, colors }
}

/** The grid as RGBA, for a canvas. */
export const gridToRgba = (grid: PixelGrid, into = new Uint8ClampedArray(grid.size * grid.size * 4)) => {
  const rgb = grid.colors.map(rgbOf)
  for (let i = 0; i < grid.cells.length; i += 1) {
    const c = grid.cells[i]
    const o = i * 4
    if (c === -1) {
      into[o + 3] = 0
      continue
    }
    into[o] = rgb[c][0]
    into[o + 1] = rgb[c][1]
    into[o + 2] = rgb[c][2]
    into[o + 3] = 255
  }
  return into
}

/**
 * The grid as an SVG of squares, crisp at any size. Runs of one colour on a row become one
 * rectangle, which keeps the file small.
 */
export const gridToSvg = (grid: PixelGrid, { size, background }: { size?: number; background?: string | null } = {}) => {
  const byColor = grid.colors.map(() => [] as string[])
  for (let y = 0; y < grid.size; y += 1) {
    let x = 0
    while (x < grid.size) {
      const c = grid.cells[y * grid.size + x]
      let end = x + 1
      while (end < grid.size && grid.cells[y * grid.size + end] === c) end += 1
      if (c !== -1) byColor[c].push(`M${x} ${y}h${end - x}v1h-${end - x}z`)
      x = end
    }
  }
  const dims = size ? ` width="${size}" height="${size}"` : ''
  const bg = background ? `<rect width="${grid.size}" height="${grid.size}" fill="${background}"/>` : ''
  const paths = byColor
    .map((d, c) => (d.length ? `<path fill="${grid.colors[c]}" d="${d.join('')}"/>` : ''))
    .join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid.size} ${grid.size}"${dims} shape-rendering="crispEdges">${bg}${paths}</svg>`
}

// ---------- drawing a scene (browser) ----------

type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

const fill = (ctx: Canvas2D, d: string, color: string, alpha = 1) => {
  if (!d || alpha <= 0) return
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.fill(new Path2D(d))
}

/** Draws a scene, as `sceneContent` does in SVG, on a canvas of `gridSize(resolution)` pixels. */
export const drawScene = (
  ctx: Canvas2D,
  character: Readonly<AvatarCharacter>,
  scene: CharacterScene,
  resolution: number,
  factor = 1
) => {
  const size = gridSize(resolution) * factor
  const unit = (resolution * factor) / 300
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, size, size)
  ctx.setTransform(unit, 0, 0, unit, size / 2, size / 2)

  const { geometry, colors, bodyColors, transform, spinner } = scene
  const round = spinner?.round ?? 0
  const fading = 1 - round

  for (const mark of spinner?.marks ?? []) {
    ctx.globalAlpha = mark.opacity * scene.opacity
    if (mark.strokeWidth === undefined) {
      ctx.fillStyle = colors.body
      ctx.fill(new Path2D(mark.d))
    } else {
      ctx.strokeStyle = colors.body
      ctx.lineWidth = mark.strokeWidth
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke(new Path2D(mark.d))
    }
  }

  ctx.save()
  ctx.transform(...transform)
  const alpha = scene.opacity
  geometry.backPaths.forEach((d, i) => fill(ctx, d, bodyColors.back[i] ?? colors.body, alpha * fading))
  if (round < 0.999) fill(ctx, geometry.headPath, colors.body, alpha)

  if (geometry.headPath) {
    ctx.save()
    ctx.clip(new Path2D(geometry.headPath))
    if (geometry.leftVisible) fill(ctx, geometry.leftPath, colors.eyes, alpha * fading)
    if (geometry.rightVisible) fill(ctx, geometry.rightPath, colors.eyes, alpha * fading)
    fill(ctx, geometry.nosePath, colors.eyes, alpha * fading)
    fill(ctx, geometry.mouthPath, colors.eyes, alpha * fading)
    ctx.restore()
  }

  geometry.frontPaths.forEach((d, i) => {
    const clip = geometry.frontClipPaths[i]
    if (clip) {
      ctx.save()
      ctx.clip(new Path2D(clip))
    }
    fill(ctx, d, bodyColors.front[i] ?? colors.body, alpha * fading)
    if (clip) ctx.restore()
  })
  if (spinner && round > 0) fill(ctx, spinner.disc, colors.body, alpha * round)
  ctx.restore()
  ctx.globalAlpha = 1
}

/** The outline colour of a character in pixel art: its own outline colour, or a dark body. */
export const pixelOutlineColor = (character: Readonly<AvatarCharacter>) =>
  character.style?.outline?.enabled ? character.style.outline.color : darken(character.colors.body)

let scratch: { canvas: OffscreenCanvas | HTMLCanvasElement; ctx: Canvas2D } | null = null
const scratchCanvas = (size: number) => {
  if (!scratch) {
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size) : document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) as Canvas2D | null
    if (!ctx) throw new Error('Canvas indisponible')
    scratch = { canvas, ctx }
  }
  if (scratch.canvas.width !== size) {
    scratch.canvas.width = size
    scratch.canvas.height = size
  }
  return scratch.ctx
}

/** One frame of a character as a clean grid of pixels. */
export const pixelate = (character: Readonly<AvatarCharacter>, scene: CharacterScene, settings: PixelSettings): PixelGrid => {
  const size = gridSize(settings.resolution)
  const fine = size * SUPERSAMPLE
  const ctx = scratchCanvas(fine)
  drawScene(ctx, character, scene, settings.resolution, SUPERSAMPLE)
  const palette = paletteOf(character)
  let grid = snapSupersampled(ctx.getImageData(0, 0, fine, fine).data, size, SUPERSAMPLE, palette)
  if (settings.shading) {
    // The eyes, nose and mouth share one colour and stay flat; on a body of that same colour
    // there is nothing to keep apart.
    const eyes = palette.indexOf(character.colors.eyes.toLowerCase())
    grid = shadeGrid(grid, { skip: eyes > 0 ? [eyes] : [], depth: settings.resolution >= 48 ? 3 : 2 })
  }
  return settings.outline ? outlineGrid(grid, pixelOutlineColor(character)) : grid
}

/** A PNG of a grid, each pixel a square of `scale` screen pixels. */
export const gridToPng = (grid: PixelGrid, scale: number, background: string | null = null): Promise<Blob> => {
  const canvas = document.createElement('canvas')
  canvas.width = grid.size * scale
  canvas.height = grid.size * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('Canvas indisponible'))
  if (background) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  const small = document.createElement('canvas')
  small.width = grid.size
  small.height = grid.size
  small.getContext('2d')?.putImageData(new ImageData(gridToRgba(grid), grid.size, grid.size), 0, 0)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG impossible'))), 'image/png')
  )
}

/** The whole-number scale that brings a grid closest to a target width. */
export const scaleFor = (grid: PixelGrid, target: number) => Math.max(1, Math.round(target / grid.size))
