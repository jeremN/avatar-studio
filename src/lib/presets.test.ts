import { readCharacter } from '@bible-strong/avatar-core'
import { describe, expect, it } from 'vitest'
import { sceneMarkup } from './avatar/markup'
import { decodeCharacter, encodeCharacter } from './codec'
import { characterPresets, presetScene } from './presets'

describe('the Petits persos collection', () => {
  it('uses six distinct silhouettes, even without color', () => {
    const silhouettes = characterPresets.map(({ character }) => {
      const { headPath, backPaths, frontPaths } = presetScene(character).geometry
      expect(headPath).toMatch(/^M/i)
      return JSON.stringify([headPath, backPaths, frontPaths])
    })
    expect(new Set(silhouettes).size).toBe(6)
    expect(new Set(characterPresets.map(({ id }) => id)).size).toBe(6)
  })

  it.each(characterPresets)('$id validates, renders and round-trips through shared links', ({ id, character }) => {
    expect(readCharacter(character)).toMatchObject({ ok: true })
    expect(decodeCharacter(encodeCharacter(character))).toEqual(character)
    expect(sceneMarkup(character, presetScene(character), { id, look: 'paint' })).toContain('<svg')
  })
})
