/* Lightweight set sharing/import and optional card images. */
(function wait(){let ok=false;try{ok=typeof db==='object'&&typeof S!=='undefined'&&!!document.querySelector('#app')}catch{}ok?init():setTimeout(wait,60)})();
function init(){
 const enc=new TextEncoder();
 const b64=u=>{let b='';for(let i=0;i<u.length;i+=8192)b+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
 const unb64=t=>{if(!/^[A-Za-z0-9_-]+$/.test(t)||t.length>400000)throw Error('Shared set is too large');t=t.replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';return Uint8Array.from(atob(t),ch=>ch.charCodeAt(0))};
 async function transform(bytes,Constructor,limit){
  const reader=new Blob([bytes]).stream().pipeThrough(new Constructor('deflate-raw')).getReader();let pieces=[],size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('Shared set exceeds the size limit')}pieces.push(value)}}finally{reader.releaseLock()}
  const out=new Uint8Array(size);let offset=0;for(const p of pieces){out.set(p,offset);offset+=p.length}return out
 }
 function currentSet(){return getSet(location.hash.split('/')[2])}
 const curSet=currentSet;
 MODES.push(['spell','Spell','Hear the term and type it','🔊'],['blast','Blast','Shoot the right asteroid','☄️']);window.speak=function(t){if(!('speechSynthesis' in window))return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t),s=curSet();if(s&&s.lang)u.lang=s.lang;speechSynthesis.speak(u)};const _sm=window.startMode;window.startMode=function(s,k){if(k!=='spell'&&k!=='blast')return _sm(s,k);clearInterval(timer);const p=pool(s);if(!p.length){toast('No cards available');return go('set/'+s.id)}S={k,done:0,total:p.length,miss:new Set(),right:0,wrong:0,pool:p,q:shuffle(p)};k==='spell'?rSpell(s):rBlast(s)};function rSpell(s){if(!S.q.length)return finish(s,'Spelled!',S.right+' correct · '+S.wrong+' misses');const c=S.q[0];S.label=S.done+' / '+S.total;frame(s,`<div class='q'><small>Listen and type the term</small><p class='muted'>${esc(c.d)}</p><button class='btn' id='pl'>🔊 Play again</button><input id='an' class='input big' placeholder='Type what you hear' autocomplete='off' autocapitalize='off' spellcheck='false'><div id='fb'></div><button class='btn primary' id='ck'>Check</button></div>`,S.done/S.total*100);const inp=$('#an');inp.focus();$('#pl').onclick=()=>{speak(c.t);inp.focus()};setTimeout(()=>speak(c.t),250);let stage=0,ok=false;const next=()=>{S.q.shift();if(ok)S.done++;else S.q.splice(Math.min(3,S.q.length),0,c);rSpell(s)};const check=()=>{if(stage)return next();stage=1;ok=norm(inp.value)===norm(c.t);inp.disabled=true;inp.classList.add(ok?'correct':'bad');if(ok){S.right++;if(!S.miss.has(c))grade(c,2)}else{S.wrong++;if(!S.miss.has(c))grade(c,0);S.miss.add(c)}$('#fb').innerHTML=ok?`<p class='okmsg'>Correct!</p>`:`<p class='badmsg'>Answer: <b>${esc(c.t)}</b></p>`;$('#ck').textContent='Continue'};$('#ck').onclick=check;inp.onkeydown=e=>{if(e.key==='Enter')check()};S.key=e=>{if(e.key==='Enter'&&stage)check()}}function rBlast(s){let i=0,sc=0,lives=3,rocks=[];const q=shuffle(S.pool);frame(s,`<div class='blast'><div class='bhud'><b id='bs'>Score 0</b><b id='bl'></b></div><h2 id='bt' class='center'></h2><div class='sky' id='sky'></div><p class='hint muted'>Click the asteroid that matches the term before it lands.</p></div>`,0);const sky=$('#sky'),H=sky.clientHeight||420;const hud=()=>{$('#bs').textContent='Score '+sc;$('#bl').textContent='♥'.repeat(Math.max(lives,0))};const lose=()=>{lives--;hud()};const next=()=>{rocks.forEach(r=>r.el.remove());rocks=[];if(i>=q.length||lives<=0){clearInterval(timer);return finish(s,lives>0?'Cleared!':'Game over',sc+' / '+q.length+' correct',lives>0)}const c=q[i];$('#bt').textContent=c.t;hud();opts(c,S.pool).forEach((o,k,a)=>{const el=document.createElement('button');el.className='rock';el.textContent=o.d;el.style.left=(k+.5)/a.length*100+'%';const r={el,y:-60-Math.random()*120,ok:o===c};el.onclick=()=>{if(r.ok){sc++;grade(c,2);i++;next()}else{lose();grade(c,0);el.remove();rocks=rocks.filter(x=>x!==r);if(lives<=0)next()}};rocks.push(r);sky.append(el)})};next();timer=setInterval(()=>{const v=30+i*1.5;rocks.forEach(r=>{r.y+=v*.016;r.el.style.top=r.y+'px'});const hit=rocks.find(r=>r.ok&&r.y>H-60);if(hit){lose();grade(q[i],0);i++;next()}},16)}

 async function share(s){
  if(!window.CompressionStream){downloadJson(s,(s.title||'lumora-set')+'.json');return}
  try{
   const data=enc.encode(JSON.stringify({t:s.title,d:s.desc,c:s.cards.map(c=>[c.t,c.d])}));
   const compressed=await transform(data,CompressionStream,300000);
   const link='https://uselumora.pages.dev/#/import/'+b64(compressed);
   if(navigator.share){try{await navigator.share({title:s.title,url:link});return}catch(e){if(e.name==='AbortError')return}}
   try{await navigator.clipboard.writeText(link);toast('Share link copied')}catch{prompt('Copy this link',link)}
  }catch{downloadJson(s,(s.title||'lumora-set')+'.json');toast('Set exported as JSON')}
 }
 let importing=false,lastHash='';
 async function doImport(){
  const hash=location.hash;if(!hash.startsWith('#/import/')||importing||hash===lastHash)return;
  importing=true;lastHash=hash;
  try{
   if(!window.DecompressionStream)throw Error('This browser cannot open compressed sets. Use Import JSON instead.');
   const j=JSON.parse(new TextDecoder().decode(await transform(unb64(hash.slice(9)),DecompressionStream,2000000)));
   if(!j||typeof j.t!=='string'||!j.t.trim()||j.t.length>500||!Array.isArray(j.c)||!j.c.length||j.c.length>10000||j.c.some(c=>!Array.isArray(c)||c.length!==2||typeof c[0]!=='string'||typeof c[1]!=='string'||c[0].length>10000||c[1].length>30000))throw Error('Invalid shared set');
   if(location.hash!==hash)return;
   if(!confirm('Import "'+j.t+'" ('+j.c.length+' cards) into your sets?')){go('');return}
   const [s]=validateSets([{title:j.t,desc:typeof j.d==='string'?j.d:'',cards:j.c.map(([t,d])=>({t,d}))}]);
   db.sets.unshift(s);if(!save()){db.sets.shift();throw Error('Could not save this set')}
   toast('Set imported');go('set/'+s.id);
  }catch(e){if(location.hash===hash){toast(e.message||'Invalid share link');go('')}}finally{importing=false}
 }
 function shrink(f){return new Promise((resolve,reject)=>{const im=new Image(),url=URL.createObjectURL(f);im.onload=()=>{try{const k=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,im.width*k|0);c.height=Math.max(1,im.height*k|0);c.getContext('2d').drawImage(im,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.78))}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};im.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Could not read the image'))};im.src=url})}
 function enhance(){
  const set=currentSet(),shareButton=$('#shr');if(set&&shareButton)shareButton.onclick=()=>share(set);
  const copy=$('#cp');if(set&&copy)copy.onclick=async()=>{const text=set.cards.map(c=>c.t+'\t'+c.d).join('\n');try{await navigator.clipboard.writeText(text);toast('Cards copied')}catch{prompt('Copy your cards',text)}};
  const more=$('.set-more>div');if(set&&more&&!$('#set-folder',more)){const group=document.createElement('div');group.className='set-preferences';group.innerHTML='<label>Folder<input class="input" id="set-folder" placeholder="Optional folder"></label><label>Voice language<select class="input" id="set-voice"><option value="">Automatic</option>'+[['en-US','English'],['nl-NL','Nederlands'],['fr-FR','Français'],['de-DE','Deutsch'],['es-ES','Español'],['it-IT','Italiano'],['pt-PT','Português'],['ja-JP','日本語'],['zh-CN','中文'],['ko-KR','한국어'],['ru-RU','Русский']].map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label>';more.prepend(group);const folder=$('#set-folder',group),voice=$('#set-voice',group);folder.value=set.folder||'';voice.value=set.lang||'';folder.onchange=()=>{set.folder=folder.value.trim().slice(0,80);save()};voice.onchange=()=>{set.lang=voice.value;save()}}
  $$('.row[data-id]').forEach(row=>{
   if($('.imgbtn',row))return;const id=row.dataset.id,b=document.createElement('button');b.type='button';b.className='btn imgbtn';b.setAttribute('aria-label','Add or remove card image');
   const paint=()=>{const u=(db.imgs||{})[id];b.style.backgroundImage=u?'url('+u+')':'';b.textContent=u?'':'Image';b.title=u?'Remove image':'Add image'};paint();
   b.onclick=()=>{if(db.imgs?.[id]){delete db.imgs[id];save();paint();return}const file=document.createElement('input');file.type='file';file.accept='image/*';file.onchange=async()=>{if(!file.files[0])return;try{db.imgs??={};db.imgs[id]=await shrink(file.files[0]);save();paint()}catch(e){toast(e.message||'Image unavailable')}};file.click()};row.insertBefore(b,$('.x',row));
  });
  const card=S?.deck?.[S.i],image=card&&db.imgs?.[card.id];if(image&&$('.card3d'))$$('.face').forEach(face=>{if(!$('.cimg',face)){const im=new Image();im.className='cimg';im.src=image;im.alt='Card image';face.prepend(im)}});
 }
 let busy=false;new MutationObserver(()=>{if(busy)return;busy=true;requestAnimationFrame(()=>{try{enhance()}finally{busy=false}})}).observe($('#app'),{childList:true,subtree:true});
 if(location.hash.startsWith('#/set/')){const set=currentSet();if(set)viewSet(set)}enhance();addEventListener('hashchange',()=>{if(location.hash.startsWith('#/import/'))doImport();else lastHash=''});doImport();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
}
