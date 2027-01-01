export const ocrLanguages={en:'eng',nl:'nld',fr:'fra',de:'deu',pt:'por',ar:'ara',ur:'urd',hi:'hin',es:'spa','zh-Hans':'chi_sim'}
const MAX_PIXELS=8000000,MAX_EDGE=3200
export function needsOCR(text){
 const chars=[...text].filter(c=>/\p{L}|\p{N}/u.test(c)).length
 return chars<35 || (text.match(/[\uFFFD\u0000-\u0008]/g)||[]).length>Math.max(3,chars*.05)
}
export function dimensions(w,h,scale=1){
 if(!(w>0&&h>0&&Number.isFinite(w*h)))throw Error('image')
 const s=Math.min(scale,MAX_EDGE/Math.max(w,h),Math.sqrt(MAX_PIXELS/(w*h)))
 return [Math.max(1,Math.floor(w*s)),Math.max(1,Math.floor(h*s))]
}
function canvas(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
export function optimize(c){
 // Grayscale and gentle contrast stretching. Preserve small/dotted glyphs,
 // avoid binary thresholding which can erase faint characters.
 const ctx=c.getContext('2d',{willReadFrequently:true}),img=ctx.getImageData(0,0,c.width,c.height),d=img.data
 const hist=new Uint32Array(256)
 for(let i=0;i<d.length;i+=4){
  const a=d[i+3]/255,y=Math.round((.299*d[i]+.587*d[i+1]+.114*d[i+2])*a+255*(1-a))
  d[i]=d[i+1]=d[i+2]=y;d[i+3]=255;hist[y]++
 }
 const edge=c.width*c.height*.01
 let lo=0,hi=255,n=0
 while(lo<254&&(n+=hist[lo])<edge)lo++
 n=0
 while(hi>lo&&(n+=hist[hi])<edge)hi--
 if(hi-lo>=40){
  const low=Math.max(0,lo-8),high=Math.min(255,hi+8)
  for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=Math.max(0,Math.min(255,(d[i]-low)*255/(high-low)))
 }
 ctx.putImageData(img,0,0)
}
export async function imageCanvas(file,signal){
 let bitmap,url
 try{
  // Browser decoding honours EXIF orientation; never load image URLs remotely.
  if(globalThis.createImageBitmap)try{bitmap=await createImageBitmap(file)}catch{}
  if(!bitmap){
   url=URL.createObjectURL(file)
   bitmap=new Image();bitmap.src=url
   await bitmap.decode()
  }
  signal.throwIfAborted()
  const w=bitmap.naturalWidth||bitmap.width,h=bitmap.naturalHeight||bitmap.height
  const [cw,ch]=dimensions(w,h,Math.max(1,Math.min(2,1800/Math.max(w,h))))
  const c=canvas(cw,ch),ctx=c.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle='white';ctx.fillRect(0,0,cw,ch)
  ctx.drawImage(bitmap,0,0,cw,ch)
  return c
 }finally{bitmap?.close?.();if(url)URL.revokeObjectURL(url)}
}
export async function pageCanvas(page,signal){
 const v=page.getViewport({scale:1}),[w]=dimensions(v.width,v.height,2.7),viewport=page.getViewport({scale:w/v.width})
 const c=canvas(Math.ceil(viewport.width),Math.ceil(viewport.height))
 const task=page.render({canvasContext:c.getContext('2d'),viewport,background:'#fff'})
 const cancel=()=>task.cancel()
 signal.addEventListener('abort',cancel,{once:true})
 try{signal.throwIfAborted();await task.promise;signal.throwIfAborted();return c}
 catch(e){c.width=c.height=0;throw e}
 finally{signal.removeEventListener('abort',cancel)}
}
export function createOCR({lang='en',english=false,signal,onProgress=()=>{}}){
 const primary=ocrLanguages[lang]||'eng',langs=english&&primary!=='eng'?[primary,'eng']:[primary]
 // Versioned static folder avoids mixing worker/runtime assets across deploys.
 let worker,pending,timer,closed=false
 const stop=(reason=new DOMException('Aborted','AbortError'))=>{
  closed=true;clearTimeout(timer);worker?.terminate();worker=null
  if(pending){pending.reject(reason);pending=null}
  signal.removeEventListener('abort',abort)
 }
 const abort=()=>stop(signal.reason)
 signal.addEventListener('abort',abort,{once:true})
 function ensure(){
  signal.throwIfAborted()
  if(closed)throw Error('ocr')
  if(worker)return
  worker=new Worker(new URL('./ocr-v1/ai-ocr-worker.js',import.meta.url))
  worker.onmessage=({data})=>{
   if(!pending)return
   if(data.kind==='progress'){
    onProgress(data.stage,Math.max(0,Math.min(1,Number(data.value)||0)))
   }else if(data.kind==='result'){
    clearTimeout(timer)
    const p=pending;pending=null
    p.resolve({text:String(data.text||'').trim(),confidence:Number(data.confidence)||0})
   }else if(data.kind==='error')stop(Error('ocr'))
  }
  worker.onerror=()=>stop(Error('ocr'))
  worker.onmessageerror=()=>stop(Error('ocr'))
 }
 return {
  async recognize(c){
   if(pending)throw Error('ocr')
   try{
    signal.throwIfAborted()
    optimize(c)
    const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('image')),'image/png'))
    const image=await blob.arrayBuffer()
    signal.throwIfAborted()
    ensure()
    return await new Promise((resolve,reject)=>{
     pending={resolve,reject}
     timer=setTimeout(()=>stop(Error('ocr')),180000)
     try{worker.postMessage({image,langs},[image])}catch(e){stop(e)}
    })
   }finally{c.width=c.height=0}
  },
  close:()=>stop()
 }
}
