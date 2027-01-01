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
