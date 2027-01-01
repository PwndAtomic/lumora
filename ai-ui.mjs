import {prompt,schema,checked,good,unique,cloze} from './ai-core.mjs'
import {readFile,split} from './ai-files.mjs'
const names={cloudflare:'Cloudflare Workers AI',groq:'Groq',pollinations:'Pollinations',zai:'Z.ai',openrouter:'OpenRouter (free)',requesty:'Requesty',naga:'NagaAI',clod:'CLōD',modelscope:'ModelScope',axforge:'AxForge'}
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('')
const settings=lang=>({expectedOutputs:[{type:'text',languages:[lang.split('-')[0]]}]})
async function ready(lang){
 try{return await globalThis.LanguageModel?.availability(settings(lang))==='available'}catch{return false}
}
async function local(text,lang,signal){
 if(!await ready(lang))throw Error('local')
 const timeout=AbortSignal.any([signal,AbortSignal.timeout(45000)])
 const session=await LanguageModel.create({...settings(lang),signal:timeout})
 try{
  return checked(await session.prompt(prompt(text,lang),{responseConstraint:schema,signal:timeout}),text)
 }finally{session.destroy()}
}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export async function mount(host,commit,lifetime){
 let L=window.aiLabels()
 const account=window.LumoraAccount,uid=account.cloudId
 const api=(path,opts)=>window.LumoraCloud.ai(uid,path,opts)
 const lang=window.LumoraI18n.language
 let draft={title:'',cards:[],done:[],lang},rev=0,groups=[],page=0,busy=false,job,delay,queue=Promise.resolve(),synced=!!uid,dirty=false,version=0
 const root=document.createElement('section')
 root.className='generator'
 root.dataset.noI18n=''
 host.replaceChildren(root)
 const el=id=>root.querySelector('#ai-'+id)
 const btn=(id,label,cls='')=>`<button type="button" class="btn ${cls}" id="ai-${id}">${L[label]}</button>`
 root.innerHTML=`<a href="#/import" class="back">‹ ${window.LumoraI18n.t('Import flashcards')}</a><h1>${L[0]}</h1>
 <fieldset id="ai-input" disabled>
 <details id="ai-ocr-options" open><summary>${L[40]} · OCR</summary>
 <div class="ai-ocr-settings">
 <label>${L[39]}<select class="input" id="ai-ocr-lang">${window.LumoraI18n.supported.map(x=>`<option value="${x.code}">${x.label}</option>`).join('')}</select></label>
 <label>${L[40]}<select class="input" id="ai-ocr-mode"><option value="auto">${L[41]}</option><option value="always">${L[42]}</option><option value="off">${L[43]}</option></select></label>
 <label class="ai-option"><input id="ai-ocr-eng" type="checkbox"> ${L[45]}</label>
 </div><p class="muted">${L[44]}</p></details>
 <label>${L[1]}<input id="ai-file" type="file" accept=".txt,.md,.csv,.tsv,.srt,.docx,.pptx,.pdf,.png,.jpeg,.jpg,.webp,.bmp"></label>
 <p id="ai-ocr-notice" class="muted" role="status"></p>
 <textarea id="ai-text" aria-label="${L[1]}" dir="auto" class="input" rows="6" maxlength="2000000" placeholder="PDF · DOCX · PPTX · TXT · MD · CSV"></textarea>
 <details id="ai-parts" hidden><summary>${L[2]} <span id="ai-count"></span></summary><div id="ai-list"></div></details>
 <label>${L[3]}<select class="input" id="ai-lang">${window.LumoraI18n.supported.map(x=>`<option value="${x.code}">${x.label}</option>`).join('')}</select></label>
 <div class="ai-row"><strong>${L[4]}</strong><label><input id="ai-local" type="checkbox" disabled> ${L[35]}</label><label><input id="ai-cloze" type="checkbox" checked> ${L[23]}</label></div>
 <small id="ai-device"></small>
 <div class="ai-row" id="ai-services"></div>
 <p class="muted">${uid?L[5]:L[24]}</p>
 </fieldset>
 <div class="ai-row">${btn('go',6,'primary')}${btn('stop',7)}<progress id="ai-progress" aria-label="${L[6]}"></progress><output id="ai-info"></output></div>
 <p role="status" id="ai-status"></p><p role="alert" id="ai-error"></p>
 <section id="ai-review" hidden><h2>${L[37]} <span id="ai-total"></span></h2><p>${L[8]}</p>
 <label>${L[14]}<input class="input" id="ai-title" maxlength="200" dir="auto"></label>
 <div id="ai-cards"></div><div class="ai-row">${btn('prev',32)}${btn('next',31)}${btn('save',13,'primary')}${btn('sync',34)}${btn('clear',25,'ghost')}</div></section>`
 const info=s=>el('info').textContent=s,error=i=>el('error').textContent=L[i]||''
 function lock(on){
  busy=on
  for(const id of ['go','input','save','clear','sync','title'])el(id).disabled=on
  el('stop').hidden=el('progress').hidden=!on
  el('cards').inert=on
  el('sync').hidden=!uid
 }
 lock(true)
 const valid=()=>draft.cards.every(good)
 function persist(clear=false){
  clearTimeout(delay)
  if(!uid||!synced||(!dirty&&!clear)||(!clear&&!valid()))return queue
  const snapshot=clear?null:{...draft,done:[...draft.done],cards:draft.cards.map(({quote,...c})=>structuredClone(c))},v=version
  queue=queue.then(async()=>{
   if(!synced)return
   try{
    const r=await api('/draft',{method:'PUT',body:{rev,draft:snapshot}})
    rev=r.rev
    if(v===version){dirty=false;el('status').textContent=clear?'':L[19]}
   }catch(e){
    if(e.status===409)synced=false
    el('status').textContent=L[e.status===409?38:e.status===413?28:20]
   }
  })
  return queue
 }
 function changed(){
  dirty=true;version++;clearTimeout(delay)
  if(uid){el('status').textContent='';delay=setTimeout(()=>persist(),1600)}
 }
 lifetime.addEventListener('abort',()=>{job?.abort();persist()},{once:true})
 try{
  if(uid){
   const data=await api('/draft')
   rev=data.rev
   if(data.draft){draft=data.draft;el('status').textContent=L[19]}
  }
 }catch{synced=false;el('status').textContent=L[20]}
 if(lifetime.aborted)return
 if(uid)api('').then(({providers})=>{
  el('services').innerHTML=providers.filter(p=>Object.hasOwn(names,p)).map(p=>`<label><input type="checkbox" value="${p}"> ${names[p]}</label>`).join('')
 }).catch(()=>error(17))
 el('title').value=draft.title
 el('lang').value=draft.lang
 el('ocr-lang').value=lang
 async function device(){
  const target=draft.lang,ok=await ready(target)
  if(target!==draft.lang)return
  el('local').disabled=!ok
  el('local').checked=ok
  el('device').textContent=ok?'':L[30]
 }
 el('lang').onchange=()=>{draft.lang=el('lang').value;changed();device()}
 el('title').oninput=e=>{draft.title=e.target.value;changed()}
 el('stop').onclick=()=>job?.abort()
 function parse(){
  parsing=null
  groups=[]
  try{groups=split(el('text').value)}catch{error(28)}
  el('parts').hidden=groups.length<2
  el('count').textContent='('+groups.length+')'
  el('list').innerHTML=`<label><input type="checkbox" checked id="ai-all">${L[36]}</label>`+groups.map((g,i)=>`<label><input type="checkbox" checked value="${i}">${escape(g.title)}</label>`).join('')
  el('list').onchange=e=>{
   if(e.target!==el('all')){
    const picked=el('list').querySelectorAll('[value]:checked').length
    el('all').checked=picked===groups.length
    el('all').indeterminate=picked!==0&&picked!==groups.length
   }
  }
  el('all').onchange=e=>el('list').querySelectorAll('[value]').forEach(x=>x.checked=e.target.checked)
 }
 let parsing
 el('text').oninput=()=>{clearTimeout(parsing);parsing=setTimeout(parse,400)}
 function progress(i,n,stage){
  el('progress').max=n;el('progress').value=stage?.ocr?stage.page-1+(stage.stage==='recognizing text'?0.3+0.7*stage.value:0.15):i
  if(stage?.ocr)info((stage.stage==='recognizing text'?L[46]:L[47])+' · '+stage.page+' / '+n+' · '+Math.round(stage.value*100)+'%')
  else info(i+' / '+n)
 }
 el('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file||busy)return
  clearTimeout(parsing);job=new AbortController();lock(true);error();info('')
  let partial='',summary={usedOCR:false,failed:0,low:0}
  const notice=el('ocr-notice')
  notice.textContent='';el('progress').value=0
  const apply=body=>{
   el('text').value=body
   if(!draft.title)el('title').value=draft.title=file.name.replace(/\.[^.]+$/,'').slice(0,200)
   parse()
  }
  try{
   const body=await readFile(file,job.signal,progress,{
    lang:el('ocr-lang').value,mode:el('ocr-mode').value,english:el('ocr-eng').checked,
    partial:text=>{partial=text},summary:v=>{summary=v}
   })
   job.signal.throwIfAborted()
   if(body.length>2000000)throw Error('size')
   if(!body.trim())throw Error('file')
   apply(body);info('')
  }catch(e){
   if(partial.trim()){apply(partial);info(L[50])}
   if(!job.signal.aborted)error(e.message==='size'?28:e.message==='ocr'?49:15)
  }finally{
   if(summary.usedOCR)notice.textContent=L[48]+(summary.failed+summary.low?' ('+(summary.failed+summary.low)+' '+L[51]+')':'')
   lock(false);el('file').value=''
  }
 }
 function render(){
  const n=draft.cards.length
  page=Math.min(page,Math.max(0,Math.ceil(n/6)-1))
  el('review').hidden=!n&&!draft.done.length
  el('total').textContent='('+n+')'
  el('prev').hidden=!page;el('next').hidden=(page+1)*6>=n
  el('cards').replaceChildren()
  draft.cards.slice(page*6,page*6+6).forEach((c,j)=>{
   const i=page*6+j,node=document.createElement('article')
   node.innerHTML=`<div class="ai-row"><strong>${i+1} · ${escape(c.section)}</strong><button class="btn ghost">${L[12]}</button></div>
   <label>${L[9]}<textarea dir="auto" rows="2" maxlength="450" class="input">${escape(c.question)}</textarea></label>
   <fieldset><legend>${L[10]}</legend>${c.options.map((x,k)=>`<label class="ai-option"><input type="radio" name="correct-${i}" aria-label="${L[10]} ${k+1}" ${k===c.correct?'checked':''}><input class="input" dir="auto" type="text" aria-label="${L[9]} ${i+1} · ${'ABCD'[k]}" maxlength="250" value="${escape(x)}"></label>`).join('')}</fieldset>
   <label>${L[11]}<textarea dir="auto" rows="2" maxlength="650" class="input">${escape(c.explanation)}</textarea></label>
   ${c.quote?`<details><summary>${L[22]}</summary><blockquote dir="auto">${escape(c.quote)}</blockquote></details>`:''}`
   node.querySelector('button').onclick=()=>{draft.cards.splice(i,1);changed();render()}
   node.querySelectorAll('textarea').forEach((x,k)=>x.oninput=()=>{c[k?'explanation':'question']=x.value;changed()})
   node.querySelectorAll('[type=text]').forEach((x,k)=>x.oninput=()=>{c.options[k]=x.value;changed()})
   node.querySelectorAll('[type=radio]').forEach((x,k)=>x.onchange=()=>{c.correct=k;changed()})
   el('cards').append(node)
  })
 }
 el('next').onclick=()=>{page++;render();el('review').scrollIntoView()}
 el('prev').onclick=()=>{page--;render();el('review').scrollIntoView()}
 el('sync').onclick=()=>{if(!valid())return error(21);changed();persist()}
 el('clear').onclick=async()=>{
  if(!await window.LumoraConfirm.confirm(L[26]))return
  draft.cards=[];draft.done=[];el('title').value=draft.title='';changed();render();info('');error();await persist(true)
 }
 el('save').onclick=async()=>{
  if(busy||!valid()||!draft.cards.length||!draft.title.trim())return error(21)
  const cards=draft.cards.map(c=>({t:c.question,d:c.options[c.correct],section:c.section,quiz:window.LumoraExam.quiz(c)}))
  if(cards.some(c=>!c.quiz))return error(21)
  if(uid&&!window.LumoraCloud.isCurrent(uid))return error(20)
  try{
   if(commit([{title:draft.title,lang:draft.lang,cards}])){
    dirty=false;clearTimeout(delay);await persist(true)
   }else error(20)
  }catch{error(20)}
 }
 el('go').onclick=async()=>{
  if(busy)return
  error()
  if(parsing){clearTimeout(parsing);parsing=null;parse()}
  const work=Array.from(el('list').querySelectorAll('[value]:checked')).flatMap(x=>{
   const g=groups[Number(x.value)]
   return g.passages.filter(text=>text.length>=15).map(text=>({text,section:g.title.length<=65?g.title:L[2]+' '+(Number(x.value)+1)}))
  })
  const useLocal=el('local').checked,useCloze=el('cloze').checked
  const providers=Array.from(el('services').querySelectorAll(':checked'),x=>x.value)
  if(!groups.length)return error(15)
  if(!work.length||!(useLocal||useCloze||providers.length))return error(27)
  if(!valid())return error(21)
  if(!draft.title.trim())el('title').value=draft.title=L[0]
  lock(true);job=new AbortController()
  const {signal}=job
  let i=0,skipped=0,last='',failure=0
  try{
   for(const {text,section} of work){
    signal.throwIfAborted()
    progress(i,work.length)
    const id=await hash(draft.lang+'\n'+text)
    signal.throwIfAborted()
    if(draft.done.includes(id)){i++;continue}
    if(draft.cards.length>=598||draft.done.length>=3000){error(28);break}
    let cards=[]
    if(useLocal){
     try{cards=await local(text,draft.lang,signal);last=L[35]}catch{}
    }
    signal.throwIfAborted()
    if(!cards.length&&providers.length){
     try{
      const data=await api('',{method:'POST',body:{text,lang:draft.lang,providers},signal})
      cards=checked({cards:data.cards},text);last=names[data.provider]
     }catch(e){
      failure=e.status===429?16:e.status===422?18:17
      if(e.status===429||e.status===401)providers.length=0
     }
    }
    signal.throwIfAborted()
    if(!cards.length&&useCloze){cards=cloze(text,draft.lang);last=L[23]}
    if(cards.length){
     for(const c of cards)if(unique(draft.cards,c))draft.cards.push({...c,section})
     draft.done.push(id);changed()
     if(i%10===0||useLocal||providers.length)await persist()
     render()
    }else skipped++
    progress(++i,work.length)
    info(i+' / '+work.length+' · '+last+' · '+L[33]+' '+skipped)
    if(!cards.length&&!providers.length&&!useCloze&&!useLocal)break
    await new Promise(resolve=>setTimeout(resolve,0))
   }
   if(failure||skipped)error(failure||18)
   if(i===work.length&&!skipped)info(i+' / '+work.length+' · '+(last||L[37]))
  }catch{if(!signal.aborted)error(17)}
  finally{lock(false);render();await persist()}
 }
 window.addEventListener('lumora-language-change',()=>{
  const next=window.aiLabels()
  for(const node of root.querySelectorAll('h1,h2,button,summary,label,strong,small,.muted,legend')){
   if(node.closest('article')||node.closest('#ai-list'))continue
   for(const child of node.childNodes)if(child.nodeType===3){
    const i=L.indexOf(child.data.trim())
    if(i>=0)child.data=child.data.replace(L[i],next[i])
   }
  }
  Array.from(el('ocr-mode').options).forEach((opt,i)=>opt.textContent=next[41+i])
  el('ocr-options').querySelector('summary').textContent=next[40]+' · OCR'
  L=next
  root.querySelector('.back').textContent='‹ '+window.LumoraI18n.t('Import flashcards')
  el('text').setAttribute('aria-label',L[1])
  el('progress').setAttribute('aria-label',L[6])
  render()
 },{signal:lifetime})
 lock(false);render();device()
}
