<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import {
    advanceEngine,
    createAvatarEngine,
    engineFrame,
    pokeEngine,
    renderCharacterFrame,
    seedOfName,
    setEngineFace,
    setEngineGaze,
    setEngineGazeAlways,
    setEngineState,
    type AvatarCharacter,
    type GestureName,
  } from '@bible-strong/avatar-core'
  import { sceneContent, sceneMarkup, uniqueId, type Look } from './markup'
  import { svgToPng } from '../exporting'
  import { gridToPng, gridToRgba, gridToSvg, pixelate, scaleFor, PIXEL_MARGIN, type PixelSettings } from './pixel'

  type Props = {
    character: AvatarCharacter
    state?: string
    face?: string | null
    followPointer?: boolean
    size?: number | string
    paused?: boolean
    label?: string
    /** Draw as pixel art instead of smooth shapes. */
    pixel?: PixelSettings | null
    /** Flat shapes, or painted by hand. Pixel art, when given, comes first. */
    look?: Look
  }

  let {
    character,
    state: playState = 'idle',
    face = null,
    followPointer = false,
    size = 240,
    paused = false,
    label = 'Avatar',
    pixel = null,
    look = 'smooth',
  }: Props = $props()

  const id = uniqueId()
  // The engine is plain mutable data: it lives outside Svelte's reactivity and is moved on by
  // the frame loop. Only the drawn markup is state.
  // Made once, from the first character and size: a new name does not reshuffle the motion.
  const engine = untrack(() =>
    createAvatarEngine({
      seed: seedOfName(character.name ?? 'avatar'),
      compact: typeof size === 'number' && size < 48,
    })
  )
  let content = $state('')
  let host: HTMLSpanElement
  let canvas: HTMLCanvasElement | undefined = $state()
  let pixels: ImageData | null = null

  const scene = () => renderCharacterFrame(character, engineFrame(engine))
  const draw = () => {
    if (pixel) drawPixels()
    else {
      const frame = engineFrame(engine)
      content = sceneContent(character, renderCharacterFrame(character, frame), id, look, frame,
        typeof size === 'number' && size < 60 ? .2 : typeof size === 'number' && size < 200 ? .42 : 1)
    }
  }
  const drawPixels = () => {
    if (!pixel || !canvas) return
    const grid = pixelate(character, scene(), pixel)
    if (canvas.width !== grid.size) {
      canvas.width = grid.size
      canvas.height = grid.size
      pixels = null
    }
    pixels ??= new ImageData(grid.size, grid.size)
    gridToRgba(grid, pixels.data)
    canvas.getContext('2d')?.putImageData(pixels, 0, 0)
  }

  // Props drive the engine.
  $effect(() => {
    setEngineState(engine, playState)
  })
  $effect(() => {
    setEngineFace(engine, face)
  })
  $effect(() => {
    // A new character or new settings redraw at once, even while paused.
    void character
    void pixel?.resolution
    void pixel?.outline
    void pixel?.shading
    void look
    void canvas
    draw()
  })
  $effect(() => {
    setEngineGazeAlways(engine, followPointer)
    if (!followPointer) {
      setEngineGaze(engine, null)
      return
    }
    const onMove = (event: PointerEvent) => {
      const box = host.getBoundingClientRect()
      if (!box.width) return
      setEngineGaze(engine, [
        (event.clientX - (box.left + box.width / 2)) / (box.width * 2),
        -(event.clientY - (box.top + box.height / 2)) / (box.width * 2),
      ])
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  })

  onMount(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let visible = true
    let request: number | null = null
    let last: number | undefined
    let sinceDrawn = Infinity
    const tick = (now: number) => {
      request = null
      const step = last === undefined ? 0 : (now - last) / 1000
      if (!paused) advanceEngine(engine, step)
      last = now
      // At a low frame rate the motion steps like a sprite's; the engine still runs smoothly.
      sinceDrawn += step
      // Cap the layered paint, glass, gel and fur looks without slowing the underlying pose engine.
      const every = pixel?.fps ? 1 / pixel.fps : look === 'fur' ? 1 / 24 : look === 'paint' || look === 'gel' || look === 'glass' ? 1 / 30 : 0
      if (sinceDrawn >= every) {
        // The initial draw is immediate, but Infinity modulo the interval would poison the clock.
        sinceDrawn = every && Number.isFinite(sinceDrawn) ? sinceDrawn % every : 0
        draw()
      }
      if (visible && !reduced) request = requestAnimationFrame(tick)
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries.at(-1)?.isIntersecting ?? true
      if (visible && request === null && !reduced) {
        last = undefined
        request = requestAnimationFrame(tick)
      }
    })
    observer.observe(host)
    if (reduced) {
      for (let step = 0; step < 60; step += 1) advanceEngine(engine, 0.1)
      draw()
    } else request = requestAnimationFrame(tick)
    return () => {
      observer.disconnect()
      if (request !== null) cancelAnimationFrame(request)
    }
  })

  /** Lay a gesture over what plays. */
  export function poke(gesture: GestureName) {
    pokeEngine(engine, gesture)
  }

  /** The picture shown right now, as a standalone SVG document. */
  export function snapshot(options: { background?: string | null; size?: number } = {}) {
    if (pixel) return gridToSvg(pixelate(character, scene(), pixel), options)
    const frame = engineFrame(engine)
    return sceneMarkup(character, renderCharacterFrame(character, frame), { id: uniqueId('snap'), look, frame, ...options })
  }

  /** The picture shown right now as a PNG about `size` pixels wide; pixel art keeps square pixels. */
  export function snapshotPng(size: number, background: string | null = null) {
    if (pixel) {
      const grid = pixelate(character, scene(), pixel)
      return gridToPng(grid, scaleFor(grid, size), background)
    }
    return svgToPng(snapshot({ background, size }), size)
  }

  const dimension = $derived(typeof size === 'number' ? `${size}px` : size)
  // The pixel canvas also covers the margin round the picture: drawn larger and pulled back.
  const bleed = `${-PIXEL_MARGIN * 100}%`
  const span = `${(1 + 2 * PIXEL_MARGIN) * 100}%`
</script>

<span
  bind:this={host}
  class="avatar"
  role="img"
  aria-label={label}
  style:width={dimension}
  style:height={dimension}
>
  {#if pixel}
    <canvas bind:this={canvas} aria-hidden="true" style:inset={bleed} style:width={span} style:height={span}></canvas>
  {:else}
    <svg viewBox="-150 -150 300 300" aria-hidden="true">{@html content}</svg>
  {/if}
</span>

<style>
  .avatar {
    display: inline-block;
    position: relative;
  }
  canvas {
    position: absolute;
    image-rendering: pixelated;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
</style>
