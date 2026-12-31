import { describe,it,expect } from 'vitest'
import { renderCharacterFrame, readCharacter } from '@bible-strong/avatar-core'
import { CATALOG, recordBotijo } from 'botijo'
import { characterPresets, presetFrame } from './presets'
import { materials, baseBotijoFinish, lookFor, materialForFinish } from './materials'
import { sceneMarkup } from './avatar/markup'
import { projectFur } from './avatar/fur'
import { linkOf, parseLink, encodeCharacter, decodeCharacter } from './codec'
import { createDraft, readDraft, optionsOf, encodeDraft, decodeDraft, snippet, readSculpt, type Draft } from './botijo/model'
import { renderStyledBotijo, styleBotijoSvg } from './botijo/styled'

describe('independent model and material',()=>{
  it('unifies the six studio styles and nine real Botijo finishes without duplicates',()=>{
    expect(materials).toHaveLength(11)
    expect(new Set(materials.map(m=>m.id)).size).toBe(11)
    expect(new Set(materials.map(m=>m.botijo)).size).toBe(11)
    expect(materials.map(m=>m.botijo)).toEqual(expect.arrayContaining([...CATALOG.finish,'paint','pixel']))
  })
  it.each(characterPresets)('renders $id in every vector material without changing the model',({character})=>{
    const before=structuredClone(character)
    const frame=presetFrame(character),scene=renderCharacterFrame(character,frame)
    const pictures=materials.filter(m=>m.id!=='pixel').map(({id})=>sceneMarkup(character,scene,{id:'comparison',look:lookFor(id),frame,furDensity:.09}))
    expect(new Set(pictures).size).toBe(10)
    expect(pictures.every(svg=>svg.startsWith('<svg')&&!/NaN|Infinity|<script/.test(svg))).toBe(true)
    expect(character).toEqual(before)
    expect(readCharacter(character).ok).toBe(true)
  },10000)
  it('grooms nonround primary shapes while keeping deliberate visor glass',()=>{
    const cube=characterPresets.find(p=>p.character.name==='Ardoise')!.character
    const frame=presetFrame(cube)
    const fur=projectFur(cube,frame,.10,'fur').primary?.svg
    const fuzz=projectFur(cube,frame,.10,'fuzz').primary?.svg
    expect(fur).toMatch(/data-fibres/)
    expect(fuzz).toMatch(/data-fibres/)
    expect(fur).not.toEqual(fuzz)
    const visor=characterPresets.find(p=>p.id==='caramel')!.character
    expect(projectFur(visor,presetFrame(visor),.10).primary).toBeUndefined()
  })
  it('keeps new native appearances shareable and preserves older links',()=>{
    const model=characterPresets[8].character
    const code=encodeCharacter(model)
    for(const m of materials){
      const target={kind:'character' as const,code,material:m.id}
      const parsed=parseLink('#'+linkOf(target))
      expect(parsed).toEqual(target)
      if(parsed?.kind==='character')expect(decodeCharacter(parsed.code)).toEqual(model)
    }
    const p={resolution:48,fps:24,shading:false,outline:true}
    const target={kind:'seed' as const,seed:42,material:'pixel' as const,pixel:p}
    expect(parseLink('#'+linkOf(target))).toEqual(target)
    expect(parseLink('#s=16&m=unknown&p=999,99,1,1')).toEqual({kind:'seed',seed:42})
    expect(parseLink('#c='+code)).toEqual({kind:'character',code})
    expect(parseLink('#t=a~b&m=pearl')).toEqual({kind:'team',codes:['a','b'],material:'pearl'})
  })
  it.each(CATALOG.shape)('offers every shared material on %s without changing its shape',shape=>{
    const base={...createDraft(),shape,eyes:'pill' as const,color:'sky',second:'lilac' as const}
    for(const m of materials){
      const d:Draft={...base,finish:m.botijo,color:'sky'}
      const restored=decodeDraft(encodeDraft(d))
      expect(restored).toEqual(d)
      expect(optionsOf(d).shape).toEqual(shape)
      expect(optionsOf(d).finish).toEqual(baseBotijoFinish(m.botijo))
      expect(materialForFinish(d.finish).id).toBe(m.id)
      const svg=renderStyledBotijo({...optionsOf(d),size:64},d.finish)
      expect(svg).toMatch(/^<svg/)
      expect(svg).not.toMatch(/NaN|Infinity|<script/)
      if(m.id==='pixel')expect(svg).toContain('<feTile')
      if(m.id==='paint')expect(svg).toContain('<feTurbulence')
    }
  },15000)
  it('preserves all three custom sculpts on each material',()=>{
    for(const sculpt of [
      {kind:'balls',parts:[[0,9,29],[-23,-21,16],[23,-21,16]],softness:4},
      {kind:'contour',contour:[[0,-35],[38,20],[-35,20]]},
      {kind:'radii',radii:[25,12,25,12,25,12]},
    ]){
      for(const m of materials){
        const d:Draft={...createDraft(),shape:'custom',sculpt:readSculpt(sculpt),finish:m.botijo}
        expect(readDraft(JSON.parse(JSON.stringify(d)))).toEqual(d)
        const svg=renderStyledBotijo({...optionsOf(d),size:64},d.finish)
        expect(svg).toMatch(/^<svg/)
        expect(svg).not.toMatch(/NaN|Infinity|<script/)
      }
    }
  })
  it.each(['paint','pixel'] as const)('adds the %s material to a self-contained animated SVG and code examples',finish=>{
    const d:Draft={...createDraft(),finish,shape:'cat',state:'working'}
    const original=recordBotijo({...optionsOf(d),size:96,animate:true})
    const svg=styleBotijoSvg(original,finish)
    expect(svg).toContain('filter="url(#studio-material)"')
    expect(svg).toContain('id="studio-material"')
    expect(svg).toContain('prefers-reduced-motion')
    expect(svg).toContain('<animate')
    expect(svg).not.toMatch(/<script/)
    for(const f of ['svelte','react','vue','solid','preact','vanilla','server'] as const){
      expect(snippet(d,f)).toContain('avatar-studio-fx')
      expect(snippet(d,f)).toContain(finish==='pixel'?'feTile':'feTurbulence')
    }
  },15000)
})
