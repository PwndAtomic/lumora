/* Own the Tesseract worker in this disposable worker. Cancelling also stops
 * language download/initialisation, before createWorker returns a handle. */
importScripts('./tesseract.min.js')
const base=new URL('./',self.location.href).href
let engine
self.onmessage=async({data})=>{
 try{
  if(!engine){
   engine=await Tesseract.createWorker(data.langs,1,{
    workerPath:base+'worker.min.js',corePath:base,langPath:base+'lang',
    workerBlobURL:false,cacheMethod:'write',gzip:true,
    logger:m=>self.postMessage({kind:'progress',stage:m.status,value:m.progress}),
    errorHandler:()=>self.postMessage({kind:'error'})
   })
   await engine.setParameters({tessedit_pageseg_mode:Tesseract.PSM.AUTO,preserve_interword_spaces:'0'})
  }
  const {data:result}=await engine.recognize(new Uint8Array(data.image))
  self.postMessage({kind:'result',text:result.text,confidence:result.confidence})
 }catch{self.postMessage({kind:'error'})}
}
