import { describe,it,expect } from 'vitest'
import { CATALOG, renderBotijo, recordBotijo, poseOf, traitsOf } from 'botijo'
import { createDraft, readDraft, readSculpt, encodeDraft, decodeDraft, optionsOf, snippet, sculptPresets, type Draft } from './model'

describe('Botijo workshop configuration',()=>{
  it('pins the full public catalog and deterministic identity',()=>{
    expect(CATALOG.shape).toHaveLength(18);expect(CATALOG.eyes).toHaveLength(6);expect(CATALOG.finish).toHaveLength(9)
    expect(CATALOG.state).toHaveLength(25);expect(CATALOG.gesture).toHaveLength(9);expect(CATALOG.color).toHaveLength(16)
    const a=createDraft(), b=createDraft();a.name='Néhlil 你好';b.name=a.name
    expect(optionsOf(a)).toEqual(optionsOf(b))
    expect(optionsOf(a).shape).toEqual(traitsOf(a.name).shape)
    expect(decodeDraft(encodeDraft(a))).toEqual(a)
    expect(decodeDraft('#c=old-native-link')).toBeNull()
  })
  it('round-trips explicit appearance, badges and all three sculpt formats',()=>{
    const sculpts=[{kind:'balls',parts:sculptPresets.patte,softness:5},{kind:'contour',contour:[[0,-20],[21,0],[0,30],[-21,0]]},{kind:'radii',radii:[25,12,25,12,25,12]}]
    for(const shape of sculpts){
      const d:Draft={...createDraft(),name:'Éclipse & #/',shape:'custom',sculpt:readSculpt(shape),color:'#a0b0c1',second:'mint',finish:'crochet',state:'waiting',badge:'question',badgeCorner:'bottom-left',badgeColor:'#ffeeaa',speed:1.55,animate:'hover',level:.65}
      expect(readDraft(JSON.parse(JSON.stringify(d)))).toEqual(d)
      expect(decodeDraft(encodeDraft(d))).toEqual(d)
      const pose=poseOf(optionsOf(d));expect(pose.body.length).toBeGreaterThan(10)
      expect(renderBotijo(optionsOf(d))).not.toMatch(/NaN|Infinity|<script/)
      expect(snippet(d,'svelte')).toContain('defineShape(')
      expect(snippet(d,'react')).toContain('botijo/react')
      expect(snippet(d,'vanilla')).toContain('mountBotijo')
    }
  })
  it('rejects hostile or oversized links and imported invalid configuration',()=>{
    for(const bad of [{...createDraft(),color:'url(https://attacker.example)'},{...createDraft(),speed:Infinity},{...createDraft(),state:'unknown'},{...createDraft(),sculpt:{kind:'radii',radii:[0,1,1]}},{...createDraft(),sculpt:{kind:'balls',parts:Array(20).fill([0,0,20]),softness:3}},{...createDraft(),sculpt:{kind:'contour',contour:[[0,0],[0,0],[0,0]]}}]){
      expect(()=>readDraft(bad)).toThrow()
    }
    expect(()=>decodeDraft('#botijo=%')).toThrow()
    expect(()=>decodeDraft('#botijo='+ 'x'.repeat(65000))).toThrow()
  })
  it.each(CATALOG.finish)('renders %s as a self-contained still and a scriptless animated SVG',finish=>{
    const d={...createDraft(),finish,shape:'cat' as const,state:'working' as const}
    const o={...optionsOf(d),size:96}
    const still=renderBotijo(o),animated=recordBotijo(o)
    expect(still).toMatch(/^<svg/)
    expect(animated).toMatch(/^<svg/)
    expect(animated.length).toBeGreaterThan(still.length)
    expect(animated).toContain('<animate')
    expect(animated).toContain('prefers-reduced-motion')
    expect(still+animated).not.toMatch(/<script|https?:\/\/(?!www\.w3\.org)/)
  },15000)
  it('exposes every state, shape and emotion to the real renderer',()=>{
    for(const shape of CATALOG.shape){const pose=poseOf(optionsOf({...createDraft(),shape}));expect(pose.body.length).toBeGreaterThan(10)}
    for(const state of CATALOG.state){const svg=renderBotijo(optionsOf({...createDraft(),state}));expect(svg).not.toMatch(/NaN|Infinity/)}
  })
})
