import {needsOCR} from './ai-ocr.mjs'
// Read only XML parts, never macros, relationships, linked images or external data.
async function office(bytes,ppt,signal){
 const view=new DataView(bytes.buffer),u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 let end=bytes.length-22
 while(end>=0&&u32(end)!==0x06054b50)end--
 if(end<0||u16(end+10)>12000)throw Error('file')
 const parts=[]
 for(let i=0,pos=u32(end+16);i<u16(end+10);i++){
  if(u32(pos)!==0x02014b50)throw Error('file')
  const name=new TextDecoder().decode(bytes.subarray(pos+46,pos+46+u16(pos+28)))
  if(ppt?/^ppt\/slides\/slide\d+\.xml$/.test(name):name==='word/document.xml'){
   parts.push({name,method:u16(pos+10),len:u32(pos+20),offset:u32(pos+42)})
  }
  pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32)
 }
 let budget=32000000
 const slides=[]
 for(const {method,offset,len} of parts.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}))){
  signal.throwIfAborted()
  const start=offset+30+u16(offset+26)+u16(offset+28)
  if(u32(offset)!==0x04034b50||start+len>end||![0,8].includes(method))throw Error('file')
  let stream=new Blob([bytes.subarray(start,start+len)]).stream()
  if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
  const xml=await new Response(stream.pipeThrough(new TransformStream({transform(chunk,c){
   budget-=chunk.length
   if(budget<0)throw Error('size')
   c.enqueue(chunk)
  }}))).text()
  if(/<!DOCTYPE/i.test(xml))throw Error('file')
  const doc=new DOMParser().parseFromString(xml,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('file')
  const lines=[]
  for(const p of doc.getElementsByTagNameNS('*','p')){
   const style=p.getElementsByTagNameNS('*','pStyle')[0]?.getAttributeNS(p.namespaceURI,'val')||''
   const line=Array.from(p.getElementsByTagNameNS('*','t'),n=>n.textContent).join('').trim()
   if(line)lines.push((/heading|title|kop\d|titre|überschrift/i.test(style)?'# ':'')+line)
  }
  if(lines.length)slides.push((ppt?'# ':'')+lines.join('\n'))
 }
 return slides.join('\n\n')
}
export async function readFile(file,signal,progress=()=>{},options={}){
 if(file.size>40000000)throw Error('size')
 const ext=file.name.split('.').pop().toLowerCase()
 let ocr,usedOCR=false,failed=0,low=0,pageNumber=1,total=1,ocrUnavailable=false
 const mode=options.mode||'auto'
 const notify=()=>options.summary?.({usedOCR,failed,low})
 let module
 async function recognize(c){
  usedOCR=true
  try{
   module??=await import('./ai-ocr.mjs')
   ocr??=module.createOCR({lang:options.lang,english:options.english,signal,onProgress:(stage,value)=>progress(pageNumber-1+value,total,{ocr:true,page:pageNumber,stage,value})})
   const result=await ocr.recognize(c)
   if(result.text&&result.confidence<65)low++
   return result.text
  }finally{c.width=c.height=0}
 }
 try{
  if(['png','jpeg','jpg','webp','bmp'].includes(ext)){
   // Images always run through OCR; no generative AI or network upload.
   module=await import('./ai-ocr.mjs')
   const text=await recognize(await module.imageCanvas(file,signal))
   progress(1,1);notify()
   return text
  }
  if(['txt','md','csv','tsv','srt'].includes(ext))return file.text()
  const bytes=new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  if(['docx','pptx'].includes(ext))return office(bytes,ext==='pptx',signal)
  if(ext!=='pdf')throw Error('file')
  const pdf=await import('./pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href
  const job=pdf.getDocument({data:bytes,isEvalSupported:false,useWasm:false,disableFontFace:false,enableXfa:false,cMapUrl:new URL('./cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./standard_fonts/',import.meta.url).href})
  const cancel=()=>{void job.destroy().catch(()=>{})}
  signal.addEventListener('abort',cancel,{once:true})
  let text=''
  try{
   signal.throwIfAborted()
   const doc=await job.promise
   total=doc.numPages
   for(let n=1;n<=total;n++){
    signal.throwIfAborted()
    pageNumber=n
    progress(n-1,total)
    const page=await doc.getPage(n)
    try{
     const {items}=await page.getTextContent()
     let line='',prev
     for(const item of items){
      if(typeof item.str!=='string')continue
      if(prev&&Math.abs(prev.transform[5]-item.transform[5])>Math.max(3,item.height*.6)){line+='\n';prev=null}
      if(prev&&item.transform[4]-prev.transform[4]-prev.width>1)line+=' '
      line+=item.str+(item.hasEOL?'\n':'')
      prev=item.hasEOL?null:item
     }
     // Load no OCR module at all for a normal text PDF. If forced, recognise
     // every page; auto mode preserves a usable digital text layer.
     const sparse=needsOCR(line)
     if(mode==='always'||(mode==='auto'&&sparse)){
      if(ocrUnavailable){failed++}else try{
       module??=await import('./ai-ocr.mjs')
       const scanned=await recognize(await module.pageCanvas(page,signal))
       if(scanned&&(mode==='always'||scanned.length>line.trim().length))line=scanned
       else if(!scanned&&!line.trim())failed++
      }catch(e){
       signal.throwIfAborted()
       failed++;ocr?.close();ocr=null;ocrUnavailable=true
      }
     }
     if(text.length+line.length+2>2000000)throw Error('size')
     text+=line+'\n\n'
     options.partial?.(text)
     progress(n,total)
    }finally{page.cleanup()}
   }
   if(!text.trim()&&failed)throw Error('ocr')
   return text
  }finally{signal.removeEventListener('abort',cancel);await job.destroy().catch(()=>{});notify()}
 }finally{ocr?.close()}
}
export function split(text){
 if(text.length>2000000)throw Error('size')
 const groups=[]
 let part='',heading=''
 function flush(){
  if(!part.trim())return
  const body=part.trim(),passages=[]
  for(let i=0;i<body.length;){
   let end=Math.min(i+1900,body.length)
   if(end<body.length){
    const j=Math.max(...['\n','. ','؟','。','! ','? ','।'].map(s=>body.lastIndexOf(s,end-1)))
    if(j>i+950)end=j+1
    else if(body.lastIndexOf(' ',end)>i+950)end=body.lastIndexOf(' ',end)
   }
   const chunk=body.slice(i,end).trim()
   if(chunk.length<100&&passages.length)passages[passages.length-1]+='\n'+chunk
   else if(chunk)passages.push(chunk)
   i=end
  }
  if(groups.length>=3000)throw Error('size')
  groups.push({title:(heading||body.split('\n')[0]).slice(0,100),passages})
  part=''
 }
 for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
  if(line.length<145&&/^\s*(?:#{1,4}\s|(?:chapter|hoofdstuk|chapitre|kapitel|cap[ií]tulo|الفصل|باب|अध्याय)\s|第.{1,8}章|\d+(?:\.\d+)*[.)]?\s+\p{Lu})/iu.test(line)||part.length>24000){
   flush();heading=line.replace(/^#+\s*/,'').trim()
  }
  part+=line+'\n'
 }
 flush()
 return groups.filter(g=>g.passages.some(p=>p.length>=15))
}
