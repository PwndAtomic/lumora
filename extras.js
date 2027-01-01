/* Lightweight set sharing/import and optional card images. */
(function wait(){let ok=false;try{ok=typeof db==='object'&&typeof S!=='undefined'&&!!document.querySelector('#app')}catch{}ok?init():setTimeout(wait,60)})();
function init(){
 const enc=new TextEncoder();
 const b64=u=>{let b='';for(let i=0;i<u.length;i+=8192)b+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(b).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
 async function transform(bytes,Constructor,limit){
  const reader=new Blob([bytes]).stream().pipeThrough(new Constructor('deflate-raw')).getReader();let pieces=[],size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('Shared set exceeds the size limit')}pieces.push(value)}}finally{reader.releaseLock()}
  const out=new Uint8Array(size);let offset=0;for(const p of pieces){out.set(p,offset);offset+=p.length}return out
 }
 function currentSet(){return getSet(location.hash.split('/')[2])}
 const curSet=currentSet;
 MODES.push(['blast','Blast','Shoot the right asteroid','☄️']);const _sm=window.startMode;window.startMode=function(s,k){if(k==='spell')return _sm(s,'write');if(k!=='blast')return _sm(s,k);refreshCourseSet(s);clearInterval(timer);const p=pool(s);if(!p.length){toast('No cards available');return go('set/'+s.id)}S={k,done:0,total:p.length,miss:new Set(),right:0,wrong:0,pool:p,q:shuffle(p)};rBlast(s)};function rBlast(s){let i=0,sc=0,lives=3,rocks=[];const q=shuffle(S.pool);frame(s,`<div class='blast'><div class='bhud'><b id='bs'>Score 0</b><b id='bl'></b></div><h2 id='bt' class='center'></h2><div class='sky' id='sky'></div><p class='hint muted'>Click the asteroid that matches the term before it lands.</p></div>`,0);const sky=$('#sky');let lastTick=performance.now();const hud=()=>{$('#bs').textContent='Score '+sc;$('#bl').textContent='♥'.repeat(Math.max(lives,0))};const lose=()=>{lives--;hud()};const next=()=>{rocks.forEach(r=>r.el.remove());rocks=[];if(i>=q.length||lives<=0){clearInterval(timer);return finish(s,lives>0?'Cleared!':'Game over',sc+' / '+q.length+' correct',lives>0)}const c=q[i];$('#bt').textContent=c.t;hud();opts(c,S.pool).forEach((o,k,a)=>{const el=document.createElement('button');el.className='rock';el.textContent=o.d;el.style.left=(k+.5)/a.length*100+'%';const r={el,y:-60-Math.random()*120,ok:o===c};el.onclick=()=>{if(r.ok){sc++;grade(c,2);i++;next()}else{lose();grade(c,0);el.remove();rocks=rocks.filter(x=>x!==r);if(lives<=0)next()}};rocks.push(r);sky.append(el)})};next();timer=setInterval(()=>{const now=performance.now(),dt=Math.min(.1,(now-lastTick)/1000);lastTick=now;if(document.hidden)return;const v=30+i*1.5,H=sky.clientHeight||420;rocks.forEach(r=>{r.y+=v*dt;r.el.style.top=r.y+'px'});const hit=rocks.find(r=>r.ok&&r.y>H-60);if(hit){lose();grade(q[i],0);i++;next()}},33)}

 function sharePayload(s){
  const source=window.LumoraAnatavio?.setMeta(s.atlasSource);return {title:s.title,desc:s.desc,...(source?{atlasSource:source}:{}),cards:s.cards.map(c=>{const atlas=window.LumoraAnatavio?.cardMeta(c.atlas),image=db.imgs?.[c.id];return {t:c.t,d:c.d,...(atlas?{atlas}:{}),...(window.LumoraAnatavio?.chapterMeta(c)||{}),...(window.LumoraAnatavio?.studyMeta(c)||{}),...window.LumoraExam.cardMeta(c),...(validCardImage(image)?{image}:{})}})};
 }
 async function share(s){
  // A share is content, not a backup: never expose personal review dates,
  // favorites, account statistics, or local folder names in an export fallback.
  const payload=sharePayload(s);
  const fallback=()=>{downloadJson(payload,(s.title||'lumora-set')+'.json');toast('Shared cards exported as JSON')};
  if(payload.cards.some(c=>c.image||c.quiz)||!window.CompressionStream){fallback();return}
  try{
   const data=enc.encode(JSON.stringify(payload)),compressed=await transform(data,CompressionStream,300000);
   const link='https://uselumora.pages.dev/#/import/'+b64(compressed);
   if(navigator.share){try{await navigator.share({title:s.title,url:link});return}catch(e){if(e.name==='AbortError')return}}
   try{await navigator.clipboard.writeText(link);toast('Share link copied')}catch{if(link.length>32000)fallback();else prompt('Copy this link',link)}
  }catch{fallback()}
 }
 function shrink(f){return new Promise((resolve,reject)=>{const im=new Image(),url=URL.createObjectURL(f);im.onload=()=>{try{const k=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,im.width*k|0);c.height=Math.max(1,im.height*k|0);c.getContext('2d').drawImage(im,0,0,c.width,c.height);resolve(c.toDataURL('image/jpeg',.78))}catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};im.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Could not read the image'))};im.src=url})}
 function enhance(){
  const set=currentSet(),shareButton=$('#shr');if(set&&shareButton)shareButton.onclick=()=>share(set);
  const copy=$('#cp');if(set&&copy)copy.onclick=async()=>{if(set.cards.some(c=>c.section||c.quiz||validCardImage(db.imgs?.[c.id]))){const value=JSON.stringify(sharePayload(set));try{await navigator.clipboard.writeText(value);toast('Cards copied as JSON')}catch{downloadJson(sharePayload(set),(set.title||'lumora-set')+'.json');toast('Cards exported as JSON')}return}const quote=v=>/[\t\r\n"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;const text=set.cards.map(c=>quote(c.t)+'\t'+quote(c.d)).join('\n');try{await navigator.clipboard.writeText(text);toast('Cards copied')}catch{if(text.length>50000){downloadText(text,(set.title||'lumora-set')+'.tsv','text/tab-separated-values');toast('Cards exported as TSV')}else prompt('Copy your cards',text)}};
  const more=$('.set-more>div');if(set&&more&&!$('#set-folder',more)){const group=document.createElement('div');group.className='set-preferences';group.innerHTML='<label>Folder<input class="input" id="set-folder" placeholder="Optional folder"></label>';more.prepend(group);const folder=$('#set-folder',group);folder.value=set.folder||'';folder.onchange=()=>{set.folder=folder.value.trim().slice(0,80);save()}}
  $$('.row[data-id]').forEach(row=>{
   if($('.imgbtn',row))return;const id=row.dataset.id,draft=window.LumoraEditImages,b=document.createElement('button');b.type='button';b.className='btn imgbtn';b.setAttribute('aria-label','Add or remove card image');
   const image=()=>draft?.images?.get(id)||(!draft?db.imgs?.[id]:undefined);
   const paint=()=>{const u=image();b.style.backgroundImage=u?'url('+u+')':'';b.textContent=u?'':'Image';b.title=u?'Remove image':'Add image';b.setAttribute('aria-label',b.title)};paint();
   b.onclick=()=>{
    if(image()){if(draft)draft.images.delete(id);else{const old=db.imgs[id];delete db.imgs[id];if(!save())db.imgs[id]=old;}paint();return}
    const file=document.createElement('input');file.type='file';file.accept='image/*';
    file.onchange=async()=>{if(!file.files[0])return;try{
      if(file.files[0].size>15*1024*1024)throw Error('Choose an image smaller than 15 MB.');
      const value=await shrink(file.files[0]);if(value.length>=500000)throw Error('Image is too large after compression.');
      if(draft){if(window.LumoraEditImages!==draft)return;draft.images.set(id,value);}
      else{db.imgs??={};const old=db.imgs[id];db.imgs[id]=value;if(!save()){if(old)db.imgs[id]=old;else delete db.imgs[id];throw Error('Could not save this image');}}
      paint();
     }catch(e){toast(e.message||'Image unavailable')}};
    file.click();
   };row.insertBefore(b,$('.x',row));
  });
  const card=S?.deck?.[S.i],image=card&&db.imgs?.[card.id];if(image&&$('.card3d'))$$('.face').forEach(face=>{if(!$('.cimg',face)){const im=new Image();im.className='cimg';im.src=image;im.alt='Card image';face.prepend(im)}});const quizCard=S?.q?.[0],quizImage=quizCard&&db.imgs?.[quizCard.id];if(quizImage&&$('.q')&&!$('.q .cimg')){const im=new Image();im.className='cimg';im.src=quizImage;im.alt='Card image';$('.q h2')?.after(im)};if(set)$$('.item').forEach(item=>{const key=$('[data-st]',item)?.dataset.st,u=key&&db.imgs?.[key];if(u&&!$('.thumb',item)){const im=new Image();im.className='thumb';im.src=u;im.alt='Card image';item.firstElementChild?.prepend(im)}});
 }
 let busy=false;new MutationObserver(()=>{if(busy)return;busy=true;requestAnimationFrame(()=>{try{enhance()}finally{busy=false}})}).observe($('#app'),{childList:true,subtree:true});
 if(location.hash.startsWith('#/set/')){const set=currentSet();if(set)viewSet(set)}enhance();
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
}
