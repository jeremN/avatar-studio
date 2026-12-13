import type { PixelGrid } from '../pixel'

export type Mode = 'forward' | 'pingpong'
export function integer(n: number, max: number) {
  if (!Number.isInteger(n) || n < 1 || n > max) throw new RangeError('Expected 1..' + max)
  return n
}

export function prepare(grids: PixelGrid[], fps = 12, mode: Mode = 'pingpong', scale = 1) {
  integer(fps, 50)
  integer(scale, 12)
  integer(grids.length, 300)
  const size = integer(grids[0].size, 128)
  const side = size * scale
  const order = grids.map((_, i) => i)
  if (mode === 'pingpong') order.push(...order.slice(1,-1).reverse())
  if (side ** 2 * order.length > 12_000_000) throw new RangeError('Reduce scale or frames')
  const ids = new Map<string, number>()
  const palette = [0,0,0] // index zero is always transparent, even with opaque black
  const frames = grids.map(({size:s, cells, colors}) => {
    if (s !== size || cells.length !== s*s) throw new Error('Invalid grid')
    return Uint8Array.from(cells, c => {
      if (c === -1) return 0
      let hex = colors[c]?.toLowerCase()
      if (/^#[0-9a-f]{3}$/.test(hex)) hex = hex.replace(/[0-9a-f]/g, x => x+x)
      if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error('Invalid RGB or index')
      if (!ids.has(hex)) {
        if (ids.size >= 255) throw new RangeError('More than 255 opaque colors')
        ids.set(hex, ids.size+1)
        const rgb = parseInt(hex.slice(1),16)
        palette.push(rgb>>16, rgb>>8 & 255, rgb & 255)
      }
      return ids.get(hex)!
    })
  })
  const at = (i:number) => Math.round(i*100/fps)
  const delays = order.map((_,i) => at(i+1)-at(i))
  return {frames, order, delays, palette, side, scale, size, fps, mode}
}
type Clip = ReturnType<typeof prepare>
function pixel(c:Clip, source:number, x:number, y:number) {
  return c.frames[source][Math.floor(y/c.scale)*c.size + Math.floor(x/c.scale)]
}

export function gif(c: Clip) {
  const {side, palette, order, delays} = c
  const bits = Math.max(1, Math.ceil(Math.log2(palette.length/3)))
  const depth = Math.max(2,bits)
  const clear = 1 << depth
  const word = (n:number) => [n&255,n>>8]
  const ascii = (s:string) => Array.from(s, x=>x.charCodeAt(0))
  const parts: BlobPart[] = []
  const emit = (a:number[]) => { parts.push(new Uint8Array(a)) }
  emit([...ascii('GIF89a'), ...word(side), ...word(side), 0xf0 | (bits-1),0,0,
    ...palette,...Array(3*(1<<bits)-palette.length).fill(0),
    33,255,11,...ascii('NETSCAPE2.0'),3,1,0,0,0])
  order.forEach((source,i)=>{
    // Full frame; restore background before next frame, transparent index 0.
    emit([33,249,4,9,...word(delays[i]),0,0,44,0,0,0,0,...word(side),...word(side),0,depth])
    const data:number[] = []
    let buf=0, used=0
    function code(v:number) {
      buf |= v << used
      used += depth+1
      while (used>=8) { data.push(buf&255); buf >>>= 8; used-=8 }
    }
    // Literal LZW runs: clear before the decoder increases its code width.
    for(let n=0;n<side*side;n++){
      if (n%(clear-2)===0) code(clear)
      code(pixel(c,source,n%side,Math.floor(n/side)))
    }
    code(clear+1)
    if(used) data.push(buf)
    for(let j=0;j<data.length;j+=255) emit([Math.min(255,data.length-j),...data.slice(j,j+255)])
    emit([0])
  })
  emit([59])
  return new Blob(parts,{type:'image/gif'})
}

const be = (n:number) => [n>>>24,n>>>16&255,n>>>8&255,n&255]
function chunk(tag:string, data:Uint8Array) {
  const bytes = new Uint8Array(data.length+12)
  bytes.set(be(data.length))
  bytes.set(new TextEncoder().encode(tag),4)
  bytes.set(data,8)
  let crc = -1
  for (const byte of bytes.subarray(4,-4)) {
    crc ^= byte
    for(let i=0;i<8;i++) crc = (crc>>>1) ^ ((crc&1)?0xedb88320:0)
  }
  bytes.set(be(~crc),bytes.length-4)
  return bytes
}

export async function sheet(c:Clip, image='avatar.png', columns=Math.ceil(Math.sqrt(c.order.length))) {
  integer(columns,c.order.length)
  const {side,order,delays,palette} = c
  const width = columns*side, height = Math.ceil(order.length/columns)*side
  const rows = new Uint8Array((width+1)*height) // filter 0, unused tiles transparent
  const frames = order.map((source,i)=>{
    const x = i%columns*side, y = Math.floor(i/columns)*side
    for(let v=0;v<side;v++) for(let u=0;u<side;u++)
      rows[(y+v)*(width+1)+1+x+u] = pixel(c,source,u,v)
    return {source,x,y,w:side,h:side,durationMs:delays[i]*10}
  })
  const stream = new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer())
  const png = new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),
    chunk('IHDR',new Uint8Array([...be(width),...be(height),8,3,0,0,0])),
    chunk('PLTE',new Uint8Array(palette)),chunk('tRNS',new Uint8Array([0])),
    chunk('IDAT',compressed),chunk('IEND',new Uint8Array())],{type:'image/png'})
  const meta = {version:1,image,width,height,columns,scale:c.scale,fps:c.fps,
    mode:c.mode,loop:true,transparentIndex:0,frames}
  return {png,meta}
}
