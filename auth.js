/* Simple server accounts on Cloudflare. Legacy device accounts remain available to migrate progress. */
(()=>{
 const K='lumora.v1',UK='lumora.users',SK='lumora.session',CHOICE='lumora.auth.openCloud';
 const $=(s,e=document)=>e.querySelector(s), cloud=window.LumoraCloud,configured=!!cloud?.enabled;
 const read=(k,fallback=null)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??fallback}catch{return fallback}};
 const users=()=>read(UK,{}),saveUsers=u=>localStorage.setItem(UK,JSON.stringify(u));
 const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),rnd=()=>hex(crypto.getRandomValues(new Uint8Array(16))),enc=s=>new TextEncoder().encode(s);
 async function hash(pw,salt){const key=await crypto.subtle.importKey('raw',enc(pw),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc(salt),iterations:150000},key,256))}
 const firstDeviceAccount=localStorage.getItem(SK);
 const oldData=()=>{const name=firstDeviceAccount;if(name?.startsWith('cloud:'))return null;const saved=name&&name!=='guest'&&!name.startsWith('cloud:')&&users()[name]?read(K+'.u.'+name):read(K);return saved};
 const chooseCloud=()=>{sessionStorage.setItem(CHOICE,'1');location.reload()};
 let started=false;
 function boot(key,label,prepared=null){
  if(started)return;started=true;
  const namespace=prepared?.cache||(key==='guest'?K:K+'.u.'+key);
  localStorage.setItem(SK,prepared?'cloud:'+prepared.session.user.id:key);
  let sync=null,last=null;
  if(namespace!==K){
   const get=Storage.prototype.getItem,set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
   // Only the Lumora app data key is redirected; other keys and iframe storage are untouched.
   Storage.prototype.getItem=function(k){return get.call(this,this===localStorage&&k===K?namespace:k)};
   Storage.prototype.setItem=function(k,v){const mapped=this===localStorage&&k===K;const result=set.call(this,mapped?namespace:k,v);if(mapped&&prepared)sync?.changed();return result};
   Storage.prototype.removeItem=function(k){return remove.call(this,this===localStorage&&k===K?namespace:k)};
  }
  const chip=document.createElement('div');chip.className='chip lumora-account';
  const av=document.createElement('span');av.className='avatar';av.textContent=label.slice(0,1).toUpperCase();
  const nm=document.createElement('b');nm.textContent=label;
  const status=document.createElement('button');status.type='button';status.className='btn ghost lumora-sync';status.setAttribute('aria-live','polite');status.hidden=!prepared;
  const out=document.createElement('button');out.className='btn ghost';out.type='button';out.textContent=key==='guest'?'Sign in':'Sign out';
  out.onclick=async()=>{
   if(prepared){
    out.disabled=true;
    const complete=await sync?.flush();
    if(complete!==true&&last?.pending&&!await window.LumoraConfirm.confirm('Some changes have not reached the cloud. They are saved on this device. Sign out anyway?',{title:'Sign out',accept:'Sign out'})){out.disabled=false;return}
    sync?.stop();await cloud.signOut()
   }
   localStorage.removeItem(SK);if(configured&&key==='guest')sessionStorage.setItem(CHOICE,'1');location.reload()
  };
  if(key==='guest')chip.append(av,nm);
  else{const account=document.createElement('a');account.className='lumora-account-link';account.href='#/account';account.title='Account settings';account.setAttribute('aria-label','Account settings');account.append(av,nm);chip.append(account)}
  if(prepared){chip.append(status);sync=cloud.startSync(prepared,s=>{last=s;status.textContent=s.text;status.title=s.conflict?'Click to reload and merge device changes':'Click to sync now';status.dataset.pending=String(s.pending)});status.onclick=()=>last?.conflict?location.reload():sync.flush()}
  else if(configured&&key!=='guest'){const btn=document.createElement('button');btn.className='btn ghost';btn.textContent='Online account';btn.onclick=chooseCloud;chip.append(btn)}
  chip.append(out);$('header').insertBefore(chip,$('#th'));
  async function changePassword(current,next){
   if(prepared)return cloud.changePassword(prepared.session.user.id,current,next);
   if(key==='guest')throw Error('Please sign in first');
   const before=users()[key];if(!before||await hash(current,before.salt)!==before.hash)throw Error('Current password is incorrect');
   const salt=rnd(),nextHash=await hash(next,salt),latest=users();
   if(latest[key]?.hash!==before.hash)throw Error('Password changed elsewhere. Please reload.');
   latest[key]={...latest[key],salt,hash:nextHash};saveUsers(latest);
  }
  window.LumoraAccount={isGuest:key==='guest',cloudId:prepared?.session.user.id||null,open(){if(key==='guest')out.click();else location.hash='#/account'},render(app){if(window.LumoraAccountSettings)window.LumoraAccountSettings.mount(app,{label,guest:key==='guest',online:!!prepared,changePassword,onSignIn:()=>out.click()});else{app.className='simple-home';app.innerHTML='<section class="empty-sets"><h2>Account settings unavailable</h2><p>Reload Lumora to update the app.</p><a class="btn" href="#/">Back to sets</a></section>'}}};
  const sc=document.createElement('script');sc.src='app.js?v=20270101p';document.body.append(sc)
 }
 function panel(content){
  const before=$('.auth');if(before)before.remove();
  const o=document.createElement('div');o.className='auth';o.innerHTML=content;document.body.append(o);return o
 }
 function finish(o,key,label,prepared){o.remove();boot(key,label,prepared)}
 const directStudy=()=>location.hash==='#/sets'||location.hash==='#/import'||location.hash==='#/edit/new'||location.hash==='#/edit/new/ai'||location.hash.startsWith('#/folder/')||location.hash.startsWith('#/import/')||location.hash.startsWith('#/atlas-import/')||location.hash.startsWith('#/atlas-import?')||/^#\/(?:anatomy|atlas-quiz|atlas-flash)(?:\?|$)/.test(location.hash);
 const accountName=s=>String(s.user?.username||s.user?.user_metadata?.name||'Account').slice(0,80);
 async function enterCloud(o,s){const p=await cloud.prepare(s,oldData());sessionStorage.removeItem(CHOICE);finish(o,'cloud',accountName(s),p)}
 function errorText(o,message,good=false){const el=$('.autherr',o);if(!el)return;el.textContent=message||'';el.classList.toggle('authsuccess',good)}
 async function switchLocal(o){if(configured)await cloud.signOut();sessionStorage.removeItem(CHOICE);deviceGate()}
 function cloudGate(initial=''){
  const o=panel(`<form class="authcard"><img src="favicon.svg" alt="" width="56" height="56"><h2>Welcome to Lumora</h2><p class="muted">Sign in to keep your study progress on any device.</p><div class="tabs"><button type="button" data-m="in" class="on">Sign in</button><button type="button" data-m="up">Create account</button></div><input class="input" name="user" placeholder="Username" aria-label="Username" required autocomplete="username" minlength="3" maxlength="32"><input class="input" name="pw" type="password" placeholder="Password" aria-label="Password" required autocomplete="current-password" maxlength="256"><p class="autherr" role="status" aria-live="polite"></p><button class="btn primary" type="submit">Sign in</button><button type="button" class="btn ghost guest">Continue as guest</button>${Object.keys(users()).length?'<button type="button" class="btn ghost local">Existing local account</button>':''}</form>`);
  const f=$('form',o),user=f.elements.user,pw=f.elements.pw,go=$('[type=submit]',o);let mode='in';
  const msg=(m,good=false)=>errorText(o,m,good);msg(initial);
  o.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;o.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));go.textContent=mode==='in'?'Sign in':'Create account';pw.autocomplete=mode==='in'?'current-password':'new-password';msg('')});
  $('.guest',o).onclick=async()=>{await cloud.signOut();sessionStorage.removeItem(CHOICE);finish(o,'guest','Guest')};
  const local=$('.local',o);if(local)local.onclick=()=>switchLocal(o);
  f.onsubmit=async e=>{e.preventDefault();msg('');go.disabled=true;try{
   if(mode==='up'&&pw.value.length<8){msg('Use a password of at least 8 characters.');return}
   const username=user.value.trim();
   const s=mode==='up'?await cloud.signUp(username,pw.value):await cloud.signIn(username,pw.value);
   await enterCloud(o,s)
  }catch(e){msg(e.message||'Could not sign in. Your local study data is unchanged.')}finally{go.disabled=false}};
  if(firstDeviceAccount&&firstDeviceAccount!=='guest'&&!firstDeviceAccount.startsWith('cloud:'))user.value=firstDeviceAccount;
  user.focus()
 }
 function deviceGate(initial=''){
  const o=panel(`<form class="authcard"><img src="favicon.svg" alt="" width="56" height="56"><h2>Welcome to Lumora</h2><p class="muted">Sign in to your existing device-only account. Progress remains on this device.</p><div class="tabs"><button type="button" data-m="in" class="on">Sign in</button><button type="button" data-m="up">Create local account</button></div><input class="input" name="user" aria-label="Username" placeholder="Username" autocomplete="username"><input class="input" name="pw" type="password" aria-label="Password" placeholder="Password" autocomplete="current-password"><input class="input" name="pw2" type="password" aria-label="Repeat password" placeholder="Repeat password" autocomplete="new-password" hidden><p class="autherr" role="status" aria-live="polite"></p><button class="btn primary" type="submit">Sign in</button><button type="button" class="btn ghost guest">Continue as guest</button>${configured?'<button type="button" class="btn ghost cloud">Use cloud account</button>':''}<small class="muted">${configured?'Local accounts are separate from cloud accounts. Existing data can be imported when you create the cloud account.':'Cloud accounts are not connected yet. Device accounts and progress are local only.'}</small></form>`);
  const f=$('form',o),u=f.elements.user,p=f.elements.pw,p2=f.elements.pw2,go=$('[type=submit]',o);let mode='in';
  const err=m=>errorText(o,m);err(initial);
  o.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;o.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));p2.hidden=mode==='in';go.textContent=mode==='in'?'Sign in':'Create local account';p.autocomplete=mode==='in'?'current-password':'new-password';err('')});
  $('.guest',o).onclick=()=>finish(o,'guest','Guest');
  const remote=$('.cloud',o);if(remote)remote.onclick=()=>cloudGate();
  f.onsubmit=async e=>{e.preventDefault();err('');const name=u.value.trim(),key=name.toLowerCase(),pw=p.value,us=users();go.disabled=true;try{
   if(mode==='up'){
    if(!/^[a-z0-9_.-]{3,20}$/.test(key)||key==='guest'||['constructor','prototype','__proto__'].includes(key))return err('Username: 3–20 letters, numbers, . _ - (not guest)');
    if(Object.hasOwn(us,key))return err('That username is taken');
    if(pw.length<6)return err('Password must be at least 6 characters');if(pw!==p2.value)return err('Passwords do not match');
    const first=!Object.keys(us).length,salt=rnd();us[key]={name,salt,hash:await hash(pw,salt)};saveUsers(us);
    const old=localStorage.getItem(K);if(first&&old)localStorage.setItem(K+'.u.'+key,old);finish(o,key,name)
   }else{
    const acc=Object.hasOwn(us,key)&&us[key],ok=acc&&await hash(pw,acc.salt)===acc.hash;
    if(!ok){await new Promise(r=>setTimeout(r,500));return err('Wrong username or password')}finish(o,key,acc.name)
   }
  }catch(e){err(e.message||'Could not open your local account')}finally{go.disabled=false}};
  u.focus()
 }
 async function start(){
  const cur=firstDeviceAccount,us=users(),forceCloud=sessionStorage.getItem(CHOICE)==='1';
  if(configured){
   try{
    const r=await cloud.restore();
    if(r.session){
     const o=panel('<div class="authcard"><h2>Opening your account…</h2><p class="muted">Loading cloud progress, or your offline copy.</p></div>');
     try{await enterCloud(o,r.session);return}catch(e){o.remove();cloudGate(e.message||'Could not open the cloud account');return}
    }
   }catch(e){cloudGate(e.message||'Could not open the cloud account');return}
   if(forceCloud){cloudGate();return}
  }
  if((!location.hash||location.hash==='#/'||location.hash==='#/home')&&!forceCloud&&(!cur||cur==='guest')&&window.LumoraLanding){document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';$('#th').onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark'};window.LumoraLanding.mount($('#app'));const enter=()=>{if(!location.hash||location.hash==='#/'||location.hash==='#/home')return;removeEventListener('hashchange',enter);void start()};addEventListener('hashchange',enter);return}
  if(cur==='guest'&&location.hash==='#/signin'&&configured){cloudGate();return}
  if(cur==='guest'){boot('guest','Guest');return}
  if(cur&&Object.hasOwn(us,cur)){boot(cur,us[cur].name);return}
  if(directStudy()){boot('guest','Guest');return}
  configured?cloudGate():deviceGate()
 }
 start();
})();
