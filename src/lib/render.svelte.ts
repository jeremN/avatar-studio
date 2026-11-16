import { defaultPixelSettings, type PixelSettings } from './avatar/pixel'

// How avatars are drawn everywhere in the Studio: smooth shapes or pixel art. Kept in this
// browser, like the team.

const KEY = 'avatar-studio:render'

class Render {
  mode = $state<'vector' | 'pixel'>('vector')
  pixelSettings = $state<PixelSettings>({ ...defaultPixelSettings })

  /** What an avatar takes as its `pixel` prop. */
  get pixel(): PixelSettings | null {
    return this.mode === 'pixel' ? this.pixelSettings : null
  }

  init() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
      if (saved?.mode === 'pixel' || saved?.mode === 'vector') this.mode = saved.mode
      if (saved?.pixel) this.pixelSettings = { ...defaultPixelSettings, ...saved.pixel }
    } catch {
      // Keep the defaults.
    }
    $effect.root(() => {
      $effect(() => {
        try {
          localStorage.setItem(KEY, JSON.stringify({ mode: this.mode, pixel: this.pixelSettings }))
        } catch {
          // Storage unavailable: the choice lasts for this visit.
        }
      })
    })
  }
}

export const render = new Render()
