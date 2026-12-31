import { recordBotijo, type BotijoOptions } from 'botijo'

// A standalone export must contain the moving frames even when the editor
// itself honours prefers-reduced-motion. A worker also avoids blocking the
// live preview; the generated SVG includes Botijo's own reduced-motion rule.
const scope = self as unknown as {
  onmessage: ((event:MessageEvent<BotijoOptions>)=>void)|null
  postMessage: (value:{svg?:string;error?:string})=>void
}
scope.onmessage = event => {
  try { scope.postMessage({svg:recordBotijo(event.data)}) }
  catch(e) {scope.postMessage({error:e instanceof Error?e.message:'Export SVG animé impossible.'})}
}
