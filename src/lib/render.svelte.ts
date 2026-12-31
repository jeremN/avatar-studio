import type { Look } from './avatar/markup'
import { isMaterial, lookFor, type Material } from './materials'
import { defaultPixelSettings, type PixelSettings } from './avatar/pixel'

// The material is independent of the model and shared by the classic gallery, stage and exports.
// The current choice is kept in this browser.

const KEY = 'avatar-studio:render'

class Render {
  mode = $state<Material>('vector')
  pixelSettings = $state<PixelSettings>({ ...defaultPixelSettings })

  /** What an avatar takes as its `pixel` prop. */
  get pixel(): PixelSettings | null {
    return this.mode === 'pixel' ? this.pixelSettings : null
  }

  /** What an avatar takes as its `look` prop. */
  get look(): Look {
    return lookFor(this.mode)
  }

  init() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
      if (isMaterial(saved?.mode)) this.mode = saved.mode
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
