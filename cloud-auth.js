/* Lumora cloud accounts: Cloudflare Pages Functions + private D1.
 * Passwords are derived in the browser with PBKDF2 before sending a verifier.
 * Local storage is an offline cache; database revisions prevent stale writes.
 */
(()=>{
 const cfg=window.LUMORA_AUTH||{}, rawGet=Storage.prototype.getItem,rawSet=Storage.prototype.setItem,rawRemove=Storage.prototype.removeItem;
 const get=k=>rawGet.call(localStorage,k),set=(k,v)=>rawSet.call(localStorage,k,v),del=k=>rawRemove.call(localStorage,k);
 const parse=(raw,fallback=null)=>{try{return raw?JSON.parse(raw):fallback}catch{return fallback}};
 const AUTH='lumora.cloud.session.v2', META='lumora.cloud.meta.v1.', CACHE='lumora.v1.cloud.', LIMIT=1550000;
 const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const cardId=v=>typeof v==='string'&&v.length>0&&v.length<=500;
 const validState=v=>object(v)&&Array.isArray(v.sets)&&v.sets.length<=1000&&object(v.days)&&Object.values(v.days).every(n=>Number.isSafeInteger(n)&&n>=0)&&v.sets.every(set=>object(set)&&cardId(set.id)&&typeof set.title==='string'&&Array.isArray(set.cards)&&set.cards.length<=10000&&set.cards.every(c=>object(c)&&cardId(c.id)&&typeof c.t==='string'&&typeof c.d==='string'));
 const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
 const allowed=new Set(['https://uselumora.pages.dev']);
 let endpoint='';
 try{const u=new URL(String(cfg.url||''));if(allowed.has(u.origin)&&u.pathname==='/'&&!u.username&&!u.password&&!u.search&&!u.hash)endpoint=u.origin}catch{}
 const enabled=!!endpoint;
 const validSession=s=>s&&uuid(s.user?.id)&&typeof s.access_token==='string'&&/^[0-9a-f]{64}$/.test(s.access_token);
 function readSession(){const s=parse(get(AUTH));return validSession(s)&&s.project===endpoint?s:null}
 function remember(r){
  const s={project:endpoint,access_token:r.access_token,expires_at:Number(r.expires_at),user:r.user};
  if(!validSession(s)||!Number.isFinite(s.expires_at))throw Error('Authentication response is incomplete');
  set(AUTH,JSON.stringify(s));return s
 }
 class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
 async function request(path,{method='GET',body,token,signal}={}){
  if(!enabled)throw Error('Cloud accounts are not connected');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),path.startsWith('/api/ai')?(method==='GET'?12000:48000):method==='PUT'?60000:15000);
  const cancel=()=>controller.abort();
  if(signal?.aborted)cancel();else signal?.addEventListener('abort',cancel,{once:true});
  try{
   const r=await fetch(endpoint+path,{method,signal:controller.signal,credentials:'omit',cache:'no-store',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const t=await r.text(),d=parse(t,t);
   if(!r.ok)throw new ApiError(r.status,(typeof d==='object'&&(d?.error||d?.message))||('Server returned '+r.status));
   return d
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel)}
 }
 async function authed(path,opts={}){
  const {expectedUser,...requestOptions}=opts;
  const s=readSession();if(!s||s.expires_at<=Date.now()/1000||(expectedUser&&s.user.id!==expectedUser))throw new ApiError(401,'Please sign in again');
  const result=await request(path,{...requestOptions,token:s.access_token});
  // Another tab can switch accounts while a request is in flight. Never copy or
  // upload one user's study data under another account's local namespace.
  if(expectedUser&&readSession()?.user.id!==expectedUser)throw new ApiError(401,'Account changed in another tab');
  return result
 }
 const enc=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
 const normalize=s=>String(s||'').trim().toLowerCase();
 async function verifier(password,salt){
  if(!/^[0-9a-f]{32}$/.test(salt))throw Error('Invalid server response');
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  const saltBytes=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:saltBytes,iterations:600000},key,256));
 }
 async function signIn(username,password){
  username=normalize(username);
  const challenge=await request('/api/auth/challenge',{method:'POST',body:{username}});
  if(challenge?.iterations!==600000)throw Error('Account server is not ready');
  const proof=await verifier(password,challenge.salt);
  return remember(await request('/api/auth/login',{method:'POST',body:{username,verifier:proof}}))
 }
 async function signUp(username,password){
  username=normalize(username);
  if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username))throw Error('Username: 3–32 letters or numbers, . _ -');
  if(password.length<8||password.length>256)throw Error('Use a password of 8–256 characters');
  const salt=hex(crypto.getRandomValues(new Uint8Array(16))),proof=await verifier(password,salt);
  return remember(await request('/api/auth/register',{method:'POST',body:{username,salt,verifier:proof}}))
 }
 async function changePassword(userId,currentPassword,newPassword){
  const s=readSession();
  if(!s||s.user.id!==userId||typeof s.user.username!=='string')throw new ApiError(401,'Please sign in again');
  if(typeof currentPassword!=='string'||!currentPassword||currentPassword.length>256)throw Error('Enter your current password');
  if(typeof newPassword!=='string'||newPassword.length<8||newPassword.length>256)throw Error('Use a new password of 8–256 characters');
  if(currentPassword===newPassword)throw Error('Choose a different new password');
  const challenge=await request('/api/auth/challenge',{method:'POST',body:{username:s.user.username}});
  if(challenge?.iterations!==600000)throw Error('Account server is not ready');
  const salt=hex(crypto.getRandomValues(new Uint8Array(16)));
  const [currentVerifier,newVerifier]=await Promise.all([verifier(currentPassword,challenge.salt),verifier(newPassword,salt)]);
  if(readSession()?.access_token!==s.access_token)throw new ApiError(401,'Account changed in another tab');
  const result=await authed('/api/auth/password',{method:'POST',expectedUser:userId,body:{currentVerifier,salt,verifier:newVerifier}});
  if(result?.ok!==true)throw Error('Password could not be changed');
 }
 async function restore(){return {session:readSession(),recovery:false}}
 async function signOut(){const s=readSession();try{if(s&&navigator.onLine!==false)await request('/api/auth/logout',{method:'POST',token:s.access_token})}catch{}finally{if(!s||readSession()?.access_token===s.access_token)del(AUTH)}}
 const safeKeys=o=>Object.keys(o||{}).filter(k=>!['__proto__','prototype','constructor'].includes(k));
 const eq=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
 const isObject=o=>o&&typeof o==='object'&&!Array.isArray(o);
 function merge(base,local,remote,path=[]){
  if(eq(local,remote))return local;
  if(eq(local,base))return remote;
  if(eq(remote,base))return local;
  if(local===undefined)return remote;
  if(remote===undefined)return local;
  if(path[0]==='days'&&path.length===2&&Number.isFinite(local)&&Number.isFinite(remote))return Number.isFinite(base)?Math.max(0,local+remote-base):Math.max(local,remote);
  // Quiz options and correct index form one indivisible authored question.
  if(path[0]==='sets'&&path.at(-1)==='quiz')return local;
  // A run is indivisible: combining indexes with a different shuffled order would corrupt it.
  if(path.length===2&&path[0]==='setRuns'&&isObject(local)&&isObject(remote))return Number(local.updatedAt||0)>=Number(remote.updatedAt||0)?local:remote;
  if(path.length===2&&path[0]==='anatomyRuns'&&isObject(local)&&isObject(remote)){
   if(eq(local.order,remote.order))return Number(local.index)>=Number(remote.index)?local:remote;
   return local
  }
  if(path[0]==='atlasQuiz'&&path.length===2&&path[1]==='active'){
   if(local&&remote&&local.startedAt===remote.startedAt)return Number(local.index)>=Number(remote.index)?local:remote;
   return local
  }
  if(Array.isArray(local)&&Array.isArray(remote)&&[...local,...remote].every(x=>isObject(x)&&typeof x.id==='string')){
   const map=a=>new Map((Array.isArray(a)?a:[]).map(x=>[x.id,x]));
   const b=map(base),l=map(local),r=map(remote),ids=[...new Set([...l.keys(),...r.keys()])];
   let out=ids.map(id=>merge(b.get(id),l.get(id),r.get(id),path.concat(id))).filter(x=>x!==undefined);
   if(path[0]==='atlasQuiz'&&path[1]==='sessions')out=out.sort((a,b)=>(a.endedAt||0)-(b.endedAt||0)).slice(-200);
   return out
  }
  if(isObject(local)&&isObject(remote)){
   const out=Object.create(null);for(const k of new Set([...safeKeys(base),...safeKeys(local),...safeKeys(remote)])){const v=merge(base?.[k],local[k],remote[k],path.concat(k));if(v!==undefined)out[k]=v}return out
  }
  return local // concurrent changes to the identical field keep this device's value
 }
 // Explicit device migration: preserve independent records, cloud edits on
 // identical fields, and the strongest known scheduling progress.
 function mergeMigration(cloud,guest){
  const out=merge(undefined,cloud,guest);
  const score=c=>Number(c?.reps||0)+Number(c?.lapses||0);
  const cm=new Map(cloud.sets.map(s=>[s.id,s])),gm=new Map(guest.sets.map(s=>[s.id,s]));
  out.sets=out.sets.map(set=>{
   const a=cm.get(set.id),b=gm.get(set.id);if(!a||!b)return set;
   const ac=new Map(a.cards.map(c=>[c.id,c])),bc=new Map(b.cards.map(c=>[c.id,c]));
   return {...set,cards:set.cards.map(c=>{
    const x=ac.get(c.id),y=bc.get(c.id);if(!x||!y)return c;
    const result={...c};if(score(y)>score(x))for(const k of ['reps','ease','int','lapses','due'])if(y[k]!==undefined)result[k]=y[k];
    if(x.star||y.star)result.star=true;return result
   })}
  });
  const a=cloud.atlasQuiz,b=guest.atlasQuiz;
  if(a&&b&&out.atlasQuiz){
   const srs={...(out.atlasQuiz.srs||{})};for(const k of safeKeys(b.srs))if(score(b.srs[k])>score(a.srs?.[k]))srs[k]=b.srs[k];
   out.atlasQuiz={...out.atlasQuiz,srs};
   if(!a.active&&b.active&&!out.atlasQuiz.sessions?.some(s=>s.startedAt===b.active.startedAt))out.atlasQuiz.active=b.active
  }
  return out
 }
 // Baselines live in IndexedDB to avoid duplicating large images in localStorage.
 function baseline(id,value){
  return new Promise(resolve=>{try{const req=indexedDB.open('lumora-cloud-sync-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('snapshots');req.onerror=()=>resolve(null);req.onblocked=()=>resolve(null);req.onsuccess=()=>{const db=req.result,tx=db.transaction('snapshots',value===undefined?'readonly':'readwrite'),os=tx.objectStore('snapshots');let answer=null;if(value===undefined){const q=os.get(id);q.onsuccess=()=>answer=q.result||null}else os.put(value,id);tx.oncomplete=()=>{db.close();resolve(answer)};tx.onerror=()=>{db.close();resolve(null)};tx.onabort=()=>{db.close();resolve(null)}}}catch{resolve(null)}})
 }
 function payload(state){
  const data={...state};let omitted=[];
  if(isObject(state.imgs)){
   const images=Object.entries(state.imgs).filter(([id,v])=>typeof id==='string'&&typeof v==='string'&&/^data:image\/(?:jpeg|png|webp|gif);base64,/.test(v));
   data.imgs=Object.create(null);let n=new TextEncoder().encode(JSON.stringify(data)).length;
   for(const [id,v] of images){const cost=new TextEncoder().encode(JSON.stringify(id)).length+v.length+8;if(n+cost>LIMIT){omitted.push(id);continue}data.imgs[id]=v;n+=cost}
  }
  if(new TextEncoder().encode(JSON.stringify(data)).length>LIMIT)throw Error('Study data exceeds the cloud size limit. Your local copy is safe.');
  return {data,omitted}
 }
 function preserveLocalImages(remote,local,omitted){if(!remote||!local?.imgs||!omitted?.length)return remote;const ids=new Set((remote.sets||[]).flatMap(s=>(s.cards||[]).map(c=>c.id)));const out={...remote,imgs:{...(remote.imgs||{})}};for(const id of omitted)if(ids.has(id)&&typeof local.imgs[id]==='string'&&!out.imgs[id])out.imgs[id]=local.imgs[id];return out}
 async function pull(id){const r=await authed('/api/state',{expectedUser:id});if(r&&(!validState(r.state)||!Number.isSafeInteger(r.revision)||r.revision<1))throw Error('Invalid cloud study data. No changes were made.');return r}
 function meta(id){return parse(get(META+id),{})}
 function saveMeta(id,m){set(META+id,JSON.stringify(m))}
 async function prepare(s,migration){
  const id=s.user.id,cache=CACHE+id,raw=get(cache);let local=parse(raw),m=meta(id),row;
  const assertAccount=()=>{if(readSession()?.user.id!==id)throw new ApiError(401,'Account changed in another tab')};assertAccount();
  const hadCache=validState(local);if(raw&&!hadCache)throw Error('Saved local study data could not be read. It has not been overwritten. Use a backup or sign in from another device.');if(!hadCache)local=null;
  try{row=await pull(id)}catch(e){
   if(!hadCache||[401,403].includes(e.status)||e.message?.startsWith('Invalid cloud'))throw e;
   return {session:s,cache,status:'Offline — changes kept here',pending:!!m.dirty}
  }
  let state=null,dirty=false,merged=false;
  if(row){
   if(local&&m.dirty){
    if(Number(m.revision)===Number(row.revision)){state=local;dirty=true}
    else{
     const b=await baseline(id);const source=b&&Number(b.revision)===Number(m.revision)?b.state:undefined;
     // Keep the original snapshots as recovery copies before merging between devices.
     await baseline(id+':conflict',{local,remote:row.state,at:Date.now()});
     state=merge(source,local,row.state);dirty=true;merged=true
    }
   }else state=preserveLocalImages(row.state,local,m.omitted);
   await baseline(id,{revision:row.revision,state:row.state})
  }else if(local){state=local;dirty=true}
  else state=null;
  let imported=Array.isArray(m.imported)?m.imported.slice(-12):[];
  if(validState(migration)&&(migration.sets.length||Object.keys(migration.days).length||migration.atlasQuiz?.sessions?.length||migration.atlasQuiz?.active||Object.keys(migration.atlasQuiz?.srs||{}).length||Object.keys(migration.anatomyRuns||{}).length)){
   const fingerprint=hex(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(migration))));
   if(!imported.includes(fingerprint)&&await window.LumoraConfirm.confirm('Import the sets and study progress saved on this browser into this cloud account? Only continue if the local data is yours. Existing cloud sets and progress are kept.',{title:'Import local study progress',accept:'Import',cancel:'Not now'})){
    assertAccount();if(state){await baseline(id+':migration',{local:state,guest:migration,at:Date.now()});state=mergeMigration(state,migration)}
    else state=migration;
    imported=[...imported,fingerprint].slice(-12);dirty=true;merged=true
   }
  }
  assertAccount();
  if(state)set(cache,JSON.stringify(state));
  saveMeta(id,{...m,revision:Number(row?.revision)||0,dirty,omitted:m.omitted||[],imported});
  return {session:s,cache,status:merged?'Device changes merged':dirty?'Changes waiting to sync':'Cloud account ready',pending:dirty}
 }
 let sync=null;
 function startSync(prepared,onStatus){
  const id=prepared.session.user.id,cache=prepared.cache;let stopped=false,timer=0,running=null,blocked=false,attempt=0;
  const status=(s,pending=false,conflict=false)=>{if(!stopped)onStatus({text:s,pending,conflict})};
  status(prepared.status,prepared.pending);
  function schedule(delay=900){if(stopped||blocked)return;clearTimeout(timer);timer=setTimeout(()=>flush(),delay)}
  function changed(){
   if(stopped)return;
   try{saveMeta(id,{...meta(id),dirty:true})}catch{}
   status(blocked?'Changes on another device — reload to merge':'Saved on this device',true,blocked);
   schedule()
  }
  async function upload(){
   const m=meta(id),raw=get(cache),state=parse(raw);
   if(!m.dirty)return true;
   if(!validState(state)){status('Invalid local study data — local copy safe',true);return false}
   const current=readSession();if(!current||current.user.id!==id){status('Sign in to sync changes',true);return false}
   status('Syncing…',true);
   try{
    const out=payload(state),rev=Number(m.revision)||0;
    const result=await authed('/api/state',{method:'PUT',expectedUser:id,body:{state:out.data,expectedRevision:rev}});
    if(!result||!Number.isSafeInteger(result.revision)||result.revision!==rev+1)throw new ApiError(409,'Cloud state changed');
    attempt=0;
    await baseline(id,{revision:result.revision,state:out.data});
    const again=get(cache)!==raw;saveMeta(id,{...meta(id),revision:Number(result.revision),dirty:again,omitted:out.omitted});
    status(again?'More changes waiting':out.omitted.length?'Synced · some large images stay local':'Cloud synced',again);
    if(again)schedule(150);
    return !again
   }catch(e){
    if(e.status===409){blocked=true;status('Cloud changed — reload to merge',true,true)}
    else {
     const auth=e.status===401||e.status===403,limit=e.message?.includes('size limit')||e.status===413,invalid=e.status===400||e.status===415;
     status(auth?'Sign in again to sync':limit?'Cloud storage limit — local copy safe':invalid?'Invalid study data — local copy safe':'Offline or server unavailable — local copy safe',true);
     if(!auth&&!limit&&!invalid&&(e.status===undefined||e.status>=500||e.status===429)&&navigator.onLine!==false)schedule(Math.min(60000,2000*Math.pow(2,Math.min(++attempt,5))));
    }
    return false
   }
  }
  function flush(){
   clearTimeout(timer);
   if(stopped||blocked)return Promise.resolve(false);
   if(running)return running;
   running=upload().finally(()=>running=null);return running
  }
  const online=()=>schedule(0),hidden=()=>{if(document.visibilityState==='hidden')flush()},other=e=>{if(e.key===AUTH&&readSession()?.user.id!==id){blocked=true;status('Account changed in another tab — reload',!!meta(id).dirty,true)}else if(e.key===cache||e.key===META+id){blocked=true;status('Changed in another tab — reload to merge',true,true)}};
  addEventListener('online',online);document.addEventListener('visibilitychange',hidden);addEventListener('storage',other);
  sync={changed,flush,stop(){stopped=true;clearTimeout(timer);removeEventListener('online',online);document.removeEventListener('visibilitychange',hidden);removeEventListener('storage',other)}};
  if(prepared.pending)schedule(100);
  return sync
 }
 window.LumoraCloud={enabled,
  ai:(expectedUser,suffix,opts={})=>authed('/api/ai'+suffix,{...opts,expectedUser}),
  isCurrent:id=>readSession()?.user.id===id,
  signIn,signUp,changePassword,restore,signOut,prepare,startSync,folderCreate:(id,body)=>authed('/api/folders',{method:'POST',body,expectedUser:id}),folderList:id=>authed('/api/folders',{expectedUser:id}),folderRevoke:(id,shareId)=>authed('/api/folders/'+shareId,{method:'DELETE',expectedUser:id}),folderRead:shareId=>request('/api/folders/'+shareId)};
})();
