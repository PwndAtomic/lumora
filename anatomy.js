/* Native Lumora study session. Only the interactive mesh canvas is hosted by Anatavio.
   Same-origin postMessage carries public card keys and model availability, never account data. */
(()=>{
 const ORIGIN='https://pwndatomic.github.io',ATLAS=ORIGIN+'/anatavio/app/';
 const CHANNEL='lumora-study-v1',REPLY='anatavio-study-v1';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
 let cleanup=()=>{};
 function mount(app,db,save,bump){
  cleanup();
  let dead=false,ready=false,timedOut=false,catalog=null,liveCards=null,modelSet='',models=new Map(),session=null,active=false,revealed=false,token=0,request='',status='text',options=[];
  const params=new URLSearchParams(location.hash.split('?')[1]||'');
  let hc=params.get('fc-hc')||'all',hard=params.get('fc-level')==='hard',quiz=params.get('fc-mode')==='quiz';
  const structure=params.get('fc-structure'),term=params.get('fc-term'),clue=params.get('fc-clue');
  const custom=structure&&term?{id:'atlas:'+structure,hc:'atlas',term,clue:clue&&clue!==term?clue:'Benoem het anatomische onderdeel.'}:null;
  if(custom)hc='atlas';
  const getTheme=()=>document.documentElement.dataset.theme==='dark'?'dark':'light';
  let frameTheme=getTheme();const viewerUrl=()=>ATLAS+'?fc-view=lumora&study-build=20270101d&theme='+frameTheme;
  app.className='lumora-anatomy';
  app.innerHTML='<header class="anatomy-header lumora-study-nav"><a class="btn ghost" href="#/">‹ Lumora</a><strong>Cursus</strong><nav aria-label="Studievorm"><a class="btn ghost" aria-current="page" href="#/anatomy">Cursus</a><a class="btn ghost" href="#/atlas-flash">Atlas-kaarten</a><a class="btn ghost" href="#/atlas-quiz">3D-quiz</a></nav></header><section class="anatomy-menu" aria-label="Anatomie oefenen">Decks laden…</section><section class="anatomy-stage" aria-label="Flashcard"><div class="anatomy-card"><div class="anatomy-question"></div><div class="anatomy-media"><iframe class="anatomy-viewer" title="Interactief 3D-model van Anatavio" allow="fullscreen" src="'+viewerUrl()+'"></iframe><div class="anatomy-text"></div></div><div class="anatomy-answer"></div></div><div class="anatomy-actions"></div></section>';
  const root=app.querySelector('.anatomy-menu'),stage=app.querySelector('.anatomy-stage'),frame=app.querySelector('.anatomy-viewer'),media=app.querySelector('.anatomy-media'),text=app.querySelector('.anatomy-text'),question=app.querySelector('.anatomy-question'),answer=app.querySelector('.anatomy-answer'),actions=app.querySelector('.anatomy-actions');
  const post=data=>frame.contentWindow?.postMessage({channel:CHANNEL,...data},ORIGIN);
  const title=()=>hc==='all'?'Alle hoofdstukken':hc==='atlas'?(custom?.term||'Geselecteerde structuur'):'HC'+hc+' · '+(catalog?.chapters.find(c=>c.id===hc)?.title||'Anatomie');
  const key=()=>hc==='atlas'?'atlas:'+structure+':'+(quiz?'quiz':'flip')+':'+(hard?'hard':'easy'):hc+':'+(quiz?'quiz':'flip')+':'+(hard?'hard':'easy');
  const cards=()=>{
   if(!catalog)return custom?[custom]:[];
   if(custom&&hc==='atlas'){const linked=catalog.cards.filter(c=>models.get(c.id)?.structure===structure);return linked.length?linked:[custom];}
   const chosen=catalog.cards.filter(c=>hc==='all'||(hc==='14'?c.hc==='14'||catalog.recap.includes(c.term):c.hc===hc));
   return [...new Map(chosen.slice().reverse().map(c=>[c.term,c])).values()].reverse();
  };
  const lookup=id=>cards().find(c=>c.id===id);
  const mapped=c=>c&&(c.id.startsWith('atlas:')||models.has(c.id));
  const persist=()=>{db.anatomyRuns??={};db.anatomyRuns[key()]=session;save()};
  const restore=()=>{
   const all=cards(),ids=new Set(all.map(c=>c.id));
   let run=db.anatomyRuns?.[key()];
   // Older Anatavio runs were stored by term. Keep them on migration, in the same chapter and mode.
   if(!run&&!custom){
    try{
     const old=JSON.parse(localStorage.getItem('anatavio.study.v1.'+hc+(quiz?'.quiz':'.flip')+(hard?'':'.easy'))||'null');
     if(old&&Array.isArray(old.order)){
      const byTerm=new Map(all.map(c=>[c.term,c.id]));
      if(old.order.every(t=>byTerm.has(t)))run={order:old.order.map(t=>byTerm.get(t)),index:old.index,miss:(old.miss||[]).map(t=>byTerm.get(t)).filter(Boolean),picked:old.picked||''};
     }
    }catch{}
   }
   if(!run||!Array.isArray(run.order)||!run.order.length||!run.order.every(id=>ids.has(id))||!Number.isInteger(run.index)||run.index<0||run.index>run.order.length||!Array.isArray(run.miss)||!run.miss.every(id=>ids.has(id)))return null;
   return run;
  };
  const shareUrl=()=>location.origin+location.pathname+'#/anatomy?'+new URLSearchParams({...Object.fromEntries(params), 'fc-hc':hc,'fc-level':hard?'hard':'easy','fc-mode':quiz?'quiz':'flip'}).toString();
  function updateUrl(){history.replaceState(null,'',shareUrl())}
  const link=(id,c)=>{const p=new URLSearchParams({structure:id,q:c.term,study:'1',detail:'1',xray:'1','study-build':'20270101d'});const marker=models.get(c.id)?.marker;if(marker){p.set('landmark',marker);p.set('structure',id);}if(modelSet)p.set('model-set',modelSet);return ATLAS+'?'+p.toString()};
  const askShare=async()=>{let url=shareUrl();try{if(navigator.share)await navigator.share({title:title(),url});else{await navigator.clipboard.writeText(url);const b=app.querySelector('[data-share]');if(b)b.textContent='Link gekopieerd';}}catch(e){if(e.name!=='AbortError')window.prompt('Kopieer de link',url)}};
  function showMenu(){
   if(dead)return;active=false;app.classList.remove('is-studying');document.documentElement.classList.remove('lumora-study-active');stage.classList.remove('active');root.hidden=false;post({type:'clear'});session=restore();
   if(!catalog){root.innerHTML='<p role="status">Anatomiekaarten laden…</p>';return;}
   if(hc!=='all'&&hc!=='atlas'&&!catalog.chapters.some(c=>c.id===hc))hc='all';
   const list=cards(),m=list.filter(mapped).length,finished=session&&session.index===session.order.length;
   const count=hard?list.length:m?Math.min(list.length,m+Math.max(1,Math.floor(m/4))):list.length;
   root.innerHTML='<div class="anatomy-setup"><div class="anatomy-eyebrow">LUMORA × ANATAVIO</div><h1>'+esc(finished?(session.index-session.miss.length)+' / '+session.index+' juist':'Herken anatomie')+'</h1><p class="muted">Oefen echte anatomische 3D-modellen, of leer de begrippen met tekstkaarten.</p><label>Hoofdstuk<select class="input" id="anat-hc">'+(custom?'<option value="atlas">'+esc(custom.term)+'</option>':'')+'<option value="all">Alle hoofdstukken</option>'+catalog.chapters.map(c=>'<option value="'+esc(c.id)+'">HC'+esc(c.id)+' · '+esc(c.title)+'</option>').join('')+'</select></label><div class="anatomy-segments" role="group" aria-label="Studievorm"><button class="btn" data-mode="flip" aria-pressed="'+!quiz+'">Flashcards</button><button class="btn" data-mode="quiz" aria-pressed="'+quiz+'">Quiz</button></div><div class="anatomy-segments" role="group" aria-label="Moeilijkheid"><button class="btn" data-level="easy" aria-pressed="'+!hard+'">Makkelijk<small>Vooral 3D-herkenning</small></button><button class="btn" data-level="hard" aria-pressed="'+hard+'">Moeilijk<small>3D én alle tekstvragen</small></button></div><p class="muted" role="status">'+(ready?count+' kaarten · '+m+' gekoppeld aan 3D':timedOut?'Atlas niet bereikbaar. Je kunt starten met tekstkaarten.':'Atlas voorbereiden…')+'</p>'+
   (session&&!finished?'<button class="btn primary" data-resume>Hervat bij kaart '+(session.index+1)+' van '+session.order.length+'</button>':'')+
   (finished&&session.miss.length?'<button class="btn primary" data-retry>Herhaal fouten ('+session.miss.length+')</button>':'')+
   '<button class="btn '+(!session?'primary':'')+'" data-start '+(!list.length||!ready&&!timedOut?'disabled':'')+'>'+(session?'Nieuwe ronde':'Start')+'</button><button class="btn ghost" data-share>Delen ↗</button><small class="muted">Je voortgang blijft in Lumora bewaard op dit apparaat.</small></div>';
   const select=root.querySelector('#anat-hc');select.value=hc;
   select.onchange=()=>{hc=select.value;updateUrl();showMenu()};
   root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{quiz=b.dataset.mode==='quiz';updateUrl();showMenu()});
   root.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{hard=b.dataset.level==='hard';updateUrl();showMenu()});
   root.querySelector('[data-share]').onclick=askShare;
   root.querySelector('[data-start]').onclick=()=>{if(session&&!finished&&!confirm('Huidige ronde vervangen?'))return;start(list)};
   const resume=root.querySelector('[data-resume]');if(resume)resume.onclick=()=>{active=true;showCard(true)};
   const retry=root.querySelector('[data-retry]');if(retry)retry.onclick=()=>start(session.miss.map(lookup).filter(Boolean),true);
  }
  function start(list,retry=false){
   let order=mix(list);
   if(!hard&&!retry&&ready){const m=mix(list.filter(mapped)),t=mix(list.filter(c=>!mapped(c))).slice(0,Math.max(1,Math.floor(m.length/4)));if(m.length){order=[];m.forEach((c,i)=>{order.push(c);if(i%4===3&&t.length)order.push(t.pop())});order.push(...t)}}
   if(!order.length)return;
   session={order:order.map(c=>c.id),index:0,miss:[],picked:''};persist();active=true;showCard(true);
  }
  function showCard(newCard=false){
   if(dead||!active||!session)return;
   const c=lookup(session.order[session.index]);if(!c){showMenu();return;}
   root.hidden=true;app.classList.add('is-studying');document.documentElement.classList.add('lumora-study-active');stage.classList.add('active');window.scrollTo(0,0);
   if(newCard){
    request=String(++token);revealed=!!session.picked;
    const peers=cards().filter(p=>p.term!==c.term),targetModel=models.get(c.id);
    const candidates=[...new Map(peers.map(p=>[p.term,p])).values()];
    // Randomise equal-rank choices but keep the distractors in the same anatomical category.
    const rank=p=>{
     const m=models.get(p.id);
     if(!targetModel)return p.hc===c.hc?2:0;
     if(!m)return -10;
     let score=2;
     if(m.layer&&m.layer===targetModel.layer)score+=12;
     if(m.bodyPart&&m.bodyPart===targetModel.bodyPart)score+=5;
     if(m.region&&m.region===targetModel.region)score+=hard?8:4;
     if(!!m.marker===!!targetModel.marker)score+=3;
     if(p.hc===c.hc)score+=2;
     return score;
    };
    options=mix([c,...mix(candidates).sort((a,b)=>rank(b)-rank(a)).slice(0,3)]);
    status=ready&&mapped(c)?'loading':'text';
    if(status==='loading')post({type:'card',key:c.id,request});else post({type:'clear'});
   }
   paint();
  }
  function paint(){
   const c=lookup(session?.order[session.index]);if(!c||!active)return;
   const visual=status!=='text';
   question.innerHTML='<div class="anatomy-progress"><button class="btn ghost" data-menu>‹ Hoofdstukken</button><span>'+ (session.index+1)+' / '+session.order.length+'</span><button class="btn ghost" data-share>Delen ↗</button></div><progress value="'+session.index+'" max="'+session.order.length+'"></progress><p class="anatomy-eyebrow">'+esc(title())+' · '+(hard?'Moeilijk':'Makkelijk')+'</p>'+(visual?'<h2>'+esc(revealed?c.term:'Benoem de rood gemarkeerde structuur')+'</h2>':'');
   media.dataset.state=status;
   text.innerHTML=visual?(status==='loading'?'<p role="status">3D-model laden…</p><button class="btn" data-text-fallback>Gebruik tekstkaart</button>':''):'<div class="anatomy-text-content"><small>'+(revealed?'ANTWOORD':'TEKSTKAART · BENOEM DE STRUCTUUR')+'</small><h2>'+esc(revealed?c.term:c.clue)+'</h2>'+(revealed?'<p>'+esc(c.clue)+'</p>':'')+'</div>';
   const atlasId=models.get(c.id)?.structure||(c.id.startsWith('atlas:')?c.id.slice(6):null);
   answer.innerHTML=revealed?((quiz?'<p class="'+(session.picked===c.term?'okmsg':'badmsg')+'">'+(session.picked===c.term?'✓ Juist':'✕ Onjuist · jouw keuze: '+esc(session.picked))+'</p>':'')+(visual?'<p>'+esc(c.clue)+'</p>':'')+(atlasId?'<a class="btn" href="'+esc(link(atlasId,c))+'" target="_blank" rel="noopener">Bekijk in Anatavio ↗</a>':'')):'';
   actions.innerHTML=revealed?(quiz?'<button class="btn primary" data-next>Volgende →</button>':'<button class="btn" data-grade="again">← Opnieuw</button><button class="btn primary" data-grade="good">Goed →</button>'):(quiz?options.map(p=>'<button class="btn" data-pick="'+esc(p.term)+'" '+(status==='loading'?'disabled':'')+'>'+esc(p.term)+'</button>').join(''):'<button class="btn primary" data-flip '+(status==='loading'?'disabled':'')+'>Omdraaien</button>');
   const fallback=text.querySelector('[data-text-fallback]');if(fallback)fallback.onclick=()=>{post({type:'clear'});request=String(++token);status='text';paint()};
   question.querySelector('[data-menu]').onclick=showMenu;question.querySelector('[data-share]').onclick=askShare;
   actions.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>grade(b.dataset.pick===c.term,b.dataset.pick));
   actions.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>grade(b.dataset.grade==='good'));
   const next=actions.querySelector('[data-next]');if(next)next.onclick=advance;
   const flip=actions.querySelector('[data-flip]');if(flip)flip.onclick=()=>{revealed=true;paint()};
  }
  function advance(){session.index++;session.picked='';persist();revealed=false;showCard(true)}
  function grade(ok,picked=''){
   const c=lookup(session.order[session.index]);if(!c)return;
   if(!ok&&!session.miss.includes(c.id))session.miss.push(c.id);
   bump(1);
   if(quiz){session.picked=picked;revealed=true;persist();paint()}else advance();
  }
  const receive=e=>{
   if(dead||e.origin!==ORIGIN||e.source!==frame.contentWindow||e.data?.channel!==REPLY)return;
   if(e.data.type==='ready'){
    ready=true;modelSet=['bodyparts3d','z-anatomy'].includes(e.data.modelSet)?e.data.modelSet:'';models=new Map((e.data.models||[]).filter(m=>typeof m.key==='string'&&typeof m.structure==='string').map(m=>[m.key,m]));
    if(Array.isArray(e.data.cards)&&e.data.cards.length&&e.data.cards.length<10000){liveCards=e.data.cards;if(catalog&&!active)catalog={...catalog,cards:liveCards};}
    if(active){if(status==='text'&&!revealed){const c=lookup(session.order[session.index]);if(mapped(c)){status='loading';post({type:'card',key:c.id,request});paint()}}}else showMenu();
   }else if(e.data.type==='status'&&active&&e.data.request===request&&['ready','text','loading'].includes(e.data.status)){
    status=e.data.status;paint();
   }
  };
  const keyboard=e=>{if(!active||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA|BUTTON|A/.test(e.target.tagName)||status==='loading')return;if(!quiz&&!revealed&&(e.key===' '||e.key==='Enter')){e.preventDefault();revealed=true;paint()}else if(revealed&&quiz&&e.key==='Enter'){e.preventDefault();advance()}else if(!quiz&&revealed&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();grade(e.key==='ArrowRight')}};
  let touch=null;
  const touchstart=e=>{if(e.touches.length===1&&e.target.closest('.anatomy-text-content'))touch=[e.touches[0].clientX,e.touches[0].clientY];else touch=null};
  const touchend=e=>{if(!touch||quiz||status==='loading')return;const p=e.changedTouches[0],x=p.clientX-touch[0],y=p.clientY-touch[1];touch=null;if(Math.abs(x)>Math.max(55,Math.abs(y)*1.5)){if(revealed)grade(x>0);else{revealed=true;paint()}}};
  window.addEventListener('message',receive);document.addEventListener('keydown',keyboard);text.addEventListener('touchstart',touchstart,{passive:true});text.addEventListener('touchend',touchend);
  frame.addEventListener('load',()=>post({type:'hello'}));
  let timeout;
  const armTimeout=()=>{clearTimeout(timeout);timeout=setTimeout(()=>{if(!ready){timedOut=true;if(!active)showMenu();}},18000)};
  const themeObserver=new MutationObserver(()=>{
   const value=getTheme();if(value===frameTheme||active)return;
   frameTheme=value;ready=false;timedOut=false;models.clear();frame.src=viewerUrl();armTimeout();showMenu();
  });
  themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const poll=setInterval(()=>{if(!dead&&!ready)post({type:'hello'})},750);
  armTimeout();
  fetch('anatomy-decks.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(!dead){catalog=liveCards?{...data,cards:liveCards}:data;showMenu()}}).catch(()=>{if(!dead)root.innerHTML='<p>Kaarten konden niet geladen worden. <a href="#/">Terug naar Lumora</a></p>'});
  cleanup=()=>{dead=true;themeObserver.disconnect();app.classList.remove('is-studying');document.documentElement.classList.remove('lumora-study-active');clearInterval(poll);clearTimeout(timeout);window.removeEventListener('message',receive);document.removeEventListener('keydown',keyboard);post({type:'clear'});};
 }
 window.LumoraAnatomy={mount,unmount:()=>{cleanup();cleanup=()=>{}}};
})();
