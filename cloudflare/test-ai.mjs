import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {aiRoute,reserveSQL} from '../ai-router.mjs'
import {checked,cloze} from '../ai-core.mjs'
import {split} from '../ai-files.mjs'
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('cloudflare/schema.sql','utf8'))
sql.exec("INSERT INTO accounts VALUES('u','student','s','h',1)")
const db={prepare(q){
 const stmt=sql.prepare(q)
 return {bind(...args){
  const values=q.includes('?1')?[Object.fromEntries(args.map((a,i)=>[i+1,a]))]:args
  return {run:async()=>({meta:stmt.run(...values)}),first:async()=>stmt.get(...values)}
 }}
}}
const reserve=async rows=>(await db.prepare(reserveSQL).bind(JSON.stringify(rows),'owner',10).run()).meta.changes
assert.equal(await reserve([['a',1,1,100],['b',1,2,100]]),2)
assert.equal(await reserve([['a',1,1,100],['b',1,2,100]]),0)
assert.equal(sql.prepare("select used from ai_meter where k='b'").get().used,1)
const text='Ottawa is the capital of Canada. Paris is the capital of France. Brussels is the capital of Belgium.'
const card={question:'What is the capital of Canada?',options:['Ottawa','Brussels','Paris','London'],correct:0,explanation:'Ottawa is the Canadian capital.',quote:'Ottawa is the capital of Canada.'}
assert.equal(checked({cards:[card]},text).length,1)
for(const mod of [{correct:1},{quote:'invented'},{options:['x','X','y','z']},{extra:true},{correct:'0'}])assert.equal(checked({cards:[{...card,...mod}]},text).length,0)
assert.ok(cloze(text,'en').length)
assert.ok(cloze('Chloroplasts convert sunlight into chemical energy.','en').length)
assert.equal(split('# One\n'+text+'\n# Two\n'+text).length,2)
assert.ok(split(text.repeat(600)).every(g=>g.passages.every(p=>p.length<=2200)))
class ApiError extends Error{constructor(status){super(String(status));this.status=status}}
const env={DB:db,AI_FREE_ONLY:'groq,openrouter',GROQ_AI_KEY:'test',OPENROUTER_AI_KEY:'test'}
const req=(body,path='',id='u')=>aiRoute(new Request('https://example.test',{method:body?'POST':'GET'}),env,id,'/api/ai'+path,{json:async()=>body,ApiError,response:(_,value)=>value})
let calls=[]
globalThis.fetch=async(url,opts)=>{
 calls.push(url)
 if(url.includes('groq'))return new Response('',{status:429})
 assert.equal(JSON.parse(opts.body).model,'openrouter/free')
 return Response.json({choices:[{message:{content:JSON.stringify({cards:[card]})}}]})
}
const body={lang:'en',text,providers:['groq','openrouter']}
await assert.rejects(req({...body,providers:['zai']}),/503/)
assert.equal(calls.length,0)
assert.equal((await req(body)).provider,'openrouter')
assert.equal(calls.length,2)
await assert.rejects(req({...body,providers:['groq']}),/429/)
assert.equal(calls.length,2)
const put=rev=>aiRoute(new Request('https://example.test',{method:'PUT'}),env,'u','/api/ai/draft',{json:async()=>({rev,draft:{lang:'en',title:'Demo',cards:[{...card,section:'Cities'}],done:[],text}}),ApiError,response:(_,v)=>v})
assert.equal((await put(0)).rev,1)
await assert.rejects(put(0),/409/)
assert.equal((await put(1)).rev,2)
const saved=await req(null,'/draft')
assert.equal(saved.draft.cards[0].quote,undefined)
assert.equal(saved.draft.text,undefined)
assert.equal((await req(null,'/draft','other')).draft,null)
console.log('AI quota, consent, fallback, validation, split and draft tests passed')

// Additional providers are opt-in, never selected on behalf of the student.
Object.assign(env,{AI_FREE_ONLY:'requesty,naga,clod,modelscope,axforge',REQUESTY_AI_KEY:'test',NAGA_AI_KEY:'test',CLOD_AI_KEY:'test',MODELSCOPE_AI_KEY:'test',AXFORGE_AI_KEY:'test'})
assert.deepEqual((await req(null)).providers,['requesty','naga','clod','axforge'])
env.MODELSCOPE_FREE_MODELS='Qwen/verified-free-model,policy:other,https://evil.test'
assert.deepEqual((await req(null)).providers,['requesty','naga','clod','modelscope','axforge'])
const seen=[]
const goodReply=()=>Response.json({choices:[{message:{content:JSON.stringify({cards:[card]})}}]})
globalThis.fetch=async(url,opts)=>{
 if(url==='https://router.requesty.ai/v1/models'){
  assert.equal(opts.body,undefined)
  return Response.json({data:[{id:'google/gemma-4-31b-it',input_price:0,output_price:0.1},{id:'nvidia/nemotron-3.5-lightning-30b-a3b',input_price:0,output_price:0}]})
 }
 if(url==='https://api.naga.ac/v1/models'){
  assert.equal(opts.headers['x-naga-supported-endpoint'],'chat.completions')
  assert.equal(opts.body,undefined)
  return Response.json({data:[{id:'qwen/paid'},{id:'qwen/test:free'},{id:'@preset/test:free'}]})
 }
 const model=JSON.parse(opts.body).model
 seen.push([url,model])
 assert.equal(opts.redirect,'error')
 assert.equal(JSON.parse(opts.body).max_tokens,1600)
 if(url.includes('requesty')){assert.equal(model,'nvidia/nemotron-3.5-lightning-30b-a3b');return new Response('',{status:402})}
 if(url.includes('naga'))assert.equal(model,'qwen/test:free')
 if(url.includes('modelscope'))assert.equal(model,'Qwen/verified-free-model')
 if(url.includes('axforge'))assert.equal(model,'qwen3.8-27b')
 if(url.includes('clod'))assert.equal(model,'clod/gemma-4-31b-it')
 return goodReply()
}
await assert.rejects(req({...body,providers:['bogus']}),/400/)
await assert.rejects(req({...body,providers:['groq']}),/503/)
assert.equal(seen.length,0)
assert.equal((await req({...body,providers:['requesty','naga']})).provider,'naga')
assert.equal(seen.length,2)
for(const name of ['clod','modelscope','axforge'])assert.equal((await req({...body,providers:[name]})).provider,name)
assert.equal(sql.prepare("select used from ai_meter where k='calls:modelscope:Qwen/verified-free-model'").get().used,1)
assert.ok(sql.prepare("select used from ai_meter where k='tokens:axforge'").get().used>1900)
assert.ok(sql.prepare("select used from ai_meter where k='tokens:clod'").get().used>1900)
sql.prepare("update ai_meter set used=95 where k='calls:naga'").run()
const before=seen.length
await assert.rejects(req({...body,providers:['naga']}),/429/)
assert.equal(seen.length,before)
console.log('Additional provider opt-in, free selection, fallback and atomic budgets passed')

// Tolerate only a complete JSON envelope; still require exact evidence and schema.
assert.equal(checked('  '+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify({cards:[card]})+'\n'+String.fromCharCode(96).repeat(3),text).length,1)
assert.equal(checked('<think>analysis</think>'+JSON.stringify({cards:[card]}),text).length,1)
assert.equal(checked('not valid JSON',text).length,0)
assert.equal(checked(JSON.stringify({cards:[{...card,quote:'made up'}]}),text).length,0)
// A per-model ModelScope limit must not disable every other model.
env.MODELSCOPE_FREE_MODELS='Qwen/limited,Qwen/second-free'
const scopeCalls=[]
globalThis.fetch=async(url,opts)=>{
 assert.ok(url.includes('modelscope'))
 const model=JSON.parse(opts.body).model
 scopeCalls.push(model)
 return model==='Qwen/limited'?new Response('',{status:429}):goodReply()
}
assert.equal((await req({...body,providers:['modelscope']},'','scope-user')).provider,'modelscope')
assert.deepEqual(scopeCalls,['Qwen/limited','Qwen/second-free'])
scopeCalls.length=0
assert.equal((await req({...body,providers:['modelscope']},'','scope-user')).provider,'modelscope')
assert.deepEqual(scopeCalls,['Qwen/second-free'])
console.log('JSON envelope handling and ModelScope model-specific fallback passed')

// The browser can request generation without sending a provider or model name.
env.AI_FREE_ONLY='groq,openrouter'
const automaticCalls=[]
globalThis.fetch=async (url,opts)=>{
 automaticCalls.push(url)
 if(url.includes('groq'))return new Response('',{status:503})
 assert.equal(JSON.parse(opts.body).model,'openrouter/free')
 return goodReply()
}
assert.equal((await req({lang:'en',text,cloud:true},'','auto-user')).provider,'openrouter')
assert.ok(automaticCalls.at(-1).includes('openrouter'))
env.AI_FREE_ONLY=''
await assert.rejects(req({lang:'en',text,cloud:true},'','auto-user'),/424/)
await assert.rejects(req({lang:'en',text},'','auto-user'),/400/)
console.log('Automatic routing and unconfigured-provider handling passed')
