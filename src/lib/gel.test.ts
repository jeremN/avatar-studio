import { readCharacter, createAvatarEngine, engineFrame, renderCharacterFrame, setEngineState, advanceEngine } from '@bible-strong/avatar-core'
import { describe, expect, it } from 'vitest'
import { generateGelCharacter, gelPresets } from './gel-characters'
import { piratePresets } from './pirate-characters'
import { gelColors } from './avatar/gel'
import { sceneMarkup } from './avatar/markup'
import { presetScene } from './presets'
import { encodeCharacter, decodeCharacter } from './codec'

describe('Gel 3D', () => {
  it('keeps neutral hats and shells neutral instead of introducing saturated invented hues', () => {
    for (const color of ['#f0efed', '#f2e7d4']) {
      const { bright } = gelColors(color)
      const rgb = bright.slice(1).match(/../g)!.map(x => parseInt(x, 16))
      expect(Math.max(...rgb) - Math.min(...rgb)).toBeLessThan(35)
    }
    const caramel = gelColors('#c88b55').bright.slice(1).match(/../g)!.map(x => parseInt(x, 16))
    expect(caramel[0]).toBeGreaterThan(caramel[1])
  })
  it('generates valid reproducible independently varied bodies, accessories, colors and eyes', () => {
    const sample = Array.from({ length: 256 }, (_, i) => generateGelCharacter(i * 7919))
    const body = new Set(), accessory = new Set(), color = new Set(), eye = new Set()
    for (const c of sample) {
      expect(readCharacter(c)).toMatchObject({ ok: true })
      expect(decodeCharacter(encodeCharacter(c))).toEqual(c)
      body.add(c.body.primary.type); accessory.add(c.body.nodes.length); color.add(c.colors.body); eye.add(JSON.stringify(c.face.eyes))
    }
    expect(body.size).toBe(6); expect(accessory.size).toBeGreaterThan(4); expect(color.size).toBe(8); expect(eye.size).toBeGreaterThan(4)
    expect(generateGelCharacter(98)).toEqual(generateGelCharacter(98))
  })
  it.each([...gelPresets, ...piratePresets])('$id uses isolated gradients and no raster assets, while smooth still works', ({ character }) => {
    const scene = presetScene(character)
    const a=sceneMarkup(character, scene, { id:'gel-a', look:'gel' }), b=sceneMarkup(character, scene, { id:'gel-b', look:'gel' })
    expect(a).toContain('linearGradient'); expect(a).toContain('-glint'); expect(a).toContain('-rim')
    expect(a).not.toContain('<image'); expect(b).not.toMatch(/(?:id="|url\(#)gel-a-/)
    for (const match of a.matchAll(/(?:url\(#([^\)]+)\)|href="#([^"]+)")/g)) expect(a).toContain(`id="${match[1] ?? match[2]}"`)
    expect(a).toContain('<use href=')
    expect(sceneMarkup(character, scene, {id:'flat'})).not.toContain('linearGradient')
    const engine = createAvatarEngine({seed: 42});setEngineState(engine,'idle')
    const first = sceneMarkup(character, renderCharacterFrame(character,engineFrame(engine)),{id:'motion',look:'gel'})
    for(let i=0;i<20;i++)advanceEngine(engine,.05)
    const second = sceneMarkup(character, renderCharacterFrame(character,engineFrame(engine)),{id:'motion',look:'gel'})
    expect(second).not.toBe(first); expect(second).toContain('linearGradient')
  })
})
