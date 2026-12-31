import { readCharacter,createAvatarEngine,engineFrame,renderCharacterFrame,setEngineState,advanceEngine } from '@bible-strong/avatar-core'
import { describe,expect,it } from 'vitest'
import { generateGlassCharacter,glassPresets } from './glass-characters'
import { glassColors } from './avatar/glass'
import { sceneMarkup } from './avatar/markup'
import { presetScene } from './presets'
import { encodeCharacter,decodeCharacter } from './codec'
import { rgbOf } from './avatar/colors'

describe('Verre opalin',()=>{
  it('creates deterministic, valid editable gemstones and exact character links',()=>{
    const seen=new Set<string>(),shapes=new Set<string>(),palettes=new Set<string>()
    for(let i=0;i<256;i++){
      const c=generateGlassCharacter(i*7919)
      expect(readCharacter(c)).toMatchObject({ok:true})
      const hash=encodeCharacter(c)
      expect(decodeCharacter(hash)).toEqual(c)
      seen.add(hash);shapes.add(c.body.primary.type);palettes.add(c.colors.body)
    }
    expect(seen.size).toBe(256)
    expect(shapes.size).toBe(6);expect(palettes.size).toBe(8)
    expect(generateGlassCharacter(94)).toEqual(generateGlassCharacter(94))
  })
  it('preserves colour transmission in dark glass and produces brighter rims',()=>{
    const l=(c:string)=>rgbOf(c).reduce((a,b)=>a+b,0)
    for(const c of ['#23314c','#fa935c','#42b99d','#bfc9ee']){
      const p=glassColors(c)
      expect(l(p.bottom)).toBeGreaterThan(l(p.deep))
      expect(l(p.rim)).toBeGreaterThan(l(p.core))
    }
  })
  it.each(glassPresets)('$id shares real animated geometry with different style passes and self-contained gradients',({character})=>{
    const scene=presetScene(character)
    const a=sceneMarkup(character,scene,{id:'stone-a',look:'glass'})
    const b=sceneMarkup(character,scene,{id:'stone-b',look:'glass'})
    expect(a).toContain('-caustic');expect(a).toContain('-bevel');expect(a).toContain('-pearl')
    expect(a).not.toContain('<image')
    expect(b).not.toMatch(/(?:id="|url\(#)stone-a-/)
    const ids=[...a.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
    expect(new Set(ids).size).toBe(ids.length)
    for(const ref of a.matchAll(/(?:url\(#([^\)]+)\)|href="#([^"]+)")/g))expect(ids).toContain(ref[1]??ref[2])
    expect(sceneMarkup(character,scene,{id:'stone-smooth'})).not.toContain('-caustic')
    expect(sceneMarkup(character,scene,{id:'stone-gel',look:'gel'})).not.toContain('-bevel')
    const e=createAvatarEngine({seed:21});setEngineState(e,'idle')
    const before=sceneMarkup(character,renderCharacterFrame(character,engineFrame(e)),{id:'motion',look:'glass'})
    for(let i=0;i<20;i++)advanceEngine(e,.05)
    const after=sceneMarkup(character,renderCharacterFrame(character,engineFrame(e)),{id:'motion',look:'glass'})
    expect(after).not.toBe(before);expect(after).toContain('-caustic')
  })
})
