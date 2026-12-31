import { readCharacter } from '@bible-strong/avatar-core'
import { describe, expect, it } from 'vitest'
import { sceneMarkup } from './avatar/markup'
import { decodeCharacter, encodeCharacter } from './codec'
import { characterPresets, presetGroups, presetScene } from './presets'

describe('the Petits persos collection', () => {
  it('uses distinct silhouettes, even without color', () => {
    const silhouettes = characterPresets.map(({ character }) => {
      const { headPath, backPaths, frontPaths } = presetScene(character).geometry
      expect(headPath).toMatch(/^M/i)
      return JSON.stringify([headPath, backPaths, frontPaths])
    })
    expect(new Set(silhouettes).size).toBe(characterPresets.length)
    expect(characterPresets.map(({ id }) => id)).toEqual([
      'bulle', 'octet', 'mochi', 'pollen', 'miso', 'brume',
      'caramel', 'sesame', 'mousse', 'myosotis',
      'luciole', 'bobine', 'pistil',
      'rubis', 'azur', 'pepino', 'solstice', 'cristal', 'zest',
      'mistral', 'jade-bretteur', 'mangue', 'ramille', 'safran', 'nocturne',
      'nacre', 'ambre-opale', 'equinoxe', 'ardoise-verre', 'amethyste', 'eclipse',
    ])
  })

  it('places every model in exactly one gallery group', () => {
    const grouped = presetGroups.flatMap(({ ids }) => ids).sort()
    expect(grouped).toEqual(characterPresets.map(({ id }) => id).sort())
  })

  it.each(characterPresets)('$id validates, renders and round-trips through shared links', ({ id, character }) => {
    expect(readCharacter(character)).toMatchObject({ ok: true })
    expect(decodeCharacter(encodeCharacter(character))).toEqual(character)
    expect(sceneMarkup(character, presetScene(character), { id, look: 'paint' })).toContain('<svg')
  })
})
