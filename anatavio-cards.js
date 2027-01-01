/* Anatomy sets carry only text and stable Atlas references. The 3D renderer and
   models remain in Anatavio; a single embedded renderer is reused per study session. */
(()=>{
'use strict';
const ORIGIN='https://pwndatomic.github.io',ATLAS=ORIGIN+'/anatavio/app/',VERSION='20270101j';
const ID=/^[A-Za-z0-9._@:-]{1,350}$/, models=new Set(['z-anatomy','bodyparts3d']);
const textId=v=>typeof v==='string'&&ID.test(v)?v:null;
const sourceId=v=>typeof v==='string'&&v.trim()&&v.length<=350&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():null;
const model=v=>models.has(v)?v:null;
function cardMeta(a){
 if(!a||typeof a!=='object'||Array.isArray(a))return null;
 const structureId=textId(a.structureId),modelSet=model(a.modelSet);
 if(!structureId||!modelSet)return null;
 return {structureId,modelSet,kind:a.kind==='fact'?'fact':'identify',...(textId(a.landmarkId)?{landmarkId:a.landmarkId}:{}),...(textId(a.region)?{region:a.region}:{})};
}
const CHAPTER_NAMES={'3':'Arm en hand · botten','4':'Arm en schouder · spieren','5':'Zenuwstelsel','6':'Lichaamswand','7':'Arm · plexus en zenuwen','8':'Been en voet · botten','9':'Been · spieren','10':'Been · plexus en zenuwen','11':'Hersenschedel','12':'Aangezichtsschedel','13':'Hoofd en hals','14':'Herhalingsronde'};
function normalizeHC(value){const m=String(value??'').trim().match(/^(?:HC\s*)?(\d{1,2})$/i);return m&&+m[1]>0?String(+m[1]):null}
function chapters(c){const values=[c?.hc,...(Array.isArray(c?.chapters)?c.chapters.slice(0,100):[])];return [...new Set(values.map(normalizeHC).filter(Boolean))].sort((a,b)=>+a-+b)}
function studyMeta(c){return {...(c?.studyLevel==='easy'||c?.studyLevel==='hard'?{studyLevel:c.studyLevel}:{}),...(c?.studyKind==='identify'||c?.studyKind==='fact'?{studyKind:c.studyKind}:{})}}
function chapterMeta(c){const list=chapters(c),hc=normalizeHC(c?.hc)||list[0];return list.length?{hc,chapters:list}:{}}
function chapterLabel(id){return CHAPTER_NAMES[id]||'Hoofdstuk '+id}
function setMeta(a){const id=sourceId(a?.sourceId),m=model(a?.modelSet);return a?.source==='anatavio'&&id&&m?{source:'anatavio',sourceId:id,modelSet:m}:null;}
function viewerURL(a){const u=new URL(ATLAS);u.searchParams.set('fc-view','card');u.searchParams.set('v',VERSION);u.searchParams.set('model-set',a.modelSet);u.searchParams.set('structure',a.structureId);if(a.landmarkId)u.searchParams.set('landmark',a.landmarkId);u.searchParams.set('theme',document.documentElement.dataset.theme==='dark'?'dark':'light');return u.href}
function fullURL(a){const u=new URL(ATLAS);for(const [k,v] of Object.entries({structure:a.structureId,landmark:a.landmarkId,study:'1',detail:'1',xray:'1','model-set':a.modelSet}))if(v)u.searchParams.set(k,v);return u.href}
async function decode(token){
 if(typeof token!=='string'||!/^([A-Za-z0-9_-]+)$/.test(token)||token.length>400000||!window.DecompressionStream)throw Error('This direct import link is invalid or too large. Open the set again in Anatavio.');
 let base=token.replace(/-/g,'+').replace(/_/g,'/');while(base.length%4)base+='=';
 const bytes=Uint8Array.from(atob(base),c=>c.charCodeAt(0)),reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
 let parts=[],n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>5*1024*1024){await reader.cancel();throw Error('Anatavio set exceeds the direct import limit.')}parts.push(value)}}finally{reader.releaseLock()}
 const out=new Uint8Array(n);let off=0;for(const p of parts){out.set(p,off);off+=p.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out));
}
const descriptorKeys=['deck','fc-hc','model-set','fc-level','fc-layer','fc-region','fc-group','fc-side','fc-kind','fc-search','fc-structure','lang'];
let importCancel=()=>{};
function fetchDeck(hash){return new Promise((resolve,reject)=>{
 const p=new URLSearchParams(hash.split('?')[1]||''),deck=p.get('deck');
 if(deck!=='course'&&deck!=='atlas'){reject(Error('Choose a valid deck in Anatavio.'));return;}
 const u=new URL(ATLAS);u.searchParams.set('fc-view','deck');u.searchParams.set('v',VERSION);
 for(const key of descriptorKeys){const v=p.get(key);if(v&&v.length<=350)u.searchParams.set(key,v);}
 const f=document.createElement('iframe');f.hidden=true;f.title='Anatavio set transfer';f.referrerPolicy='strict-origin-when-cross-origin';
 const request=globalThis.crypto?.randomUUID?.()||String(Date.now()),send=()=>f.contentWindow?.postMessage({channel:'lumora-deck-v1',type:'export',request},ORIGIN);
 let timer;
 const clean=()=>{clearTimeout(timer);window.removeEventListener('message',onMessage);f.remove();if(importCancel===cancel)importCancel=()=>{}};
 const cancel=()=>{clean();reject(Error('Import cancelled.'))};
 const onMessage=e=>{if(e.origin!==ORIGIN||e.source!==f.contentWindow||e.data?.channel!=='anatavio-deck-v1')return;const m=e.data;if(m.type==='ready'){send();return}if(m.request!==request)return;if(m.type==='deck'){clean();resolve(m.deck)}else if(m.type==='error'){clean();reject(Error(typeof m.message==='string'?m.message.slice(0,200):'Anatavio could not export this set.'))}};
 window.addEventListener('message',onMessage);f.addEventListener('load',send);timer=setTimeout(()=>{clean();reject(Error('Anatavio did not respond. Check your connection and retry.'))},60000);importCancel=cancel;f.src=u.href;document.body.append(f);
});}
function validateDeck(raw){
 const meta=setMeta(raw);
 if(raw?.version!==1||!meta||typeof raw.title!=='string'||!raw.title.trim()||raw.title.length>500||!Array.isArray(raw.cards)||!raw.cards.length||raw.cards.length>10000)throw Error('Invalid Anatavio set.');
 const cards=raw.cards.map(c=>{
  if(!c||typeof c.t!=='string'||!c.t.trim()||c.t.length>10000||typeof c.d!=='string'||!c.d.trim()||c.d.length>30000)throw Error('Invalid card in Anatavio set.');
  const a=cardMeta(c.atlas);if(a&&a.modelSet!==meta.modelSet)throw Error('This set mixes unsupported model types.');
  return {t:c.t,d:c.d,...chapterMeta(c),...studyMeta(c),...(/:course:/.test(meta.sourceId)?{studyKind:c.studyKind==='fact'?'fact':'identify'}:{}),...(a?{atlas:a}:{})};
 });
 return {title:raw.title.trim(),desc:typeof raw.desc==='string'?raw.desc.slice(0,5000):'',atlasSource:meta,cards};
}
const pair=c=>JSON.stringify([c.t,c.d]);
const identity=c=>JSON.stringify([c.atlas?.structureId||'',c.atlas?.landmarkId||'',c.atlas?.kind||'',c.t,c.d]);
async function stableId(s){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return Array.from(new Uint8Array(bytes).subarray(0,16),x=>x.toString(16).padStart(2,'0')).join('')}
async function importDeck(hash,db,save,go,toast,host){
 host.className='simple-home';host.innerHTML='<section class="empty-sets" aria-busy="true"><h2>Importing from Anatavio</h2><p class="muted" role="status">Preparing your flashcards. The 3D models stay in Anatavio.</p><a class="btn" href="#/">Cancel</a></section>';
 try{
   const raw=hash.startsWith('#/atlas-import?')?await fetchDeck(hash):await decode(hash.slice('#/atlas-import/'.length));
   if(location.hash!==hash)return;
   const data=validateDeck(raw),meta=data.atlasSource;
   const id='atlas-'+await stableId(meta.sourceId+'|'+meta.modelSet);
   if(location.hash!==hash)return;
   const same=db.sets.find(s=>s.id===id||s.atlasSource?.sourceId===meta.sourceId&&s.atlasSource?.modelSet===meta.modelSet);
   const occurrences=new Map();const prepared=await Promise.all(data.cards.map(async c=>{const key=identity(c),n=occurrences.get(key)||0;occurrences.set(key,n+1);return {...c,id:'atlas-'+await stableId(id+'|'+key+'|'+n)}}));
   if(location.hash!==hash)return;
   const byId=new Map(prepared.map(c=>[c.id,c])), byPair=new Map();
   for(const c of prepared){const key=pair(c),list=byPair.get(key)||[];list.push(c);byPair.set(key,list)}
   // The stable card ID resolves duplicate pairs from different structures. A
   // plain-text legacy pair is upgraded only when the matching metadata agree.
   function upgrade(c){
     const named=byId.get(c.id),list=byPair.get(pair(c))||[];
     const exact=named&&pair(named)===pair(c)?named:null;
     const compatible=list.filter(x=>!c.atlas||!x.atlas||JSON.stringify(c.atlas)===JSON.stringify(x.atlas));
     const candidates=exact?[exact]:compatible;if(!candidates.length)return c;
     const current=chapters(c),all=[...new Set([...current,...candidates.flatMap(chapters)])].sort((a,b)=>+a-+b);
     const ref=candidates[0].atlas,atlas=(!c.atlas&&ref&&candidates.every(x=>JSON.stringify(x.atlas)===JSON.stringify(ref)))?ref:null;
     const levels=candidates.map(x=>x.studyLevel).filter(Boolean),kinds=candidates.map(x=>x.studyKind).filter(Boolean);
     const studyLevel=c.studyLevel||(levels.includes('easy')?'easy':levels.includes('hard')?'hard':undefined);
     const studyKind=c.studyKind||((kinds.length&&kinds.every(k=>k===kinds[0]))?kinds[0]:undefined);
     if(!atlas&&JSON.stringify(current)===JSON.stringify(all)&&studyLevel===c.studyLevel&&studyKind===c.studyKind)return c;
     return {...c,...(atlas?{atlas}:{}),...(all.length?{hc:normalizeHC(c.hc)||all[0],chapters:all}:{}),...(studyLevel?{studyLevel}:{}),...(studyKind?{studyKind}:{})};
   }
   if(same){const cards=same.cards.map(upgrade);if(cards.some((c,i)=>c!==same.cards[i])){const before=same.cards;same.cards=cards;if(!save()){same.cards=before;throw Error('Could not update the Anatavio references.');}toast('Anatavio chapters and 3D references updated')}else toast('Anatavio set is already in your library');go('set/'+same.id);return}
   // Upgrade only a clear match of an older, text-only Anatavio export. Retain all
   // locally edited text, IDs, favorites, review history, images and set runs.
   const legacy=db.sets.find(s=>!s.atlasSource&&s.title===data.title&&typeof s.desc==='string'&&(/pwndatomic\.github\.io\/anatavio\/|#\/anatomy/.test(s.desc))&&s.cards.some(c=>byPair.has(pair(c))));
   let set;
   if(legacy){
     set={...legacy,atlasSource:meta,cards:legacy.cards.map(upgrade)};
   }else{
     set={...data,id,cards:prepared,folder:'Anatavio'};
   }
   if(location.hash!==hash)return;
   const before=db.sets;db.sets=legacy?before.map(s=>s===legacy?set:s):[set,...before];if(!save()){db.sets=before;throw Error('Could not save your set. Free some storage or export a backup before trying again.');}
   toast(legacy?'Anatavio set upgraded':'Anatavio set imported');go('set/'+set.id);
 }catch(e){if(location.hash!==hash)return;host.replaceChildren();const section=document.createElement('section');section.className='empty-sets';const h=document.createElement('h2');h.textContent='Could not import Anatavio set';const p=document.createElement('p');p.className='muted';p.textContent=e?.message||'Please try again.';const retry=document.createElement('button');retry.type='button';retry.className='btn primary';retry.textContent='Try again';retry.onclick=()=>importDeck(hash,db,save,go,toast,host);const back=document.createElement('a');back.className='btn';back.href='#/';back.textContent='Back to sets';section.append(h,p,retry,back);host.append(section);}
}
function esc(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
const frontText=(c,swap)=>c.atlas?.kind==='identify'&&!swap?'Name the highlighted structure':swap?c.d:c.t;
function cardHTML(c,swap){const a=cardMeta(c.atlas);if(!a)return '';
 const identify=a.kind==='identify';return '<div class="atlas-card-layout"><div class="atlas-model-slot"><div class="atlas-model-placeholder" role="status">Loading 3D atlas…</div></div><div class="atlas-card-copy" aria-live="polite"><button type="button" class="atlas-card-flip" id="cd" aria-pressed="false" aria-label="Reveal answer"><span class="atlas-card-front">'+esc(frontText(c,swap))+'</span><span class="atlas-card-back" hidden>'+esc(identify?c.t:swap?c.t:c.d)+(identify?'<small>'+esc(c.d)+'</small>':'')+'</span></button><a class="atlas-card-open btn" href="'+esc(fullURL(a))+'" target="_blank" rel="noopener" hidden>Open in Anatavio ↗</a></div></div>';
}
let host=null,frame=null,slot=null,active=null,modelSet='',ready=false,request='',seq=0,timer=0,observer=null;
const measure=()=>{if(!host||!slot?.isConnected){if(host)host.hidden=true;return}const r=slot.getBoundingClientRect();host.hidden=!(r.width>0&&r.height>0);Object.assign(host.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});};
function conceal(){observer?.disconnect();slot=null;measure();active=null;clearTimeout(timer);}
function destroy(){conceal();host?.remove();host=frame=null;modelSet='';ready=false;request='';}
function status(s){if(!host||!active||!slot?.isConnected)return;const msg=host.querySelector('.atlas-card-status'),p=msg.querySelector('p');msg.hidden=s==='ready';frame.hidden=s==='text'||s==='error';p.textContent=s==='loading'?'Loading 3D anatomy…':s==='text'?'No interactive model is available for this card. Use the definition as a clue.':'Could not load the 3D atlas. You can continue with the text.';
 host.querySelector('.atlas-card-retry').hidden=s!=='error';
 host.querySelector('.atlas-card-clue').textContent=(s==='text'||s==='error')?(active.atlas?.kind==='identify'?active.d:''):'';if(s==='ready'||s==='text'||s==='error')clearTimeout(timer);
}
function awaitModel(){clearTimeout(timer);timer=setTimeout(()=>status('error'),35000)}
function transmit(){if(!frame||!active||!ready)return;const a=cardMeta(active.atlas);if(!a)return;request=String(++seq);status('loading');awaitModel();frame.contentWindow?.postMessage({channel:'lumora-card-v1',type:'show',structureId:a.structureId,landmarkId:a.landmarkId,request},ORIGIN)}
window.addEventListener('message',e=>{
 if(e.origin!==ORIGIN||e.source!==frame?.contentWindow||e.data?.channel!=='anatavio-card-v1'||e.data.type!=='status')return;
 const m=e.data,s=m.status;if(!['loading','ready','text'].includes(s))return;
 if(m.request&&m.request!=='initial'){if(m.request!==request)return;status(s);return}
 if(request)return;
 if(s==='ready'||s==='text'){ready=true;if(active&&active!==frame._initialCard){transmit();return;}}
 status(s);
});
function start(c,newSlot){
 const a=cardMeta(c.atlas);if(!a){conceal();return}
 slot=newSlot;active=c;observer?.disconnect();
 if(!host||modelSet!==a.modelSet){host?.remove();host=document.createElement('section');host.className='atlas-card-frame-host';host.setAttribute('aria-label','Interactive 3D anatomical model');
   frame=document.createElement('iframe');frame.title='Anatavio 3D model';frame.allow='fullscreen';frame.referrerPolicy='strict-origin-when-cross-origin';frame._initialCard=c;
   const panel=document.createElement('div');panel.className='atlas-card-status';panel.setAttribute('role','status');const p=document.createElement('p'),clue=document.createElement('small');clue.className='atlas-card-clue';const retry=document.createElement('button');retry.type='button';retry.className='btn atlas-card-retry';retry.textContent='Retry 3D';retry.hidden=true;retry.onclick=()=>{if(active&&slot){const c=active,n=slot;destroy();start(c,n)}};panel.append(p,clue,retry);host.append(frame,panel);document.body.append(host);ready=false;request='';modelSet=a.modelSet;status('loading');awaitModel();frame.src=viewerURL(a);
 }else if(ready){transmit()}else{status('loading');awaitModel()}
 measure();if(window.ResizeObserver){observer=new ResizeObserver(measure);observer.observe(slot)}
}
window.addEventListener('resize',measure,{passive:true});window.addEventListener('scroll',measure,{passive:true,capture:true});
const visualSize=()=>{if(window.visualViewport)document.documentElement.style.setProperty('--course-viewport-height',window.visualViewport.height+'px');measure()};
window.visualViewport?.addEventListener('resize',visualSize,{passive:true});visualSize();
function onFlip(c,swap,flipped){
 const cd=document.getElementById('cd');if(!cd?.classList.contains('atlas-card-flip'))return;
 cd.querySelector('.atlas-card-front').hidden=flipped;cd.querySelector('.atlas-card-back').hidden=!flipped;
 cd.setAttribute('aria-label',flipped?'Show question':'Reveal answer');const link=document.querySelector('.atlas-card-open');if(link)link.hidden=!flipped;
}
function unmount(){importCancel();destroy()}
window.LumoraAnatavio={cardMeta,setMeta,studyMeta,chapterMeta,chapters,normalizeHC,chapterLabel,frontText,cardHTML,onFlip,start,conceal,unmount,importDeck,fullURL};
})();
