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
export async function mount(host,commit,lifetime,options={}){
 let L=window.aiLabels(),E=window.aiEditorLabels()
 const embedded=options.embedded===true
 const account=window.LumoraAccount,uid=account.cloudId
 const api=(path,opts)=>window.LumoraCloud.ai(uid,path,opts)
 const lang=window.LumoraI18n.language
 let draft={title:'',cards:[],done:[],lang},rev=0,groups=[],page=0,busy=false,job,delay,queue=Promise.resolve(),synced=!!uid,dirty=false,version=0
 const root=document.createElement('section')
 root.className='generator'+(embedded?' embedded-generator':'')
 root.dataset.noI18n=''
 host.replaceChildren(root)
 const el=id=>root.querySelector('#ai-'+id)
 const btn=(id,label,cls='')=>`<button type="button" class="btn ${cls}" id="ai-${id}">${L[label]}</button>`
 root.innerHTML=`<div class="ai-heading"><h2>${L[0]}</h2><button type="button" class="btn ghost" id="ai-close" data-editor-label="1" ${embedded?'':'hidden'}>${E[1]}</button></div>
 <fieldset id="ai-input" disabled>
 <label class="ai-drop" id="ai-drop"><strong data-editor-label="6">${E[6]}</strong><span class="muted" data-editor-label="7">${E[7]}</span><input id="ai-file" type="file" accept=".txt,.md,.csv,.tsv,.srt,.docx,.pptx,.pdf,.png,.jpeg,.jpg,.webp,.bmp"></label>
 <p id="ai-ocr-notice" class="muted" role="status"></p>
 <label><span data-editor-label="12">${E[12]}</span><textarea id="ai-text" aria-label="${E[12]}" dir="auto" class="input" rows="6" maxlength="2000000" placeholder="${E[6]}"></textarea></label>
 <details id="ai-ocr-options"><summary>${L[40]} · OCR</summary>
 <div class="ai-ocr-settings">
 <label>${L[39]}<select class="input" id="ai-ocr-lang">${window.LumoraI18n.supported.map(x=>`<option value="${x.code}">${x.label}</option>`).join('')}</select></label>
 <label>${L[40]}<select class="input" id="ai-ocr-mode"><option value="auto">${L[41]}</option><option value="always">${L[42]}</option><option value="off">${L[43]}</option></select></label>
 <label class="ai-option"><input id="ai-ocr-eng" type="checkbox"> ${L[45]}</label>
 </div><p class="muted">${L[44]}</p></details>
 <details id="ai-parts" hidden><summary>${L[2]} <span id="ai-count"></span></summary><div id="ai-list"></div></details>
 <label>${L[3]}<select class="input" id="ai-lang">${window.LumoraI18n.supported.map(x=>`<option value="${x.code}">${x.label}</option>`).join('')}</select></label>
 <div class="ai-local"><strong>${L[4]}</strong><label class="ai-option"><input id="ai-local" type="checkbox" disabled> ${L[35]}</label><small id="ai-device"></small><label class="ai-option"><input id="ai-cloze" type="checkbox" ${uid?'':'checked'}><span data-editor-label="9">${E[9]}</span></label></div>
 <div class="ai-cloud" ${uid?'':'hidden'}><strong data-editor-label="2">${E[2]}</strong><p class="muted" data-editor-label="15">${E[15]}</p><label class="ai-option" id="ai-select-wrap" hidden><input type="checkbox" id="ai-select-all"><span data-editor-label="3">${E[3]}</span></label>
 <div class="ai-service-grid" id="ai-services"></div><p class="muted" id="ai-provider-status" role="status">…</p><button class="btn ghost" id="ai-retry" type="button" data-editor-label="11" hidden>${E[11]}</button></div>
 <p class="muted">${uid?L[5]:L[24]}</p>
 </fieldset>
 <div class="ai-row">${btn('go',6,'primary')}${btn('stop',7)}<progress id="ai-progress" aria-label="${L[6]}"></progress><output id="ai-info"></output></div>
 <p role="status" id="ai-status"></p><p role="alert" id="ai-error"></p>
 <section id="ai-review" hidden><h2>${L[37]} <span id="ai-total"></span></h2><p>${L[8]}</p>
 <label ${embedded?'hidden':''}>${L[14]}<input class="input" id="ai-title" maxlength="200" dir="auto"></label>
 <div id="ai-cards"></div><div class="ai-row">${btn('prev',32)}${btn('next',31)}<button type="button" class="btn primary" id="ai-save" data-editor-label="0">${embedded?E[0]:L[13]}</button>${btn('sync',34)}${btn('clear',25,'ghost')}</div></section>`
 const info=s=>el('info').textContent=s,error=i=>el('error').textContent=L[i]||''
 function lock(on){
  busy=on;options.onBusy?.(on);el('close').disabled=on
  for(const id of ['go','input','save','clear','sync','title'])el(id).disabled=on
  el('stop').hidden=el('progress').hidden=!on||!job
  el('cards').inert=on;el('prev').disabled=el('next').disabled=on
  el('sync').hidden=!uid
 }
 lock(true)
 el('close').onclick=()=>options.onClose?.()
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
 async function loadProviders(){
  if(!uid)return
  const selected=new Set([...el('services').querySelectorAll(':checked')].map(x=>x.value))
  el('retry').hidden=true;el('provider-status').textContent='…'
  try{
   const {providers}=await api('',{signal:lifetime})
   if(lifetime.aborted)return
   el('services').replaceChildren()
   for(const p of providers.filter(p=>Object.hasOwn(names,p))){
    const label=document.createElement('label'),input=document.createElement('input')
    label.className='ai-option';input.type='checkbox';input.value=p;input.checked=selected.has(p)
    label.append(input,document.createTextNode(names[p]));el('services').append(label)
   }
   el('select-wrap').hidden=!el('services').children.length
   el('provider-status').textContent=el('services').children.length?'':E[5]
   if(!el('services').children.length)el('cloze').checked=true
  }catch{if(lifetime.aborted)return;el('provider-status').textContent=L[17];el('retry').hidden=false;el('cloze').checked=true}
 }
 el('retry').onclick=loadProviders
 el('select-all').onchange=e=>el('services').querySelectorAll('input').forEach(x=>x.checked=e.target.checked)
 el('services').onchange=()=>{const all=el('services').querySelectorAll('input'),picked=el('services').querySelectorAll(':checked').length;el('select-all').checked=picked===all.length;el('select-all').indeterminate=picked>0&&picked<all.length}
 void loadProviders()
 try{
  if(uid){
   const data=await api('/draft',{signal:lifetime})
   rev=data.rev
   if(data.draft){draft=data.draft;el('status').textContent=L[19]}
  }
 }catch{synced=false;el('status').textContent=L[20]}
 if(lifetime.aborted)return
 el('title').value=draft.title
 el('lang').value=draft.lang
 el('ocr-lang').value=lang
 async function device(){
  const target=draft.lang,ok=await ready(target)
  if(target!==draft.lang||lifetime.aborted)return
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
 async function extract(file){
  if(!file||busy||lifetime.aborted)return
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
   if(partial.trim()&&!lifetime.aborted){apply(partial);info(L[50])}
   if(!job.signal.aborted)error(e.message==='size'?28:e.message==='ocr'?49:15)
  }finally{
   if(summary.usedOCR)notice.textContent=L[48]+(summary.failed+summary.low?' ('+(summary.failed+summary.low)+' '+L[51]+')':'')
   job=null;lock(false);el('file').value=''
  }
 }
 el('file').onchange=e=>extract(e.target.files[0])
 for(const name of ['dragenter','dragover'])el('drop').addEventListener(name,e=>{e.preventDefault();if(!busy)el('drop').classList.add('drag-active')})
 el('drop').addEventListener('dragleave',()=>el('drop').classList.remove('drag-active'))
 el('drop').addEventListener('drop',e=>{e.preventDefault();el('drop').classList.remove('drag-active');extract(e.dataTransfer?.files[0])})
 function render(){
  const n=draft.cards.length
  page=Math.min(page,Math.max(0,Math.ceil(n/6)-1))
  el('review').hidden=!n&&!draft.done.length;el('save').disabled=busy||!n
  el('total').textContent='('+n+')'
  el('prev').hidden=!page;el('next').hidden=(page+1)*6>=n
  el('cards').replaceChildren()
  draft.cards.slice(page*6,page*6+6).forEach((c,j)=>{
   const i=page*6+j,node=document.createElement('article')
   node.innerHTML=`<div class="ai-row"><strong>${i+1} · ${escape(c.section)}</strong><button class="btn ghost">${L[12]}</button></div>
   <label>${L[9]}<textarea dir="auto" rows="2" maxlength="450" class="input" data-question>${escape(c.question)}</textarea></label>
   <label>${L[10]}<input class="input" dir="auto" maxlength="250" data-answer value="${escape(c.options[c.correct])}"></label>
   <details class="ai-quiz-details"><summary>${window.LumoraI18n.t('Section & quiz')}</summary>
   <fieldset><legend>${L[10]}</legend>${c.options.map((x,k)=>`<label class="ai-option"><input type="radio" name="correct-${i}" aria-label="${L[10]} ${k+1}" ${k===c.correct?'checked':''}><input class="input" dir="auto" type="text" aria-label="${L[9]} ${i+1} · ${'ABCD'[k]}" maxlength="250" data-option value="${escape(x)}"></label>`).join('')}</fieldset>
   <label>${L[11]}<textarea dir="auto" rows="2" maxlength="650" class="input" data-explanation>${escape(c.explanation)}</textarea></label></details>
   ${c.quote?`<details><summary>${L[22]}</summary><blockquote dir="auto">${escape(c.quote)}</blockquote></details>`:''}`
   node.querySelector('button').onclick=()=>{draft.cards.splice(i,1);changed();render()}
   const answer=node.querySelector('[data-answer]'),choices=node.querySelectorAll('[data-option]')
   node.querySelector('[data-question]').oninput=e=>{c.question=e.target.value;changed()}
   node.querySelector('[data-explanation]').oninput=e=>{c.explanation=e.target.value;changed()}
   answer.oninput=()=>{c.options[c.correct]=answer.value;choices[c.correct].value=answer.value;changed()}
   choices.forEach((x,k)=>x.oninput=()=>{c.options[k]=x.value;if(k===c.correct)answer.value=x.value;changed()})
   node.querySelectorAll('[type=radio]').forEach((x,k)=>x.onchange=()=>{c.correct=k;answer.value=c.options[k];changed()})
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
  if(busy||!valid()||!draft.cards.length)return error(21)
  const title=(options.getTitle?.()?.trim()||draft.title||L[0]).trim().slice(0,200)||L[0]
  const cards=draft.cards.map(c=>({t:c.question,d:c.options[c.correct],section:c.section,quiz:window.LumoraExam.quiz(c)}))
  if(cards.some(c=>!c.quiz))return error(21)
  if(uid&&!window.LumoraCloud.isCurrent(uid))return error(20)
  try{
   const v=version,finalize=()=>{if(version!==v)return;dirty=false;clearTimeout(delay);void persist(true)}
   if(commit([{title,lang:draft.lang,cards}],finalize)){
    if(!embedded)finalize()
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
  let useLocal=el('local').checked;const useCloze=el('cloze').checked
  const providers=Array.from(el('services').querySelectorAll(':checked'),x=>x.value)
  if(!groups.length)return error(15)
  if(!work.length||!(useLocal||useCloze||providers.length))return error(27)
  if(!valid())return error(21)
  if(!draft.title.trim())el('title').value=draft.title=(options.getTitle?.()||L[0]).slice(0,200)
  job=new AbortController();lock(true)
  const {signal}=job
  let i=0,skipped=0,last='',failure=0
  try{
   for(const {text,section} of work){
    signal.throwIfAborted()
    progress(i,work.length)
    const id=await hash(draft.lang+'\n'+text)
    signal.throwIfAborted()
    if(draft.done.includes(id)){i++;continue}
    if(draft.cards.length>=600||draft.done.length>=3000){error(28);break}
    let cards=[]
    if(useLocal){
     try{cards=await local(text,draft.lang,signal);if(cards.length)last=L[35]}catch{useLocal=false;failure=17}
    }
    signal.throwIfAborted()
    if(!cards.length&&providers.length){
     try{
      const data=await api('',{method:'POST',body:{text,lang:draft.lang,providers},signal})
      cards=checked({cards:data.cards},text);last=names[data.provider]
     }catch(e){
      failure=e.status===429?16:e.status===422?18:17
      if(e.status===429||e.status===401||e.status===503)providers.length=0
     }
    }
    signal.throwIfAborted()
    if(!cards.length&&useCloze){cards=cloze(text,draft.lang);last=L[23]}
    if(cards.length){
     for(const c of cards)if(draft.cards.length<600&&unique(draft.cards,c))draft.cards.push({...c,section})
     draft.done.push(id);changed()
     if(i%5===0)void persist()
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
  finally{job=null;lock(false);render();await persist()}
 }
 window.addEventListener('lumora-language-change',()=>{
  const next=window.aiLabels();E=window.aiEditorLabels()
  root.querySelectorAll('[data-editor-label]').forEach(n=>n.textContent=E[Number(n.dataset.editorLabel)])
  el('text').placeholder=E[6]
  for(const node of root.querySelectorAll('h1,h2,button,summary,label,strong,small,.muted,legend')){
   if(node.closest('article')||node.closest('#ai-list')||node.hasAttribute('data-editor-label'))continue
   for(const child of node.childNodes)if(child.nodeType===3){
    const i=L.indexOf(child.data.trim())
    if(i>=0)child.data=child.data.replace(L[i],next[i])
   }
  }
  Array.from(el('ocr-mode').options).forEach((opt,i)=>opt.textContent=next[41+i])
  el('ocr-options').querySelector('summary').textContent=next[40]+' · OCR'
  L=next
  if(root.querySelector('.back'))root.querySelector('.back').textContent='‹ '+window.LumoraI18n.t('New set')
  el('text').setAttribute('aria-label',L[1])
  el('progress').setAttribute('aria-label',L[6])
  render()
 },{signal:lifetime})
 lock(false);render();device()
}
