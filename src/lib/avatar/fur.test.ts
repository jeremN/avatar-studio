import { describe, expect, it } from 'vitest'
import { renderCharacterFrame } from '@bible-strong/avatar-core'
import { characterPresets, presetFrame } from '../presets'
import { sceneMarkup } from './markup'
import { projectFur } from './fur'

const bots = characterPresets.filter(p => ['caramel', 'sesame', 'mousse', 'myosotis'].includes(p.id))

describe('the plush render', () => {
  it.each(bots)('grooms $id without putting hairs on its glass', ({ character }) => {
    const frame = presetFrame(character)
    const result = projectFur(character, frame, .38)
    expect(result.primary).toBeUndefined()
    expect(result.parts.size).toBe(7)
    const svg = sceneMarkup(character, renderCharacterFrame(character, frame), { id: 'preview', look: 'fur', frame })
    expect(svg).toContain('data-fibres')
    expect(svg).toContain('preview-visor-glow')
    expect(svg).not.toContain('<image')
    expect(svg).not.toMatch(/NaN|Infinity/)
  })

  it('projects consistent roots at the same pose and different curves when turned', () => {
    const { character } = bots[0]
    const frame = presetFrame(character)
    const markup = (r: typeof frame.rotation) => {
      const pose = { ...frame, rotation: r }
      return projectFur(character, pose, .38).parts.get('runtime-node-4')?.svg
    }
    const front = markup([0, 0, 0])
    expect(front).toMatch(/M[-\d.]+ [-\d.]+Q/)
    expect(markup([0, 0, 0])).toBe(front)
    expect(markup([0, 55, 0])).not.toBe(front)
    expect(markup([0, 180, 0])).toMatch(/M[-\d.]+ [-\d.]+Q/)
  })

  it('does not alter the smooth or painted look when passed a frame', () => {
    const { character } = bots[0]
    const frame = presetFrame(character)
    const scene = renderCharacterFrame(character, frame)
    for (const look of ['smooth','paint'] as const) {
      expect(sceneMarkup(character, scene, { id:'legacy', look, frame }))
        .toBe(sceneMarkup(character, scene, { id:'legacy', look }))
    }
  })
})
