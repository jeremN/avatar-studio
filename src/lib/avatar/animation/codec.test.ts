import {expect,it} from 'vitest'
import {prepare,gif,sheet} from './codec'
const grid = (colors:string[], ...cells:number[]) => ({size:2,colors,cells:Int16Array.from(cells)})
const a = grid(['#000','#fff'],0,1,-1,-1)
const b = grid(['#FFF','#000000'],-1,-1,1,0)
it('keeps black separate from transparency and remaps local colors',()=>{
  const c=prepare([a,b])
  expect(c.palette).toEqual([0,0,0,0,0,0,255,255,255])
  expect([...c.frames[1]]).toEqual([0,0,1,2])
})
it('avoids repeated endpoints and timing drift',()=>{
  expect(prepare([a,b,a,b]).order).toEqual([0,1,2,3,2,1])
  expect(prepare(Array(12).fill(a),12,'forward').delays.reduce((a,b)=>a+b)).toBe(100)
})
it('checks limits',()=>{
  expect(()=>prepare([],12)).toThrow()
  expect(()=>prepare([a],0)).toThrow()
  expect(()=>prepare([a],12,'forward',1.5)).toThrow()
  expect(()=>prepare([grid([],0,0,0,0)])).toThrow()
})
it('writes both formats and places the last tile',async()=>{
  const c=prepare([a,b,a],12,'forward',2)
  const {meta,png}=await sheet(c,'test.png',2)
  expect(meta.frames[2]).toMatchObject({x:0,y:4,w:4,h:4})
  expect(png.type).toBe('image/png')
  expect(await gif(c).slice(0,6).text()).toBe('GIF89a')
})
