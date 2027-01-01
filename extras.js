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
 const oldSpeak=window.speak;window.speak=function(t){if(!('speechSynthesis' in window))return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t),s=currentSet();if(s?.lang)u.lang=s.lang;speechSynthesis.speak(u)};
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
  $$('.row[data-id]').forEach(row=>{
   if($('.imgbtn',row))return;const id=row.dataset.id,b=document.createElement('button');b.type='button';b.className='btn imgbtn';b.setAttribute('aria-label','Add or remove card image');
   const paint=()=>{const u=(db.imgs||{})[id];b.style.backgroundImage=u?'url('+u+')':'';b.textContent=u?'':'Image';b.title=u?'Remove image':'Add image'};paint();
   b.onclick=()=>{if(db.imgs?.[id]){delete db.imgs[id];save();paint();return}const file=document.createElement('input');file.type='file';file.accept='image/*';file.onchange=async()=>{if(!file.files[0])return;try{db.imgs??={};db.imgs[id]=await shrink(file.files[0]);save();paint()}catch(e){toast(e.message||'Image unavailable')}};file.click()};row.insertBefore(b,$('.x',row));
  });
  const card=S?.deck?.[S.i],image=card&&db.imgs?.[card.id];if(image&&$('.card3d'))$$('.face').forEach(face=>{if(!$('.cimg',face)){const im=new Image();im.className='cimg';im.src=image;im.alt='Card image';face.prepend(im)}});
 }
 let busy=false;new MutationObserver(()=>{if(busy)return;busy=true;requestAnimationFrame(()=>{try{enhance()}finally{busy=false}})}).observe($('#app'),{childList:true,subtree:true});
 enhance();addEventListener('hashchange',()=>{if(location.hash.startsWith('#/import/'))doImport();else lastHash=''});doImport();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
}
