/* Local accounts remain available offline; cloud sessions use Supabase Auth. */
(()=>{
 const K='lumora.v1',UK='lumora.users',SK='lumora.session',CHOICE='lumora.auth.openCloud';
 const $=(s,e=document)=>e.querySelector(s), cloud=window.LumoraCloud,configured=!!cloud?.enabled;
 const read=(k,fallback=null)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??fallback}catch{return fallback}};
 const users=()=>read(UK,{}),saveUsers=u=>localStorage.setItem(UK,JSON.stringify(u));
 const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),rnd=()=>hex(crypto.getRandomValues(new Uint8Array(16))),enc=s=>new TextEncoder().encode(s);
 async function hash(pw,salt){const key=await crypto.subtle.importKey('raw',enc(pw),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc(salt),iterations:150000},key,256))}
 const firstDeviceAccount=localStorage.getItem(SK);
 const oldData=()=>{const name=firstDeviceAccount;const saved=name&&name!=='guest'&&!name.startsWith('cloud:')&&users()[name]?read(K+'.u.'+name):read(K);return saved};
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
    if(complete!==true&&last?.pending&&!confirm('Some changes have not reached the cloud. They are saved on this device. Sign out anyway?')){out.disabled=false;return}
    sync?.stop();await cloud.signOut()
   }
   localStorage.removeItem(SK);if(configured&&key==='guest')sessionStorage.setItem(CHOICE,'1');location.reload()
  };
  chip.append(av,nm);
  if(prepared){chip.append(status);sync=cloud.startSync(prepared,s=>{last=s;status.textContent=s.text;status.title=s.conflict?'Click to reload and merge device changes':'Click to sync now';status.dataset.pending=String(s.pending)});status.onclick=()=>last?.conflict?location.reload():sync.flush()}
  else if(configured&&key!=='guest'){const btn=document.createElement('button');btn.className='btn ghost';btn.textContent='Connect cloud';btn.onclick=chooseCloud;chip.append(btn)}
  chip.append(out);$('header').insertBefore(chip,$('#th'));
  const sc=document.createElement('script');sc.src='app.js?v=20270101c';document.body.append(sc)
 }
 function panel(content){
  const before=$('.auth');if(before)before.remove();
  const o=document.createElement('div');o.className='auth';o.innerHTML=content;document.body.append(o);return o
 }
 function finish(o,key,label,prepared){o.remove();boot(key,label,prepared)}
 const directStudy=/^#\/(?:anatomy|atlas-quiz|atlas-flash)(?:\?|$)/.test(location.hash);
 const accountName=s=>String(s.user?.user_metadata?.name||s.user?.email?.split('@')[0]||'Cloud account').slice(0,80);
 async function enterCloud(o,s){const p=await cloud.prepare(s,oldData());sessionStorage.removeItem(CHOICE);finish(o,'cloud',accountName(s),p)}
 function errorText(o,message,good=false){const el=$('.autherr',o);if(!el)return;el.textContent=message||'';el.classList.toggle('authsuccess',good)}
 async function switchLocal(o){if(configured)await cloud.signOut();sessionStorage.removeItem(CHOICE);deviceGate()}
 function cloudGate(initial=''){
  const o=panel(`<form class="authcard"><img src="favicon.svg" alt="" width="56" height="56"><h2>Welcome to Lumora</h2><p class="muted">Your cloud account keeps flashcards and study progress available across devices.</p><div class="tabs"><button type="button" data-m="in" class="on">Sign in</button><button type="button" data-m="up">Create account</button></div><input class="input" type="email" name="email" placeholder="Email address" aria-label="Email address" required autocomplete="email"><input class="input" name="name" placeholder="Display name (optional)" aria-label="Display name" autocomplete="nickname" hidden><input class="input" name="pw" type="password" placeholder="Password" aria-label="Password" required autocomplete="current-password"><input class="input" name="pw2" type="password" placeholder="Repeat password" aria-label="Repeat password" autocomplete="new-password" hidden><button type="button" class="btn ghost recover">Forgot password?</button><p class="autherr" role="status" aria-live="polite"></p><button class="btn primary" type="submit">Sign in</button><button type="button" class="btn ghost guest">Continue as guest</button><button type="button" class="btn ghost local">Use an existing device-only account</button><small class="muted">Cloud accounts use verified email. Device-only accounts remain available separately.</small></form>`);
  const f=$('form',o),email=f.elements.email,name=f.elements.name,pw=f.elements.pw,pw2=f.elements.pw2,go=$('[type=submit]',o);let mode='in';
  const msg=(m,good=false)=>errorText(o,m,good);msg(initial);
  o.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{mode=b.dataset.m;o.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));name.hidden=pw2.hidden=mode==='in';pw2.required=mode==='up';go.textContent=mode==='in'?'Sign in':'Create account';pw.autocomplete=mode==='in'?'current-password':'new-password';$('.recover',o).hidden=mode==='up';msg('')});
  $('.guest',o).onclick=async()=>{await cloud.signOut();sessionStorage.removeItem(CHOICE);finish(o,'guest','Guest')};
  $('.local',o).onclick=()=>switchLocal(o);
  $('.recover',o).onclick=async()=>{if(!email.value.trim()||!email.checkValidity()){msg('Enter your email address first.');email.focus();return}try{await cloud.recover(email.value.trim());msg('If this email has an account, a password reset link is on its way.',true)}catch(e){msg(e.message||'Could not request password reset')}};
  f.onsubmit=async e=>{e.preventDefault();msg('');go.disabled=true;try{
   if(mode==='up'&&pw.value.length<8){msg('Use a password of at least 8 characters.');return}
   if(mode==='up'&&pw.value!==pw2.value){msg('Passwords do not match.');return}
   const s=mode==='up'?await cloud.signUp(email.value.trim(),pw.value,name.value.trim()||email.value.split('@')[0]):await cloud.signIn(email.value.trim(),pw.value);
   if(!s){msg('Check your email to confirm your new account, then sign in.',true);return}
   await enterCloud(o,s)
  }catch(e){msg(e.message||'Cloud login failed. Your local study data is unchanged.')}finally{go.disabled=false}};
  email.focus()
 }
 function passwordGate(s){
  const o=panel(`<form class="authcard"><h2>Choose a new password</h2><input class="input" name="pw" type="password" aria-label="New password" placeholder="New password" autocomplete="new-password" required minlength="8"><input class="input" name="pw2" type="password" aria-label="Repeat password" placeholder="Repeat password" autocomplete="new-password" required minlength="8"><p class="autherr" role="status"></p><button type="submit" class="btn primary">Save password</button><button type="button" class="btn ghost cancel">Cancel</button></form>`);
  const f=$('form',o),p=f.elements.pw,p2=f.elements.pw2,go=$('[type=submit]',o);$('.cancel',o).onclick=async()=>{await cloud.signOut();cloudGate()};
  f.onsubmit=async e=>{e.preventDefault();if(p.value!==p2.value){errorText(o,'Passwords do not match.');return}go.disabled=true;try{await cloud.changePassword(p.value);await enterCloud(o,s)}catch(e){errorText(o,e.message||'Could not save your password')}finally{go.disabled=false}}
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
     if(r.recovery){passwordGate(r.session);return}
     const o=panel('<div class="authcard"><h2>Opening your account…</h2><p class="muted">Loading cloud progress, or your offline copy.</p></div>');
     try{await enterCloud(o,r.session);return}catch(e){o.remove();cloudGate(e.message||'Could not open the cloud account');return}
    }
   }catch(e){cloudGate(e.message||'Could not open the cloud account');return}
   if(forceCloud){cloudGate();return}
  }
  if(cur==='guest'){boot('guest','Guest');return}
  if(cur&&Object.hasOwn(us,cur)){boot(cur,us[cur].name);return}
  if(directStudy){boot('guest','Guest');return}
  configured?cloudGate():deviceGate()
 }
 start();
})();
