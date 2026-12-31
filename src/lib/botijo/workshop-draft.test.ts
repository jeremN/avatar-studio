import { describe, it, expect } from 'vitest'
import { createDraft, encodeDraft, type Draft } from './model'
import { LOCAL_DRAFT_KEY, restoreWorkshopDraft, saveWorkshopDraft } from './workshop-draft'

function fakeStorage(initial?: Draft) {
  const values = new Map<string,string>()
  if (initial) values.set(LOCAL_DRAFT_KEY, JSON.stringify(initial))
  return { getItem:(key:string)=>values.get(key)??null, setItem:(key:string,value:string)=>{values.set(key,value)} }
}
const a: Draft = {...createDraft(), name:'Sculpture A', shape:'custom', sculpt:{kind:'radii',radii:[21,33,25]},finish:'plush'}
const b: Draft = {...createDraft(), name:'Sculpture B', shape:'custom', sculpt:{kind:'contour',contour:[[0,-30],[20,15],[-20,15]]},finish:'glass'}
describe('Botijo workshop draft durability',()=>{
  it('keeps a valid share and all preview edits separate from a complete local sculpture',()=>{
    const storage=fakeStorage(a)
    const preview=restoreWorkshopDraft(encodeDraft(b),storage)
    expect(preview).toEqual({draft:b,source:'shared'})
    preview.draft.name='Edited B'
    preview.draft.sculpt={kind:'balls',parts:[[0,0,20]],softness:5}
    expect(saveWorkshopDraft(preview,storage)).toBe(false)
    expect(restoreWorkshopDraft('#botijo',storage).draft).toEqual(a)
    expect(restoreWorkshopDraft(encodeDraft(b),storage).draft).toEqual(b)
  })
  it('does not silently create a local draft on a fresh recipient with a valid share',()=>{
    const storage=fakeStorage()
    const preview=restoreWorkshopDraft(encodeDraft(b),storage)
    expect(saveWorkshopDraft(preview,storage)).toBe(false)
    expect(storage.getItem(LOCAL_DRAFT_KEY)).toBeNull()
    expect(restoreWorkshopDraft('#botijo',storage).draft).toEqual(createDraft())
  })
  it('preserves local drafts for malformed links, and saves ordinary edits',()=>{
    const storage=fakeStorage(a)
    const local=restoreWorkshopDraft('#botijo=%',storage)
    expect(local.source).toBe('local')
    expect(local.warning).toBeTruthy()
    expect(local.draft).toEqual(a)
    local.draft.name='Edited A'
    expect(saveWorkshopDraft(local,storage)).toBe(true)
    expect(restoreWorkshopDraft('#botijo',storage).draft.name).toBe('Edited A')
  })
  it('adopts an explicitly saved preview with its complete current sculpture',()=>{
    const storage=fakeStorage(a)
    const preview=restoreWorkshopDraft(encodeDraft(b),storage)
    preview.draft.name='Adopted B'
    expect(saveWorkshopDraft({...preview,source:'local'},storage)).toBe(true)
    expect(restoreWorkshopDraft('#botijo',storage).draft).toEqual(preview.draft)
  })
  it('continues to display shares even when storage is denied',()=>{
    const storage={getItem(){throw Error('Storage disabled')},setItem(){throw Error('Storage disabled')}}
    const preview=restoreWorkshopDraft(encodeDraft(b),storage)
    expect(preview.draft).toEqual(b)
    expect(saveWorkshopDraft({...preview,source:'local'},storage)).toBe(false)
    expect(restoreWorkshopDraft('#botijo',storage).draft).toEqual(createDraft())
  })
})
