// One checkpoint per browser history entry. A fresh navigation (even to the
// same URL) is a new game. Reload/Back retains the exact entry, not a global
// "last game" shared with other rounds, practice sessions, tabs or builds.
const scope=location.pathname+location.search
const key='roughDaySettledV1'
export function saveCheckpoint(data){
 try{
   const state={...history.state}
   if(data)state[key]={...data,scope}
   else delete state[key]
   history.replaceState(state,'')
 }catch{} // Private sandboxes can deny History API writes. Keep play working.
}
export function readCheckpoint(hole,lie){
 try{
   const data=history.state?.[key]
   if(!data||data.scope!==scope||data.number!==hole.number)return null
   const {x,z,strokes,penalties,crossed,done,message}=data
   if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>150||z< -90||z>hole.yards+80||
      !Number.isSafeInteger(strokes)||strokes<1||!Number.isSafeInteger(penalties)||
      penalties<0||penalties*2>strokes||typeof crossed!=='boolean'||typeof done!=='boolean'||
      typeof message!=='string'||message.length>160||lie(x,z)!==data.lie||
      ['Water','Bank'].includes(data.lie)||done&&Math.hypot(x,z)>.2)return null
   return data
 }catch{return null}
}
