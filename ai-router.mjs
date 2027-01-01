import {languages,prompt,checked,good,schema} from './ai-core.mjs'
const hosts={
 cloudflare:'https://api.cloudflare.com/client/v4/accounts/',
 groq:'https://api.groq.com/openai/v1/chat/completions',
 pollinations:'https://gen.pollinations.ai/v1/chat/completions',
 zai:'https://api.z.ai/api/paas/v4/chat/completions',
 openrouter:'https://openrouter.ai/api/v1/chat/completions',
 requesty:'https://router.requesty.ai/v1/chat/completions',
 naga:'https://api.naga.ac/v1/chat/completions',
 clod:'https://api.clod.io/v1/chat/completions',
 modelscope:'https://api-inference.modelscope.ai/v1/chat/completions',
 axforge:'https://api.axforge.ai/v1/chat/completions'
}
const key=(env,p)=>env[p.toUpperCase()+'_AI_KEY']
// These are direct model IDs, never routing policies, aliases or custom URLs.
const scopeModels=env=>[...new Set(String(env.MODELSCOPE_FREE_MODELS||'').split(',').map(x=>x.trim()).filter(x=>/^[\w.-]+\/[\w.-]+$/.test(x)))].slice(0,10)
const limits={
 cloudflare:[120,8,2000000],groq:[95,8,190000],zai:[300,8,2000000],
 pollinations:[60,8,2000000],openrouter:[48,8,2000000],
 requesty:[190,15,2000000],naga:[95,8,1000000],
 clod:[48,5,190000],modelscope:[1800,8,5000000],axforge:[100,5,90000]
}
function enabled(env){
 const allowed=(env.AI_FREE_ONLY||'').split(',').map(p=>p.trim())
 return Object.keys(hosts).filter(p=>allowed.includes(p)&&key(env,p)&&(p!=='cloudflare'||/^[a-f0-9]{32}$/.test(env.AI_ACCOUNT_ID))&&(p!=='modelscope'||scopeModels(env).length))
}
// All buckets must fit before a single SQLite statement can increment any.
// An expired lease can be reclaimed even after an isolate stops unexpectedly.
export const reserveSQL="WITH limits AS (SELECT json_extract(value,'$[0]') k,json_extract(value,'$[1]') amount,json_extract(value,'$[2]') cap,json_extract(value,'$[3]') expiry FROM json_each(?1)) INSERT INTO ai_meter(k,used,expires,owner) SELECT k,amount,expiry,?2 FROM limits WHERE NOT EXISTS (SELECT 1 FROM limits l LEFT JOIN ai_meter m ON l.k=m.k WHERE l.amount+CASE WHEN m.expires>?3 THEN m.used ELSE 0 END>l.cap) ON CONFLICT(k) DO UPDATE SET used=excluded.used+CASE WHEN expires>?3 THEN used ELSE 0 END,expires=excluded.expires,owner=excluded.owner"
async function reserve(db,rows,owner){
 const r=await db.prepare(reserveSQL).bind(JSON.stringify(rows),owner,Date.now()).run()
 return r.meta.changes===rows.length
}
const minute=60000,day=86400000
const bucket=(k,cap,unit=day,amount=1)=>[k,amount,cap,(Math.floor(Date.now()/unit)+1)*unit]
const lease=k=>[k,1,1,Date.now()+55000]
async function release(db,k,id){
 await db.prepare('DELETE FROM ai_meter WHERE k=? AND owner=?').bind(k,id).run()
}
async function pause(db,k,until){
 await db.prepare("INSERT INTO ai_meter VALUES (?,1,?,'pause') ON CONFLICT(k) DO UPDATE SET used=1,expires=max(expires,excluded.expires)").bind(k,until).run()
}
const cache=new Map()
async function catalog(p){
 if(cache.get(p)?.expires>Date.now())return cache.get(p).models
 if(p==='requesty'||p==='naga'){
  const requesty=p==='requesty'
  const r=await fetch(requesty?'https://router.requesty.ai/v1/models':'https://api.naga.ac/v1/models',{
   redirect:'error',signal:AbortSignal.timeout(3500),
   ...(!requesty&&{headers:{'x-naga-supported-endpoint':'chat.completions'}})
  })
  if(!r.ok)return []
  const {data}=await r.json()
  if(!Array.isArray(data))return []
  const preferred=['google/gemma-4-31b-it','nvidia/nemotron-3.5-lightning-30b-a3b','nvidia/nemotron-3-ultra-550b-a55b','nvidia/nemotron-3-nano-omni-30b-a3b-reasoning']
  const models=requesty?preferred.filter(id=>data.some(m=>m.id===id&&m.input_price===0&&m.output_price===0)):
   data.filter(m=>typeof m.id==='string'&&/^[\w.-]+\/[\w.-]+:free$/.test(m.id)&&m.status!=='out_of_stock')
    .map(m=>m.id).sort((a,b)=>Number(/qwen|gemma|gpt-oss|glm/i.test(b))-Number(/qwen|gemma|gpt-oss|glm/i.test(a))).slice(0,3)
  cache.set(p,{models,expires:Date.now()+60000})
  return models
 }
 const zai=p==='zai'
 const r=await fetch(zai?'https://docs.z.ai/guides/overview/pricing.md':'https://gen.pollinations.ai/text/models',{signal:AbortSignal.timeout(3500)})
 if(!r.ok)return []
 let models=[]
 if(zai){
  const prices=(await r.text()).split('\n').map(l=>l.replace(/^[>\s]+/,'').split('|').map(v=>v.trim().toLowerCase()).join('|'))
  models=['glm-4.7-flash','glm-4.5-flash'].filter(m=>prices.includes('|'+m+'|free|free|free|free|'))
 }else{
  const list=await r.json()
  models=list.filter(m=>m.free===true&&!m.paid&&!m.premium&&!m.community&&/^[\w.-]+$/.test(m.name)&&m.input_modalities?.includes('text')&&m.output_modalities?.includes('text')&&m.pricing&&Object.values(m.pricing).length&&Object.values(m.pricing).every(v=>v===0)).map(m=>m.name).slice(0,2)
 }
 cache.set(p,{models,expires:Date.now()+300000})
 return models
}
const fixed={cloudflare:['@cf/openai/gpt-oss-20b'],groq:['openai/gpt-oss-20b','openai/gpt-oss-120b','qwen/qwen3.8-27b'],openrouter:['openrouter/free'],clod:['clod/gemma-4-31b-it','clod/qwen3p5-9b','clod/trinity-mini'],axforge:['qwen3.8-27b']}
const speed=new Map()
async function generate(req,env,uid,b,fail){
 const {lang,text,providers,cloud}=b||{},db=env.DB
 if(!Object.hasOwn(languages,lang)||typeof text!=='string'||text.trim().length<15||text.length>2200)fail(400)
 const automatic=cloud===true&&providers===undefined
 if(!automatic&&(!Array.isArray(providers)||providers.length>Object.keys(hosts).length||!providers.every(p=>typeof p==='string'&&Object.hasOwn(hosts,p))))fail(400)
 const allowed=enabled(env).filter(p=>automatic||providers.includes(p))
 if(!allowed.length)fail(automatic?424:503)
 const owner=crypto.randomUUID(),userLock='lock:'+uid,started=Date.now()
 if(!await reserve(db,[lease(userLock),bucket('user:'+uid,40),bucket('rpm:'+uid,8,minute)],owner))fail(429)
 try{
  if(Math.random()<.05)await db.prepare('DELETE FROM ai_meter WHERE k IN (SELECT k FROM ai_meter WHERE expires<=? LIMIT 300)').bind(started).run()
  const msg=prompt(text,lang),tokens=new TextEncoder().encode(msg).length+1900
  const rank={cloudflare:1,groq:2,zai:lang==='zh-Hans'?0:3,requesty:3,naga:4,clod:4,modelscope:5,axforge:6,pollinations:4,openrouter:5}
  const score=p=>rank[p]+(speed.get(p)||0)/5000
  let attempted=false,invalid=false,limited=false
  const ranked=allowed.sort((a,b)=>score(a)-score(b))
  for(const [index,p] of ranked.entries()){
   const providersLeft=ranked.length-index
   const budget=38000-(Date.now()-started)
   if(budget<1500||req.signal.aborted)break
   const deadline=Date.now()+Math.min(budget,Math.max(7000,Math.floor(budget/providersLeft)))
   const models=p==='modelscope'?scopeModels(env):fixed[p]?.slice()||await catalog(p).catch(()=>[])
   if(p==='groq'&&!['en','es'].includes(lang))models.sort((a,b)=>Number(b.startsWith('qwen'))-Number(a.startsWith('qwen')))
   for(const model of models){
    const t=Date.now(),remaining=deadline-t
    if(req.signal.aborted||remaining<1500)break
    const lock='busy:'+p,group=p+':'+model
    const [daily,rpm,td]=limits[p]
    const rows=[lease(lock),bucket('pause:'+p,0,minute,0),bucket('calls:'+p,daily),bucket('minute:'+p,rpm,minute),bucket('tokens:'+p,td,day,tokens)]
    // ModelScope's advertised 200/model is an upper bound; actual quota may be lower.
    if(p==='modelscope')rows.push(bucket('calls:'+group,180),bucket('pause:'+group,0,minute,0))
    // CLōD bills oversized calls: never exceed the free request envelope.
    if(p==='clod'&&tokens-1900>8000)continue
    if(p==='groq')rows.push(bucket('calls:'+group,95),bucket('minute:'+group,7500,minute,tokens),bucket('tokens:'+group,190000,day,tokens))
    if(p==='cloudflare')rows.push(bucket('neurons',9000,day,Math.ceil(tokens*.019+1600*.028)))
    if(!await reserve(db,rows,owner))continue
    attempted=true
    try{
     const cf=p==='cloudflare',url=cf?hosts[p]+env.AI_ACCOUNT_ID+'/ai/run/'+model:hosts[p]
     const body={messages:[{role:'user',content:msg}],max_tokens:1600,...(!cf&&{model})}
     if(p==='groq'&&model.startsWith('openai/')){
      body.reasoning_effort='low'
      body.response_format={type:'json_schema',json_schema:{name:'study',schema,strict:true}}
     }else if(p==='zai'){body.thinking={type:'disabled'};body.response_format={type:'json_object'}}
     if(p==='openrouter')body.provider={allow_fallbacks:false,max_price:{prompt:0,completion:0,request:0}}
     const ctl=new AbortController(),abort=()=>ctl.abort(),timer=setTimeout(abort,Math.min(remaining,14500))
     req.signal.addEventListener('abort',abort,{once:true})
     try{
      const r=await fetch(url,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+key(env,p),'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal})
      const head=r.headers
      if(r.status===429)limited=true
      if([401,402,403].includes(r.status))await pause(db,'pause:'+p,Date.now()+minute)
      if(r.status===429||head.get('x-ratelimit-remaining-requests')==='0'||Number(head.get('x-ratelimit-remaining-tokens')??99999)<tokens){
       const wait=head.get('x-ratelimit-remaining-requests')==='0'?day:Math.min(day,Math.max(minute,(Number(head.get('retry-after'))||60)*1000))
       await pause(db,'pause:'+(p==='modelscope'?group:p),Date.now()+wait)
      }
      if(!r.ok){await r.body?.cancel();if([401,402,403].includes(r.status)||(r.status===429&&p!=='modelscope'))break;continue}
      const data=await r.json(),out=data.result??data
      const cards=checked(out.response??out.choices?.[0]?.message?.content??out.output_text??out.output?.find(o=>o.type==='message')?.content?.[0]?.text,text)
      speed.set(p,Date.now()-t)
      if(cards.length)return {cards,provider:p}
      invalid=true
     }finally{clearTimeout(timer);req.signal.removeEventListener('abort',abort)}
    }catch{speed.set(p,15000)}
    finally{await release(db,lock,owner)}
   }
  }
  fail(invalid?422:limited||!attempted?429:503)
 }finally{await release(db,userLock,owner)}
}
export async function aiRoute(req,env,id,path,{response,json,ApiError}){
 const db=env.DB,send=x=>response(req,x),fail=n=>{throw new ApiError(n,'AI '+n)}
 if(path==='/api/ai'){
  if(req.method==='GET')return send({providers:enabled(env)})
  if(req.method!=='POST')fail(405)
  return send(await generate(req,env,id,await json(req,16000),fail))
 }
 if(req.method==='GET'){
  const row=await db.prepare('SELECT rev,data FROM ai_draft WHERE user_id=?').bind(id).first()
  return send({rev:row?.rev||0,draft:row?JSON.parse(row.data):null})
 }
 if(req.method!=='PUT')fail(405)
 const {rev,draft:d}=await json(req,910000)
 if(!Number.isSafeInteger(rev)||rev<0)fail(400)
 if(!await reserve(db,[bucket('draft:'+id,500),bucket('edit:'+id,40,minute)],'draft'))fail(429)
 let data=null
 if(d!==null){
  if(!d||typeof d.title!=='string'||d.title.length>200||!Object.hasOwn(languages,d.lang)||!Array.isArray(d.cards)||d.cards.length>600||!Array.isArray(d.done)||d.done.length>3000||!d.done.every(x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x)))fail(400)
  const cards=d.cards.map(c=>{
   if(!good(c)||typeof c.section!=='string'||c.section.length>160)fail(400)
   const {question,options,correct,explanation,section}=c
   return {question,options,correct,explanation,section}
  })
  data={title:d.title,lang:d.lang,done:d.done,cards}
 }
 const raw=JSON.stringify(data)
 if(new TextEncoder().encode(raw).length>900000)fail(413)
 const updated=await db.prepare('INSERT INTO ai_draft(user_id,rev,data) SELECT ?1,1,?2 WHERE ?3=0 OR EXISTS(SELECT 1 FROM ai_draft WHERE user_id=?1 AND rev=?3) ON CONFLICT(user_id) DO UPDATE SET rev=rev+1,data=excluded.data WHERE rev=?3 RETURNING rev').bind(id,raw,rev).first()
 if(!updated)fail(409)
 return send(updated)
}
