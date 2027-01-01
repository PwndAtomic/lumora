/* Atlas modes are the original Anatavio quiz/flashcard components in an embedded
   interactive Atlas engine. Only account progress crosses the same-origin bridge. */
(()=>{const ORIGIN='https://pwndatomic.github.io',ATLAS=ORIGIN+'/anatavio/app/';let cleanup=()=>{},current='';
function unmount(){cleanup();cleanup=()=>{};current='';document.body.classList.remove('lumora-atlas-active')}
function mount(app,db,save,bump){
 unmount();current=location.hash;const flash=current.startsWith('#/atlas-flash');const mode=flash?'atlas-flash':'atlas-quiz';const params=new URLSearchParams(current.split('?')[1]||'');const url=new URL(ATLAS);url.searchParams.set('fc-view',mode);url.searchParams.set('v','20270101d');url.searchParams.set('theme',document.documentElement.dataset.theme==='dark'?'dark':'light');
 for(const k of ['fc-structure','fc-term','model-set'])if(params.has(k))url.searchParams.set(k,params.get(k));
 document.body.classList.add('lumora-atlas-active');app.className='lumora-atlas-app';
 app.innerHTML='<header class="lumora-atlas-nav lumora-study-nav"><a class="btn ghost" href="#/">‹ Lumora</a><strong>'+(flash?'Atlas-flashcards':'3D-atlasquiz')+'</strong><nav aria-label="Studievorm"><a class="btn ghost" href="#/anatomy">Cursus</a><a class="btn ghost" aria-current="'+(flash?'page':'false')+'" href="#/atlas-flash">Atlas-kaarten</a><a class="btn ghost" aria-current="'+(!flash?'page':'false')+'" href="#/atlas-quiz">3D-quiz</a></nav></header><section class="lumora-atlas-frame"><div class="lumora-atlas-loading" role="status">Anatavio laden…</div><iframe title="'+(flash?'Anatavio atlas-flashcards':'Interactieve Anatavio 3D-quiz')+'" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></section>';
 const frame=app.querySelector('iframe'),loading=app.querySelector('.lumora-atlas-loading');let ready=false;
 const init=()=>frame.contentWindow?.postMessage({channel:'lumora-atlas-v1',type:'init',progress:db.atlasQuiz??null},ORIGIN);
 const receive=e=>{
  if(e.origin!==ORIGIN||e.source!==frame.contentWindow||e.data?.channel!=='anatavio-atlas-v1')return;
  if(e.data.type==='ready'){ready=true;loading.hidden=true;init();return}
  if(e.data.type==='exit'){location.hash='#/';return}
  const p=e.data.progress;
  if(e.data.type==='progress'&&p&&p.version===1&&Array.isArray(p.sessions)&&p.srs&&typeof p.srs==='object'&&!Array.isArray(p.srs)){
    const old=db.atlasQuiz;let count=0;
    if(flash){const oldSrs=old?.srs||{};count=Object.keys(p.srs).filter(k=>p.srs[k]?.due!==oldSrs[k]?.due).length;}
    else count=Math.max(0,(p.active?.records?.length||0)-(old?.active?.records?.length||0));
    db.atlasQuiz=p;
    if(count&&typeof bump==='function')bump(count);else save();
  }
 };
 window.addEventListener('message',receive);frame.addEventListener('load',init);frame.src=url.href;
 const timeout=setTimeout(()=>{if(!ready){loading.textContent='De atlas wordt nog geladen. Controleer je verbinding of vernieuw deze pagina.'}},25000);
 cleanup=()=>{clearTimeout(timeout);window.removeEventListener('message',receive);frame.removeEventListener('load',init);frame.remove();};
}
window.LumoraAtlasModes={mount,unmount,get current(){return current}};
})();
