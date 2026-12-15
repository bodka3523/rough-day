// A short, repeatable local challenge, entirely independent of the other rounds.
export const quickHoles=Object.freeze([4,9,17])
export const quickPar=12
const bestKey='roughDay:quickThree:v1:best'
const score=n=>Number.isSafeInteger(n)&&n>=quickHoles.length

export function readQuickBest(storage){
 try{
   const n=Number((storage??globalThis.localStorage).getItem(bestKey))
   return score(n)?n:null
 }catch{return null}
}
export function saveQuickBest(strokes,storage){
 const best=readQuickBest(storage)
 if(!score(strokes)||best!==null&&best<=strokes)return best
 try{(storage??globalThis.localStorage).setItem(bestKey,String(strokes))}catch{}
 return strokes
}

// Deterministic for the same hole and pre-shot stroke count, including
// after a checkpoint restore. The physics and dispersion size are unchanged.
export function quickDispersion(hole,strokes){
 let key=(Math.imul(hole,0x9E3779B1)^Math.imul(strokes+1,0x85EBCA77))>>>0
 const next=()=>{
   key=(key+0x6D2B79F5)>>>0
   let bits=Math.imul(key^(key>>>15),key|1)
   bits^=bits+Math.imul(bits^(bits>>>7),bits|61)
   return ((bits^(bits>>>14))>>>0)/4294967296
 }
 return [next(),next()]
}
