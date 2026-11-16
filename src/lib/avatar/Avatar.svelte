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
  import { sceneContent, sceneMarkup, uniqueId } from './markup'

  type Props = {
    character: AvatarCharacter
    state?: string
    face?: string | null
    followPointer?: boolean
    size?: number | string
    paused?: boolean
    label?: string
  }

  let {
    character,
    state: playState = 'idle',
    face = null,
    followPointer = false,
    size = 240,
    paused = false,
    label = 'Avatar',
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

  const draw = () => {
    content = sceneContent(character, renderCharacterFrame(character, engineFrame(engine)), id)
  }

  // Props drive the engine.
  $effect(() => {
    setEngineState(engine, playState)
  })
  $effect(() => {
    setEngineFace(engine, face)
  })
  $effect(() => {
    // A new character redraws at once, even while paused.
    void character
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
    const tick = (now: number) => {
      request = null
      if (!paused) advanceEngine(engine, last === undefined ? 0 : (now - last) / 1000)
      last = now
      draw()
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
    return sceneMarkup(character, renderCharacterFrame(character, engineFrame(engine)), {
      id: uniqueId('snap'),
      ...options,
    })
  }

  const dimension = $derived(typeof size === 'number' ? `${size}px` : size)
</script>

<span
  bind:this={host}
  class="avatar"
  role="img"
  aria-label={label}
  style:width={dimension}
  style:height={dimension}
>
  <svg viewBox="-150 -150 300 300" aria-hidden="true">{@html content}</svg>
</span>

<style>
  .avatar {
    display: inline-block;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
</style>
