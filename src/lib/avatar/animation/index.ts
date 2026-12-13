import { createAvatarEngine, advanceEngine, engineFrame, renderCharacterFrame,
  seedOfName, setEngineState, setEngineFace, pokeEngine,
  type AvatarCharacter, type GestureName } from '@bible-strong/avatar-core'
import { pixelate, defaultPixelSettings, gridSize, type PixelSettings } from '../pixel'
import { download, fileNameOf } from '../../exporting'
import { prepare, gif, sheet, integer, type Mode } from './codec'

export interface AnimationOptions {
  pixel?: PixelSettings
  fps?: number
  frames?: number // forward samples only
  mode?: Mode
  scale?: number
  columns?: number
  seed?: number
  state?: string
  face?: string | null
  gesture?: GestureName
  compact?: boolean
  warmupMs?: number
}

export async function exportAnimation(character: AvatarCharacter, options: AnimationOptions = {}) {
  const {pixel=defaultPixelSettings, state='idle', face=null, compact=false,
    seed=seedOfName(character.name ?? 'avatar'), warmupMs=600, mode='pingpong',
    scale=1, gesture, columns} = options
  const fps = integer(options.fps ?? (pixel.fps || 12),50)
  const count = integer(options.frames ?? (mode==='pingpong' ? fps+1 : fps*2),300)
  integer(pixel.resolution,106)
  integer(scale,12)
  if (!Number.isFinite(warmupMs) || warmupMs<0 || warmupMs>10000) throw new RangeError('warmupMs')
  const engine = createAvatarEngine({seed,compact})
  setEngineState(engine,state)
  setEngineFace(engine,face)
  // Equal substeps per interval, never more than 1/60 s.
  const steps = Math.ceil(60/fps)
  const dt = 1/(fps*steps)
  const warmupSteps = Math.round(warmupMs/1000/dt)
  for(let i=0;i<warmupSteps;i++) advanceEngine(engine,dt)
  if(gesture) pokeEngine(engine,gesture)
  const grids = Array.from({length:count},(_,i)=>{
    if(i) for(let j=0;j<steps;j++) advanceEngine(engine,dt)
    return pixelate(character,renderCharacterFrame(character,engineFrame(engine)),pixel)
  })
  const clip = prepare(grids,fps,mode,scale)
  const name = fileNameOf(character)+'-animation'
  const {png,meta} = await sheet(clip,name+'.png',columns)
  const json = JSON.stringify({...meta,state,face,gesture,seed,compact,pixel:{...pixel,fps},
    gridSize:gridSize(pixel.resolution),warmupMs:warmupSteps*dt*1000},null,2)+'\n'
  return {name,gif:gif(clip),png,json}
}
export function saveAnimation(a:Awaited<ReturnType<typeof exportAnimation>>, format:'gif'|'png'|'json') {
  download(a.name+'.'+format,a[format])
}
