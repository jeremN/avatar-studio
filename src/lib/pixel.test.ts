import { describe, expect, it } from 'vitest'
import { darken, lightOf, shadeGrid, shadeOf, gridSize, gridToSvg, outlineGrid, paletteOf, snapSupersampled, snapToPalette, type PixelGrid } from './avatar/pixel'
import { generateCharacter } from './random'

const rgba = (pixels: [number, number, number, number][]) => new Uint8ClampedArray(pixels.flat())

describe('snapToPalette', () => {
  it('empties transparent pixels and snaps blended edges to the nearest colour', () => {
    const grid = snapToPalette(
      rgba([
        [255, 0, 0, 255], // red
        [240, 30, 20, 140], // a red edge, half covered
        [10, 10, 200, 255], // near blue
        [0, 0, 0, 40], // nearly transparent
      ]),
      2,
      ['#ff0000', '#0000ff']
    )
    expect(Array.from(grid.cells)).toEqual([0, 0, 1, -1])
  })
})

describe('snapSupersampled', () => {
  // One pixel drawn from 2×2 samples.
  const red: [number, number, number, number] = [255, 0, 0, 255]
  const blue: [number, number, number, number] = [0, 0, 255, 255]
  const none: [number, number, number, number] = [0, 0, 0, 0]
  const mauve: [number, number, number, number] = [180, 0, 120, 255] // a blend of the two
  const palette = ['#ff0000', '#0000ff', '#ffff00']

  it('keeps what most samples show', () => {
    expect(snapSupersampled(rgba([red, red, red, blue]), 1, 2, palette).cells[0]).toBe(0)
  })
  it('lets a detail through when it covers half the pixel', () => {
    expect(snapSupersampled(rgba([red, red, blue, blue]), 1, 2, palette).cells[0]).toBe(1)
  })
  it('never invents a colour from a blend', () => {
    expect(snapSupersampled(rgba([red, mauve, mauve, blue]), 1, 2, palette).cells[0]).not.toBe(2)
  })
  it('leaves a pixel empty when most samples are', () => {
    expect(snapSupersampled(rgba([red, none, none, none]), 1, 2, palette).cells[0]).toBe(-1)
  })
})

describe('shadeGrid', () => {
  // A 4×4 square of colour 0 in a 6×6 grid, with one pixel of colour 1 (the eyes) inside.
  const square = () => {
    const cells = new Int16Array(36).fill(-1)
    for (let y = 1; y <= 4; y += 1) for (let x = 1; x <= 4; x += 1) cells[y * 6 + x] = 0
    cells[2 * 6 + 3] = 1
    return { size: 6, cells, colors: ['#3366cc', '#000000'] } as PixelGrid
  }
  const nameOf = (grid: PixelGrid, x: number, y: number) => {
    const c = grid.cells[y * 6 + x]
    return c === -1 ? 'empty' : grid.colors[c]
  }

  it('lights the top and left edges and shades the bottom', () => {
    const out = shadeGrid(square(), { skip: [1], depth: 1 })
    expect(nameOf(out, 1, 1)).toBe(lightOf('#3366cc'))
    expect(nameOf(out, 4, 1)).toBe(lightOf('#3366cc'))
    expect(nameOf(out, 1, 3)).toBe(lightOf('#3366cc'))
    expect(nameOf(out, 2, 4)).toBe(shadeOf('#3366cc'))
    expect(nameOf(out, 4, 3)).toBe(shadeOf('#3366cc'))
    expect(nameOf(out, 2, 3)).toBe('#3366cc')
  })

  it('leaves skipped colours and empty pixels alone', () => {
    const out = shadeGrid(square(), { skip: [1] })
    expect(nameOf(out, 3, 2)).toBe('#000000')
    expect(nameOf(out, 0, 0)).toBe('empty')
  })

  it('puts no halo round the eyes', () => {
    const out = shadeGrid(square(), { skip: [1], depth: 1 })
    expect(nameOf(out, 3, 3)).toBe('#3366cc') // under the eye
  })

  it('adds each shade once', () => {
    const out = shadeGrid(square(), { skip: [1] })
    expect(out.colors).toHaveLength(4)
  })

  it('moves light toward warm and shadow toward cool', () => {
    const [r1, , b1] = [0x33, 0x66, 0xcc]
    const light = parseInt(lightOf('#3366cc').slice(1), 16)
    const shade = parseInt(shadeOf('#3366cc').slice(1), 16)
    expect((light >> 16) & 255).toBeGreaterThan(r1)
    expect(shade & 255).toBeLessThan(b1)
  })
})

describe('outlineGrid', () => {
  it('draws one pixel round the silhouette, outside it, without diagonals', () => {
    const cells = new Int16Array(25).fill(-1)
    cells[12] = 0 // the middle of a 5×5 grid
    const grid: PixelGrid = { size: 5, cells, colors: ['#ff0000'] }
    const out = outlineGrid(grid, '#000000')
    expect(out.colors).toEqual(['#ff0000', '#000000'])
    const lined = Array.from(out.cells).flatMap((c, i) => (c === 1 ? [i] : []))
    expect(lined).toEqual([7, 11, 13, 17])
    expect(out.cells[12]).toBe(0)
  })
})

describe('gridToSvg', () => {
  it('merges runs of one colour into one rectangle', () => {
    const grid: PixelGrid = { size: 3, cells: Int16Array.from([0, 0, 0, -1, 1, -1, 0, 0, -1]), colors: ['#111111', '#eeeeee'] }
    const svg = gridToSvg(grid, { size: 96 })
    expect(svg).toContain('viewBox="0 0 3 3" width="96" height="96" shape-rendering="crispEdges"')
    expect(svg).toContain('<path fill="#111111" d="M0 0h3v1h-3zM0 2h2v1h-2z"/>')
    expect(svg).toContain('<path fill="#eeeeee" d="M1 1h1v1h-1z"/>')
  })
})

describe('helpers', () => {
  it('lists the colours of a character once each', () => {
    const character = generateCharacter(3)
    const palette = paletteOf(character)
    expect(palette[0]).toBe(character.colors.body)
    expect(new Set(palette).size).toBe(palette.length)
  })
  it('darkens a colour', () => {
    expect(darken('#ffffff', 0.5)).toBe('#808080')
  })
  it('leaves a margin round the grid', () => {
    expect(gridSize(32)).toBe(38)
  })
})
