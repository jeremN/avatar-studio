import type { BotijoOptions } from 'botijo'
export const recordInWorker = (options: BotijoOptions):Promise<string> => new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./record.worker.ts',import.meta.url),{type:'module'})
  const stop=()=>{clearTimeout(timer);worker.terminate()}
  const timer=setTimeout(()=>{stop();reject(Error('Le calcul du SVG animé a dépassé 30 secondes.'))},30000)
  worker.onmessage=(event:MessageEvent<{svg?:string;error?:string}>)=>{
    stop()
    if(event.data.svg)resolve(event.data.svg)
    else reject(Error(event.data.error??'SVG animé illisible.'))
  }
  worker.onerror=event=>{stop();reject(Error(event.message||'Export SVG animé indisponible.'))}
  try {worker.postMessage(options)} catch(e){stop();reject(e)}
})
