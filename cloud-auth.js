/* Lumora cloud accounts: Supabase Auth + row-level protected progress.
 * Public key only. Passwords are handled by Supabase and never stored here.
 * Local storage is an offline cache; database revisions prevent stale writes.
 */
(()=>{
 const cfg=window.LUMORA_AUTH||{}, rawGet=Storage.prototype.getItem,rawSet=Storage.prototype.setItem,rawRemove=Storage.prototype.removeItem;
 const get=k=>rawGet.call(localStorage,k),set=(k,v)=>rawSet.call(localStorage,k,v),del=k=>rawRemove.call(localStorage,k);
 const parse=(raw,fallback=null)=>{try{return raw?JSON.parse(raw):fallback}catch{return fallback}};
 const AUTH='lumora.cloud.session.v1', META='lumora.cloud.meta.v1.', CACHE='lumora.v1.cloud.', LIMIT=2800000;
 const validState=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Array.isArray(v.sets)&&v.days&&typeof v.days==='object'&&!Array.isArray(v.days);
 const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
 const jwtPayload=s=>{try{return JSON.parse(atob(s.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch{return null}};
 let endpoint='',key='';
 try{const u=new URL(String(cfg.url||''));const k=String(cfg.publishableKey||'');
  if(u.protocol==='https:'&&u.pathname==='/'&&!u.username&&!u.password&&!u.search&&!u.hash&&(k.startsWith('sb_publishable_')||jwtPayload(k)?.role==='anon')){endpoint=u.origin;key=k}
 }catch{}
 const enabled=!!(endpoint&&key);
 const validSession=s=>s&&uuid(s.user?.id)&&typeof s.access_token==='string'&&typeof s.refresh_token==='string';
 function readSession(){const s=parse(get(AUTH));return validSession(s)&&s.project===endpoint?s:null}
 function remember(r,fallbackUser){
  const s={project:endpoint,access_token:r.access_token,refresh_token:r.refresh_token,expires_at:Number(r.expires_at)||Math.floor(Date.now()/1000)+(Number(r.expires_in)||3600),user:r.user||fallbackUser};
  if(!validSession(s))throw Error('Authentication response is incomplete');
  set(AUTH,JSON.stringify(s));return s
 }
 class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
 async function request(path,{method='GET',body,token,headers={}}={}){
  if(!enabled)throw Error('Cloud accounts are not configured');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const r=await fetch(endpoint+path,{method,signal:controller.signal,credentials:'omit',cache:'no-store',headers:{apikey:key,...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
   const t=await r.text(),d=parse(t,t);
   if(!r.ok)throw new ApiError(r.status,(typeof d==='object'&&(d.msg||d.message||d.error_description||d.error))||('Server returned '+r.status));
   return d
  }finally{clearTimeout(timer)}
 }
 let refreshInFlight=null;
 async function session(force=false){
  let s=readSession();if(!s)throw new ApiError(401,'Please sign in again');
  if(!force&&s.expires_at>Date.now()/1000+60)return s;
  if(refreshInFlight)return refreshInFlight;
  const refresh=async()=>{
   const current=readSession();if(!current)throw new ApiError(401,'Please sign in again');
   if(current.access_token!==s.access_token&&current.expires_at>Date.now()/1000+60)return current;
   const r=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:current.refresh_token}});
   // A concurrent sign-out must not resurrect a session.
   if(readSession()?.user.id!==current.user.id)throw new ApiError(401,'Signed out');
   return remember(r,current.user)
  };
  refreshInFlight=(navigator.locks?.request('lumora-cloud-session',refresh)||refresh()).finally(()=>refreshInFlight=null);
  return refreshInFlight
 }
 async function authed(path,opts={}){
  const initial=await session();try{return await request(path,{...opts,token:initial.access_token})}
  catch(e){if(e.status!==401)throw e;const next=await session(true);if(next.user.id!==initial.user.id)throw new ApiError(401,'Account changed');return request(path,{...opts,token:next.access_token})}
 }
 const redirect=()=>location.origin+location.pathname;
 async function signIn(email,password){const r=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});return remember(r)}
 async function signUp(email,password,name){const r=await request('/auth/v1/signup?redirect_to='+encodeURIComponent(redirect()),{method:'POST',body:{email,password,data:{name}}});return r?.access_token?remember(r):null}
 async function recover(email){await request('/auth/v1/recover?redirect_to='+encodeURIComponent(redirect()),{method:'POST',body:{email}})}
 async function changePassword(password){await authed('/auth/v1/user',{method:'PUT',body:{password}})}
 async function restore(){
  // Supabase's client-only confirmation/recovery redirect uses a URL fragment.
  // Never leave credentials in the shareable Lumora URL.
  const hash=new URLSearchParams(location.hash.slice(1)),access=hash.get('access_token'),refresh=hash.get('refresh_token'),error=hash.get('error_description');
  if(access||refresh||error){
   history.replaceState(null,'',location.pathname+location.search+'#/');
   if(error)throw Error(error);
   if(!access||!refresh)throw Error('Confirmation link is incomplete');
   const user=await request('/auth/v1/user',{token:access});const s=remember({access_token:access,refresh_token:refresh,expires_in:hash.get('expires_in'),user});
   return {session:s,recovery:hash.get('type')==='recovery'}
  }
  return {session:readSession(),recovery:false}
 }
 async function signOut(){
  try{if(readSession())await authed('/auth/v1/logout?scope=local',{method:'POST'})}catch{}finally{del(AUTH)}
 }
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
  // A run is indivisible: combining indexes with a different shuffled order would corrupt it.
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
 const ownRow=id=>'/rest/v1/lumora_state?user_id=eq.'+encodeURIComponent(id);
 async function pull(id){const rows=await authed(ownRow(id)+'&select=state,revision');const r=Array.isArray(rows)?rows[0]:null;if(r&&!validState(r.state))throw Error('Invalid cloud study data. No changes were made.');return r}
 function meta(id){return parse(get(META+id),{})}
 function saveMeta(id,m){set(META+id,JSON.stringify(m))}
 async function prepare(s,migration){
  const id=s.user.id,cache=CACHE+id;let local=parse(get(cache)),m=meta(id),row;
  const hadCache=validState(local);if(!hadCache)local=null;
  try{row=await pull(id)}catch(e){
   if(!hadCache||[401,403].includes(e.status))throw e;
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
  else if(validState(migration)&&confirm('Import the flashcards and study progress from your existing on-device account into this new cloud account?')){state=migration;dirty=true}
  if(state)set(cache,JSON.stringify(state));
  saveMeta(id,{revision:Number(row?.revision)||0,dirty,omitted:m.omitted||[]});
  return {session:s,cache,status:merged?'Device changes merged':dirty?'Changes waiting to sync':'Cloud account ready',pending:dirty}
 }
 let sync=null;
 function startSync(prepared,onStatus){
  const id=prepared.session.user.id,cache=prepared.cache;let stopped=false,timer=0,running=null,blocked=false;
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
   if(!m.dirty||!validState(state))return true;
   const current=readSession();if(!current||current.user.id!==id){status('Sign in to sync changes',true);return false}
   status('Syncing…',true);
   try{
    const out=payload(state),rev=Number(m.revision)||0;
    let rows;
    if(rev===0)rows=await authed('/rest/v1/lumora_state',{method:'POST',body:{user_id:id,state:out.data,revision:1},headers:{Prefer:'return=representation'}});
    else rows=await authed(ownRow(id)+'&revision=eq.'+rev,{method:'PATCH',body:{state:out.data,revision:rev+1},headers:{Prefer:'return=representation'}});
    const result=Array.isArray(rows)?rows[0]:null;
    if(!result)throw new ApiError(409,'Cloud state changed');
    await baseline(id,{revision:result.revision,state:out.data});
    const again=get(cache)!==raw;saveMeta(id,{revision:Number(result.revision),dirty:again,omitted:out.omitted});
    status(again?'More changes waiting':out.omitted.length?'Synced · some large images stay local':'Cloud synced',again);
    if(again)schedule(150);
    return !again
   }catch(e){
    if(e.status===409){blocked=true;status('Cloud changed — reload to merge',true,true)}
    else status(e.status===401||e.status===403?'Sign in again to sync':e.message?.includes('size limit')||e.status===413?'Cloud storage limit — local copy safe':'Offline or server unavailable — local copy safe',true);
    return false
   }
  }
  function flush(){
   clearTimeout(timer);
   if(stopped||blocked)return Promise.resolve(false);
   if(running)return running;
   running=upload().finally(()=>running=null);return running
  }
  const online=()=>schedule(0),hidden=()=>{if(document.visibilityState==='hidden')flush()},other=e=>{if(e.key===cache||e.key===META+id){blocked=true;status('Changed in another tab — reload to merge',true,true)}};
  addEventListener('online',online);document.addEventListener('visibilitychange',hidden);addEventListener('storage',other);
  sync={changed,flush,stop(){stopped=true;clearTimeout(timer);removeEventListener('online',online);document.removeEventListener('visibilitychange',hidden);removeEventListener('storage',other)}};
  if(prepared.pending)schedule(100);
  return sync
 }
 window.LumoraCloud={enabled,signIn,signUp,recover,changePassword,restore,signOut,prepare,startSync};
})();
