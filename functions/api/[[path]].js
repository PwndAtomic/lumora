/* Cloudflare Pages Functions. Private D1 binding; never expose tokens or DB credentials.
 * The browser derives a salted PBKDF2-SHA256 verifier (600,000 iterations) over HTTPS.
 * The server stores only a hash of the verifier, never the password or verifier itself.
 */
const ORIGINS=new Set(['https://pwndatomic.github.io','https://uselumora.pages.dev']);
const MAX_STATE=1650000,SESSION_SECONDS=90*86400,ITERATIONS=600000;
const enc=new TextEncoder();
const now=()=>Math.floor(Date.now()/1000);
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)))}
function same(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0
}
const allowedName=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(s)&&!['guest','constructor','prototype','__proto__'].includes(s);
const validHex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const normalize=s=>typeof s==='string'?s.trim().toLowerCase():'';
function response(req,value,status=200){
 const origin=req.headers.get('Origin');
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Vary':'Origin'};
 if(origin&&ORIGINS.has(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Methods']='GET, POST, PUT, OPTIONS';headers['Access-Control-Allow-Headers']='Authorization, Content-Type';headers['Access-Control-Max-Age']='600'}
 return new Response(status===204?null:JSON.stringify(value),{status,headers})
}
class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
async function json(req,limit=4096){
 const n=Number(req.headers.get('Content-Length')||0);if(n>limit)throw new ApiError(413,'Your study data is too large');
 const raw=await req.arrayBuffer();if(raw.byteLength>limit)throw new ApiError(413,'Your study data is too large');
 try{return JSON.parse(new TextDecoder().decode(raw))}catch{throw new ApiError(400,'Invalid request')}
}
async function authLimit(db,req,username,registration=false){
 const bucket=Math.floor(now()/900);
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';
 const keys=[await digest('ip:'+ip),await digest('username:'+username)];
 const sql='INSERT INTO auth_limits(key,bucket,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN bucket=excluded.bucket THEN count+1 ELSE 1 END,bucket=excluded.bucket RETURNING count';
 const rows=await db.batch(keys.map(k=>db.prepare(sql).bind(k,bucket)));
 if((rows[0].results?.[0]?.count||0)>35||(rows[1].results?.[0]?.count||0)>(registration?6:10))throw new ApiError(429,'Too many attempts. Try again in a few minutes.');
 if(Math.random()<.03)await db.prepare('DELETE FROM auth_limits WHERE bucket < ?').bind(bucket-4).run()
}
async function sessionFor(db,account){
 const token=random(32),hash=await digest(token),expires=now()+SESSION_SECONDS;
 await db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(hash,account.id,expires).run();
 if(Math.random()<.03)await db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()).run();
 return {access_token:token,expires_at:expires,user:{id:account.id,username:account.username,user_metadata:{name:account.username}}}
}
async function user(req,db){
 const match=/^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization')||'');
 if(!match)throw new ApiError(401,'Please sign in');
 const tokenHash=await digest(match[1]);
 const row=await db.prepare('SELECT a.id,a.username,s.expires_at FROM sessions s JOIN accounts a ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at > ?').bind(tokenHash,now()).first();
 if(!row)throw new ApiError(401,'Please sign in again');return {...row,tokenHash}
}
const validState=s=>s&&typeof s==='object'&&!Array.isArray(s)&&Array.isArray(s.sets)&&s.days&&typeof s.days==='object'&&!Array.isArray(s.days);
export async function onRequest({request:req,env}){
 const origin=req.headers.get('Origin');
 if(origin&&!ORIGINS.has(origin))return response(req,{error:'Origin not allowed'},403);
 if(req.method==='OPTIONS')return response(req,null,204);
 const db=env.DB;
 if(!db)return response(req,{error:'Server database is not connected'},503);
 const path=new URL(req.url).pathname.replace(/\/$/,'');
 let stage='ROUTE';
 try{
  if(path==='/api/health'&&req.method==='GET'){
   stage='HEALTH_CRYPTO';
   // Exercise the same crypto primitive as login/registration, without creating an account.
   const hash=await digest('abc');
   if(hash!=='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'||!validHex(random(32),64))throw new Error('Authentication crypto unavailable');
   stage='HEALTH_SCHEMA';
   // Validate every required table/column against the live binding; never read account data.
   await db.batch([
    db.prepare('SELECT id,username,salt,verifier_hash,created_at FROM accounts WHERE 0'),
    db.prepare('SELECT token_hash,user_id,expires_at FROM sessions WHERE 0'),
    db.prepare('SELECT key,bucket,count FROM auth_limits WHERE 0'),
    db.prepare('SELECT user_id,state,revision,updated_at FROM progress WHERE 0')
   ]);
   return response(req,{ok:true,service:'lumora-d1',revision:2,authCrypto:true})
  }
  if(path==='/api/auth/challenge'&&req.method==='POST'){
   const body=await json(req),username=normalize(body?.username);
   if(!allowedName(username))throw new ApiError(400,'Choose a valid username (3–32 letters or numbers)');
   stage='AUTH_CHALLENGE';
   const row=await db.prepare('SELECT salt FROM accounts WHERE username=?').bind(username).first();
   // Nonexistent users have a deterministic dummy salt, so this endpoint does not confirm registration.
   const salt=row?.salt||(await digest('lumora-dummy-salt:'+username)).slice(0,32);
   return response(req,{salt,iterations:ITERATIONS})
  }
  if(path==='/api/auth/register'&&req.method==='POST'){
   const body=await json(req),username=normalize(body?.username),salt=body?.salt,verifier=body?.verifier;
   if(!allowedName(username)||!validHex(salt,32)||!validHex(verifier,64))throw new ApiError(400,'Invalid account details');
   stage='AUTH_RATE';
   await authLimit(db,req,username,true);
   stage='AUTH_REGISTER';
   const id=crypto.randomUUID(),hash=await digest('lumora-v1:'+salt+':'+verifier);
   const result=await db.prepare('INSERT OR IGNORE INTO accounts(id,username,salt,verifier_hash,created_at) VALUES(?,?,?,?,?)').bind(id,username,salt,hash,now()).run();
   if(!result.meta?.changes)throw new ApiError(409,'This username is already taken');
   stage='AUTH_SESSION';
   return response(req,await sessionFor(db,{id,username}),201)
  }
  if(path==='/api/auth/login'&&req.method==='POST'){
   const body=await json(req),username=normalize(body?.username),verifier=body?.verifier;
   if(!allowedName(username)||!validHex(verifier,64))throw new ApiError(401,'Wrong username or password');
   stage='AUTH_RATE';
   await authLimit(db,req,username);
   stage='AUTH_LOGIN';
   const row=await db.prepare('SELECT id,username,salt,verifier_hash FROM accounts WHERE username=?').bind(username).first();
   const salt=row?.salt||(await digest('lumora-dummy-salt:'+username)).slice(0,32);
   const hash=await digest('lumora-v1:'+salt+':'+verifier);
   const ok=same(hash,row?.verifier_hash||'0'.repeat(64));
   if(!row||!ok)throw new ApiError(401,'Wrong username or password');
   stage='AUTH_SESSION';
   return response(req,await sessionFor(db,row))
  }
  if(path==='/api/auth/logout'&&req.method==='POST'){
   stage='AUTH_LOGOUT';
   const a=await user(req,db);await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(a.tokenHash).run();return response(req,{ok:true})
  }
  if(path==='/api/state'&&req.method==='GET'){
   stage='STATE_READ';
   const a=await user(req,db),row=await db.prepare('SELECT state,revision FROM progress WHERE user_id=?').bind(a.id).first();
   return response(req,row?{state:JSON.parse(row.state),revision:row.revision}:null)
  }
  if(path==='/api/state'&&req.method==='PUT'){
   stage='STATE_WRITE';
   const a=await user(req,db),body=await json(req,MAX_STATE+10000);
   const revision=body?.expectedRevision,state=body?.state;
   if(!Number.isSafeInteger(revision)||revision<0||!validState(state))throw new ApiError(400,'Invalid progress data');
   const encoded=JSON.stringify(state);
   if(enc.encode(encoded).byteLength>MAX_STATE)throw new ApiError(413,'Study data exceeds your cloud size limit');
   let result;
   if(revision===0)result=await db.prepare('INSERT OR IGNORE INTO progress(user_id,state,revision,updated_at) VALUES(?,?,1,?)').bind(a.id,encoded,now()).run();
   else result=await db.prepare('UPDATE progress SET state=?,revision=revision+1,updated_at=? WHERE user_id=? AND revision=?').bind(encoded,now(),a.id,revision).run();
   if(!result.meta?.changes)throw new ApiError(409,'Progress has changed on another device');
   return response(req,{revision:revision+1})
  }
  return response(req,{error:'Not found'},404)
 }catch(e){
  if(e instanceof ApiError)return response(req,{error:e.message},e.status);
  // Log only a fixed operation code and coarse error category. Never log the body,
  // username, password proof, session token, bound SQL values or raw exceptions.
  const kind=e instanceof TypeError?'TYPE':/D1_ERROR|SQLITE/i.test(String(e?.message||''))?'D1':'OTHER';
  const code='LUMORA_'+stage+'_'+kind;
  console.error(code);
  return response(req,{error:'Server temporarily unavailable ('+code+')',code},503)
 }
}
