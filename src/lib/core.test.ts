import { describe, expect, it } from 'vitest'
import { readCharacter, type AvatarCharacter } from '@bible-strong/avatar-core'
import { generateCharacter, generateTeam, nameOf } from './random'
import { decodeCharacter, encodeCharacter, linkOf, parseLink } from './codec'
import { restingScene, sceneMarkup } from './avatar/markup'

const seeds = Array.from({ length: 300 }, (_, i) => i * 7919 + 13)

describe('generateCharacter', () => {
  it('always gives a valid character', () => {
    for (const seed of seeds) {
      const read = readCharacter(generateCharacter(seed))
      expect(read.ok, `seed ${seed}: ${read.ok ? '' : JSON.stringify(read.errors[0])}`).toBe(true)
    }
  })

  it('is deterministic', () => {
    expect(generateCharacter(42)).toEqual(generateCharacter(42))
    expect(nameOf(42)).toBe(nameOf(42))
  })

  it('varies with the seed', () => {
    const bodies = new Set(seeds.map(seed => JSON.stringify(generateCharacter(seed).body)))
    expect(bodies.size).toBeGreaterThan(seeds.length * 0.95)
  })

  it('keeps the silhouette near the view box', () => {
    for (const seed of seeds) {
      const { body } = generateCharacter(seed)
      for (const node of body.nodes) {
        const reach = Math.max(
          Math.abs(node.position[0]) + node.surface.width / 2,
          Math.abs(node.position[1]) + node.surface.height / 2
        )
        expect(reach, `seed ${seed}`).toBeLessThan(175)
      }
    }
  })
})

describe('generateTeam', () => {
  it('gives valid characters that differ from each other', () => {
    const members = generateTeam(99, 4)
    expect(members).toHaveLength(4)
    for (const member of members) expect(readCharacter(member).ok).toBe(true)
    expect(new Set(members.map(m => m.colors.body)).size).toBe(4)
  })
})

describe('codec', () => {
  it('round-trips generated characters exactly', () => {
    for (const seed of seeds) {
      const character = generateCharacter(seed)
      expect(decodeCharacter(encodeCharacter(character))).toEqual(character)
    }
  })

  it('round-trips a character with outline, nose and mouth', () => {
    const character: AvatarCharacter = {
      name: 'Rénard ✨',
      body: {
        primary: { type: 'sphere', width: 214, height: 202, depth: 200, roundness: 1 },
        nodes: [
          {
            color: '#fff4e6',
            followsHead: false,
            surface: { type: 'cone', width: 70, height: 95, depth: 40, roundness: 0, tipRoundness: 0.6 },
            position: [-80, -90, -16],
            rotation: [0, 0, -18],
          },
        ],
      },
      colors: { body: '#e8742f', eyes: '#1b1410' },
      style: { outline: { enabled: true, color: '#3a1d0b', width: 4.5, opacity: 0.8 } },
      face: {
        eyes: { width: 0.85, height: 0.85, gap: 1.15, shiftY: -0.1 },
        nose: { enabled: true, shape: 'inverted-triangle', roundness: 60, width: 18, height: 13, x: 0, y: 30, angle: 0 },
        mouth: { enabled: false, shape: 'curve', curve: -45, width: 22, height: 5, x: 0, y: 48.5, angle: 0 },
        perspective: 1,
      },
    }
    expect(decodeCharacter(encodeCharacter(character))).toEqual(character)
  })

  it('makes short links', () => {
    const plain = encodeCharacter(generateCharacter(1))
    expect(plain.length).toBeLessThan(400)
    expect(linkOf({ kind: 'seed', seed: 123456 })).toBe('s=2n9c')
  })

  it('parses links', () => {
    expect(parseLink('#s=2n9c')).toEqual({ kind: 'seed', seed: 123456 })
    expect(parseLink('#c=abc')).toEqual({ kind: 'character', code: 'abc' })
    expect(parseLink('#t=a~b')).toEqual({ kind: 'team', codes: ['a', 'b'] })
    expect(parseLink('#nope')).toBeNull()
  })

  it('refuses broken codes', () => {
    expect(() => decodeCharacter('AQ')).toThrow()
    expect(() => decodeCharacter('')).toThrow()
  })
})

describe('markup', () => {
  it('paints each colour with its own gradient and wraps the body in the paint filter', () => {
    const character = generateCharacter(7)
    const svg = sceneMarkup(character, restingScene(character), { id: 'p', look: 'paint' })
    expect(svg).toContain('<filter id="p-paint"')
    expect(svg).toContain('<g filter="url(#p-paint)">')
    expect(svg).toContain('fill="url(#p-g0)"')
    expect(svg).toContain('fill="url(#p-eyes)"')
    expect(svg).not.toContain(`fill="${character.colors.body}"`)
    for (const match of svg.matchAll(/url\(#(p-g\d+)\)/g)) expect(svg).toContain(`id="${match[1]}"`)
  })

  it('draws a standalone svg', () => {
    const character = generateCharacter(7)
    const svg = sceneMarkup(character, restingScene(character), { id: 't', size: 512, background: '#ffffff' })
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain('width="512"')
    expect(svg).toContain(`fill="${character.colors.body}"`)
    expect(svg).toContain('clip-path="url(#t-head)"')
  })
})
