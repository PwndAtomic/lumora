/* Lumora renders study questions; Anatavio supplies the actual 3D engine and native QuizSession. */
(()=>{
 const ORIGIN='https://pwndatomic.github.io',ATLAS=ORIGIN+'/anatavio/app/';
 const CHANNEL='lumora-atlas-v1',REPLY='anatavio-atlas-v1';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let dispose=()=>{},current='';
 function unmount(){dispose();dispose=()=>{};current='';document.documentElement.classList.remove('lumora-quiz-active')}
 function mount(app,db,save,bump){
  unmount();current=location.hash;const params=new URLSearchParams(current.split('?')[1]||'');
  const url=new URL(ATLAS);url.searchParams.set('fc-view','atlas-quiz');url.searchParams.set('v','20270101audit');url.searchParams.set('theme',document.documentElement.dataset.theme==='dark'?'dark':'light');
  if(['bodyparts3d','z-anatomy'].includes(params.get('model-set')))url.searchParams.set('model-set',params.get('model-set'));
  document.documentElement.classList.add('lumora-quiz-active');app.className='lumora-native-quiz';
  app.innerHTML='<header class="lq-nav"><a class="btn ghost" href="#/">‹ Lumora</a><strong>3D-atlasquiz</strong><a class="btn ghost" href="'+ATLAS+'" target="_blank" rel="noopener">Anatavio ↗</a></header><div class="lq-layout"><section class="lq-model" aria-label="Interactief anatomisch model"><div class="lq-viewport"><iframe title="Interactief 3D-model van Anatavio" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe><div class="lq-wait" role="status">3D-model laden…</div></div><button class="btn lq-tool-toggle" data-tools aria-expanded="false" aria-label="Toon 3D-bediening">Bediening</button><div class="lq-tools" aria-label="3D-bediening"><div class="lq-control-row"><button class="btn" data-nav="zoom-out" title="Uitzoomen" aria-label="Uitzoomen">−</button><button class="btn" data-nav="zoom-in" title="Inzoomen" aria-label="Inzoomen">+</button><button class="btn" data-xray aria-pressed="true">X-ray</button><button class="btn" data-frame>Centreer</button></div><div class="lq-control-row" aria-label="Verplaats het model"><small>Verplaats</small><button class="btn" data-nav="pan-left" title="Naar links" aria-label="Verplaats links">←</button><button class="btn" data-nav="pan-up" title="Omhoog" aria-label="Verplaats omhoog">↑</button><button class="btn" data-nav="pan-down" title="Omlaag" aria-label="Verplaats omlaag">↓</button><button class="btn" data-nav="pan-right" title="Naar rechts" aria-label="Verplaats rechts">→</button></div><div class="lq-control-row" aria-label="Draai het model"><small>Draai</small><button class="btn" data-nav="orbit-left" title="Draai links" aria-label="Draai links">↶</button><button class="btn" data-nav="orbit-up" title="Draai omhoog" aria-label="Draai omhoog">⤒</button><button class="btn" data-nav="orbit-down" title="Draai omlaag" aria-label="Draai omlaag">⤓</button><button class="btn" data-nav="orbit-right" title="Draai rechts" aria-label="Draai rechts">↷</button></div><span class="lq-key-hint">Sleep · scroll · pijlen · Shift+pijlen</span></div></section><section class="lq-question"><div class="lq-head"><small>ANATOMIE · 3D</small><span class="lq-counter"></span><progress max="1" value="0"></progress></div><div class="lq-content" aria-live="polite"><h2>Quiz voorbereiden…</h2></div><div class="lq-actions"></div></section></div>';
  const frame=app.querySelector('iframe'),wait=app.querySelector('.lq-wait'),content=app.querySelector('.lq-content'),actions=app.querySelector('.lq-actions'),counter=app.querySelector('.lq-counter'),progress=app.querySelector('progress'),xray=app.querySelector('[data-xray]');
  const toolPanel=app.querySelector('.lq-tools'),toolToggle=app.querySelector('[data-tools]'),model=app.querySelector('.lq-model'),touchControls=matchMedia('(pointer:coarse), (max-width:760px)');let fadeTimer=0;
  const hideTools=()=>{clearTimeout(fadeTimer);if(touchControls.matches){toolPanel.classList.add('is-visible');toolPanel.inert=false;toolToggle.setAttribute('aria-expanded','true');return}toolPanel.classList.remove('is-visible');toolPanel.inert=true;toolToggle.setAttribute('aria-expanded','false')};
  const waitFade=()=>{clearTimeout(fadeTimer);if(touchControls.matches)return;fadeTimer=setTimeout(()=>{if(toolPanel.matches(':focus-within')||toolPanel.matches(':hover'))waitFade();else hideTools()},4500)};
  const showTools=()=>{if(dead)return;toolPanel.inert=false;toolPanel.classList.add('is-visible');toolToggle.setAttribute('aria-expanded','true');waitFade()};
  let ready=false,config=null,settings=null,active=null,state=null,dead=false,mode='mixed',layer='skeleton',region='all',count=10,difficulty='expert',language='latin',isXray=true,guestNoticeDismissed=false,poll=0,timeout=0,pendingTimer=0,pending=false,pendingDisabled=[],retainedAnswer='';
  const send=(type,more={})=>frame.contentWindow?.postMessage({channel:CHANNEL,type,...more},ORIGIN);
  const setToolsReady=enabled=>toolPanel.querySelectorAll('button').forEach(b=>b.disabled=!enabled);
  setToolsReady(false);
  const releasePending=()=>{clearTimeout(pendingTimer);pendingTimer=0;pending=false;for(const b of pendingDisabled)if(b.isConnected)b.disabled=false;pendingDisabled=[]};
  const runAction=(type,more={})=>{if(!ready||pending)return;pending=true;retainedAnswer=content.querySelector('#lq-answer')?.value||'';pendingDisabled=[...content.querySelectorAll('button,input'),...actions.querySelectorAll('button')].filter(b=>!b.disabled);pendingDisabled.forEach(b=>b.disabled=true);send(type,more);pendingTimer=setTimeout(()=>{if(dead)return;releasePending();send('get-state');const note=document.createElement('p');note.className='lq-error';note.setAttribute('role','status');note.textContent='Even geen reactie van de atlas. Probeer opnieuw als het antwoord niet verschijnt.';content.append(note)},7000)};
  const init=()=>send('init',{progress:db.atlasQuiz??null});
  const nav=a=>{showTools();send('navigate',{action:a})};
  toolPanel.querySelectorAll('[data-nav]').forEach(button=>button.onclick=()=>nav(button.dataset.nav));
  toolToggle.onclick=()=>toolPanel.classList.contains('is-visible')?hideTools():showTools();
  model.addEventListener('pointerenter',showTools);toolPanel.addEventListener('pointermove',showTools);toolPanel.addEventListener('focusin',showTools);toolPanel.addEventListener('focusout',waitFade);
  const keys=e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target?.closest?.('input,textarea,select,button,[contenteditable=true]'))return;const dirs={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};const a=e.key==='+'||e.key==='='?'zoom-in':e.key==='-'||e.key==='_'?'zoom-out':dirs[e.key]?(e.shiftKey?'orbit-':'pan-')+dirs[e.key]:null;if(a&&ready){e.preventDefault();nav(a)}};window.addEventListener('keydown',keys,true);touchControls.addEventListener?.('change',showTools);requestAnimationFrame(showTools);
  const label=l=>l.dutch||l.english||l.latin||l.id;
  const available=()=>Array.isArray(config?.layers)?config.layers.filter(l=>l&&typeof l.id==='string'&&l.available!==false&&l.count!==0):[];
  function loadSettings(s){
   if(!s)return;settings=s;mode=s.types?.attributes&&!s.types?.type&&!s.types?.click?'attributes':s.types?.click&&!s.types?.type?'click':s.types?.type&&!s.types?.click?'type':'mixed';
   layer=s.layers?.length===1?s.layers[0]:'all';region=s.region||'all';count=s.count||10;difficulty=s.difficulty||'expert';language=s.lang||'latin';
  }
  function showSetup(message=''){
   if(!ready||!settings){content.innerHTML='<h2>Quiz voorbereiden…</h2><p class="muted">De atlas en beschikbare structuren worden geladen.</p>';actions.innerHTML='';return}
   counter.textContent='';progress.max=1;progress.value=0;
   const layers=available(),ids=new Set(layers.map(l=>l.id));if(layer!=='all'&&!ids.has(layer))layer=layers[0]?.id||'skeleton';if(mode==='attributes'){if(!ids.has('muscles'))mode='mixed';else if(layer!=='muscles'){layer='muscles';region='all'}}
   const supportsLayer=r=>layer==='all'||!Array.isArray(r.layerIds)||r.layerIds.includes(layer);
   const regions=(Array.isArray(config.regions)?config.regions:[]).filter(r=>r&&typeof r.id==='string'&&supportsLayer(r));
   const groups=(Array.isArray(config.regionGroups)?config.regionGroups:[]).filter(g=>g&&typeof g.id==='string'&&supportsLayer(g)).map(g=>({...g,children:(Array.isArray(g.children)?g.children:[]).filter(c=>c&&typeof c.id==='string'&&supportsLayer(c))}));
   const group=groups.find(g=>g.id===region||g.children.some(c=>c.id===region));
   if(region!=='all'&&!regions.some(r=>r.id===region)&&!group)region='all';
   const regionFields=groups.length?
    '<label>Lichaamsdeel<select class="input" id="lq-group"><option value="all">Alle lichaamsdelen</option>'+groups.map(g=>'<option value="'+esc(g.id)+'">'+esc(label(g))+'</option>').join('')+'</select></label>'+
    (group?'<label>Onderdeel<select class="input" id="lq-region"><option value="'+esc(group.id)+'">Alles in '+esc(label(group))+'</option>'+group.children.map(c=>'<option value="'+esc(c.id)+'">'+esc(label(c))+'</option>').join('')+'</select></label>':region!=='all'?'<label>Regio<select class="input" id="lq-region"><option value="all">Alle regio’s</option>'+regions.filter(r=>!r.parentId).map(r=>'<option value="'+esc(r.id)+'">'+esc(label(r))+'</option>').join('')+'</select></label>':''):
    '<label>Regio<select class="input" id="lq-region"><option value="all">Alle regio’s</option>'+regions.map(r=>'<option value="'+esc(r.id)+'">'+esc(label(r))+'</option>').join('')+'</select></label>';
   const accountNotice=!guestNoticeDismissed&&window.LumoraAccount?.isGuest?'<aside class="study-account-note"><div><strong>Bewaar je voortgang</strong><p>Maak gratis een account aan of log in om je voortgang op andere apparaten te bewaren. Als gast blijft deze op dit apparaat.</p></div><div class="study-account-actions"><button type="button" class="btn primary" data-quiz-account>Account maken / inloggen</button><button type="button" class="btn ghost" data-quiz-guest>Doorgaan als gast</button></div></aside>':'';
   const modes=[['click','Aanwijzen','Klik de juiste structuur aan'],['type','Benoemen','Typ de anatomische naam'],['mixed','Gemengd','Aanwijzen en benoemen'],...(config.hasMuscleData&&ids.has('muscles')?[['attributes','Spierfuncties','Meerkeuzevragen']]:[])];
   content.innerHTML='<div class="lq-setup"><h1>Test je anatomie</h1><p class="muted">Oefen op het echte Atlas-model.</p>'+accountNotice+'<div class="lq-mode-grid" role="group" aria-label="Vraagtype">'+modes.map(([id,n,d])=>'<button class="btn lq-mode" data-mode="'+id+'" aria-pressed="'+(mode===id)+'"><b>'+n+'</b><small>'+d+'</small></button>').join('')+'</div><label>Laag<select class="input" id="lq-layer"><option value="all">Alle lagen</option>'+layers.map(l=>'<option value="'+esc(l.id)+'">'+esc(label(l))+'</option>').join('')+'</select></label>'+regionFields+'<div class="lq-fields"><label>Aantal<select class="input" id="lq-count"><option value="10">10</option><option value="20">20</option><option value="50">50</option><option value="all">Alles</option></select></label><label>Niveau<select class="input" id="lq-diff"><option value="beginner">Basis</option><option value="intermediate">Gemiddeld</option><option value="expert">Alle structuren</option></select></label><label>Naam<select class="input" id="lq-lang"><option value="latin">Latijn</option><option value="dutch">Nederlands</option><option value="both">Beide</option></select></label></div>'+(message?'<p class="lq-error" role="alert">'+esc(message)+'</p>':'')+'</div>';
   const sel=(id,val,change)=>{const e=content.querySelector(id);if(e){e.value=String(val);e.onchange=()=>change(e.value)}};
   sel('#lq-layer',layer,v=>{layer=v;region='all';showSetup()});sel('#lq-group',group?.id||'all',v=>{region=v;showSetup()});sel('#lq-region',region,v=>{region=v});sel('#lq-count',count,v=>{count=v==='all'?'all':Number(v)});sel('#lq-diff',difficulty,v=>{difficulty=v});sel('#lq-lang',language,v=>{language=v});
   content.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;if(mode==='attributes'&&layer!=='muscles'){layer='muscles';region='all'}showSetup()});
   const layerSelect=content.querySelector('#lq-layer');if(layerSelect)layerSelect.disabled=mode==='attributes';
   actions.innerHTML=(active?'<button class="btn" data-resume>Hervat '+(active.index+1)+' / '+active.total+'</button>':'')+'<button class="btn primary" data-start '+(!layers.length?'disabled':'')+'>Start quiz</button>';
   const accountButton=content.querySelector('[data-quiz-account]');if(accountButton)accountButton.onclick=()=>window.LumoraAccount?.open();
   const guestButton=content.querySelector('[data-quiz-guest]');if(guestButton)guestButton.onclick=()=>{guestNoticeDismissed=true;showSetup();actions.querySelector('[data-start]')?.focus()};
   const resume=actions.querySelector('[data-resume]');if(resume)resume.onclick=()=>{send('resume');loading('Even laden…')};
   actions.querySelector('[data-start]').onclick=async e=>{
    const trigger=e.currentTarget;if(active&&!await window.LumoraConfirm.confirm('Huidige quiz vervangen?',{title:'Nieuwe quiz starten',accept:'Vervangen',cancel:'Annuleren'}))return;if(dead||!trigger.isConnected)return;
    const selected=mode==='attributes'&&layers.some(l=>l.id==='muscles')?['muscles']:layer==='all'?layers.map(l=>l.id):[layer];
    const types={type:mode==='type'||mode==='mixed',click:mode==='click'||mode==='mixed',attributes:mode==='attributes'};
    send('start',{settings:{...settings,layers:selected,region,count,difficulty,lang:language,types,timed:false}});loading('Quiz voorbereiden…')
   };
  }
  function loading(message){content.innerHTML='<div class="lq-placeholder"><h2>'+esc(message)+'</h2><p class="muted">Het model wordt voorbereid.</p></div>';actions.innerHTML='';}
  function showRun(st){
   const q=st.question;if(!q){loading('Vraag wordt geladen…');return;}
   counter.textContent=(Number(st.index)+1)+' / '+st.total+(st.points?' · '+st.points+' punten':'');if(st.timed){const timer=document.createElement('span');timer.className='lq-timer';timer.textContent=' · '+Math.ceil(st.seconds||0)+' s';counter.append(timer)}
   progress.max=Math.max(1,st.total||1);progress.value=Math.min(st.total||1,st.index||0);
   let body='<p class="lq-eyebrow">'+(q.kind==='click'?'AANWIJZEN':q.kind==='type'?'BENOEMEN':'MEERKEUZE')+'</p><h2>'+esc(q.prompt|| (q.kind==='click'?'Duid de structuur aan':'Benoem de structuur'))+'</h2>';
   if(q.name)body+='<div class="lq-term">'+esc(q.name)+'</div>';
   if(q.kind==='click'&&!st.resolved)body+='<p class="muted">Klik of tik op het juiste onderdeel in het model.</p>';
   if(q.kind==='type'&&!st.resolved)body+='<form class="lq-answer-form"><input class="input" id="lq-answer" aria-label="Jouw antwoord" placeholder="Typ de naam…" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn primary" type="submit">Controleer</button></form>';
   if(q.kind==='choice'&&Array.isArray(q.options))body+='<div class="lq-options">'+q.options.map((o,i)=>'<button class="btn'+(st.resolved&&st.feedback?.correctAnswer===o?' lq-right':'')+'" data-choice="'+i+'" '+(st.resolved?'disabled':'')+'>'+esc(o)+'</button>').join('')+'</div>';
   if(st.hint&&!st.resolved)body+='<p class="lq-hint">Hint: '+esc(st.hint)+'</p>';
   if(st.feedback){const f=st.feedback,ok=f.status==='correct',retry=f.status==='retry';body+='<div class="lq-feedback '+(ok?'good':retry?'retry':'bad')+'" role="status"><strong>'+(ok?'✓ Juist'+(f.points?' · +'+f.points+' punten':''):retry?'Probeer opnieuw':'✕ Onjuist')+'</strong>'+(retry?'<p>'+esc(f.attemptsLeft)+' pogingen over</p>':'')+(st.resolved&&f.correctAnswer?'<p>Antwoord: <b>'+esc(f.correctAnswer)+'</b></p>':'')+(st.resolved&&f.preferredDutch&&f.preferredDutch!==f.correctAnswer?'<p>'+esc(f.preferredDutch)+'</p>':'')+(st.resolved&&typeof f.atlasUrl==='string'&&f.atlasUrl.startsWith(ATLAS)?'<a class="btn ghost" href="'+esc(f.atlasUrl)+'" target="_blank" rel="noopener">Bekijk in Anatavio ↗</a>':'')+'</div>'}
   content.innerHTML='<div class="lq-question-body">'+body+'</div>';
   if(q.kind==='type'&&!st.resolved){const f=content.querySelector('form');f.onsubmit=e=>{e.preventDefault();const text=f.querySelector('input').value.trim();if(text)runAction('type',{text})};const input=f.querySelector('input');if(retainedAnswer){input.value=retainedAnswer;retainedAnswer=''}if(matchMedia('(hover:hover) and (pointer:fine)').matches)setTimeout(()=>{if(!dead&&f.isConnected)input.focus({preventScroll:true})},50)}
   content.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>runAction('choice',{index:Number(b.dataset.choice)}));
   actions.innerHTML=st.resolved?'<button class="btn primary" data-next>Volgende →</button><button class="btn ghost" data-quit>Stop</button>':'<button class="btn" data-skip>Weet ik niet</button>'+(q.kind==='type'&&st.hints<st.maxHints?'<button class="btn ghost" data-hint>Hint</button>':'')+'<button class="btn ghost" data-quit>Stop</button>';
   actions.querySelector('[data-next]')?.addEventListener('click',()=>runAction('next'));actions.querySelector('[data-skip]')?.addEventListener('click',()=>runAction('skip'));actions.querySelector('[data-hint]')?.addEventListener('click',()=>runAction('hint'));actions.querySelector('[data-quit]')?.addEventListener('click',()=>runAction('quit'));
  }
  function showReview(result){
   counter.textContent='Klaar';progress.max=1;progress.value=1;
   const r=result||{},total=Number(r.asked)||0,correct=Number(r.correct)||0;
   content.innerHTML='<div class="lq-result"><small>QUIZ AFGEROND</small><h1>'+correct+' / '+total+'</h1><p class="muted">Juist beantwoord</p><div class="lq-result-grid"><div><b>'+esc(r.points||0)+'</b><span>Punten</span></div><div><b>'+esc(r.bestStreak||0)+'</b><span>Beste reeks</span></div></div></div>';
   actions.innerHTML='<button class="btn primary" data-new>Nieuwe quiz</button><a class="btn ghost" href="#/">Terug naar sets</a>';actions.querySelector('[data-new]').onclick=()=>{isXray=true;xray.setAttribute('aria-pressed','true');send('tool',{name:'xray',enabled:true});send('restart')};
  }
  function stateMessage(s){
   const previous=state,sameQuestion=s.phase==='run'&&!s.resolved&&previous?.index===s.index&&previous?.question?.kind===s.question?.kind;if(sameQuestion&&!retainedAnswer)retainedAnswer=content.querySelector('#lq-answer')?.value||'';releasePending();if(!sameQuestion)retainedAnswer='';state=s;if(typeof s.xray==='boolean'){isXray=s.xray;xray.setAttribute('aria-pressed',String(isXray));}if(s.phase==='run')showRun(s);
   else if(s.phase==='review')showReview(s.result);
   else if(s.phase==='loading')loading(s.message||'Even laden…');
   else if(s.phase==='setup')showSetup(s.error||s.message||'');
  }
  const receive=e=>{
   if(dead||e.origin!==ORIGIN||e.source!==frame.contentWindow||e.data?.channel!==REPLY)return;
   const d=e.data;
   if(d.type==='ready'){if(d.protocol!==2||!Array.isArray(d.layers)||!d.defaultSettings||typeof d.defaultSettings!=='object')return;if(ready)return;ready=true;clearInterval(poll);clearTimeout(timeout);wait.hidden=true;setToolsReady(true);showTools();config=d;if(!settings)loadSettings(d.defaultSettings);init();send('tool',{name:'xray',enabled:isXray});showSetup();return}
   if(!ready)return;
   if(d.type==='activity'){showTools();return;}
   if(d.type==='config'){loadSettings(d.settings||config.defaultSettings);active=d.active||null;if(!state||state.phase==='setup')showSetup();return}
   if(d.type==='state'){stateMessage(d);return}
   if(d.type==='tools'&&typeof d.xray==='boolean'){isXray=d.xray;xray.setAttribute('aria-pressed',String(isXray));return}
   if(d.type==='timer'){const el=app.querySelector('.lq-timer');if(el)el.textContent=Math.ceil(d.remainingMs/1000)+' s';return}
   if(d.type==='exit'){location.hash='#/';return}
   if(d.type==='progress'&&d.progress?.version===1&&Array.isArray(d.progress.sessions)&&d.progress.srs&&typeof d.progress.srs==='object'){
    const old=db.atlasQuiz,delta=Math.max(0,(d.progress.active?.records?.length||0)-(old?.active?.records?.length||0));db.atlasQuiz=d.progress;
    if(delta&&typeof bump==='function')bump(delta);else save();
   }
  };
  window.addEventListener('message',receive);frame.addEventListener('load',init);
  function connect(retry=false){clearInterval(poll);clearTimeout(timeout);releasePending();ready=false;state=null;retainedAnswer='';setToolsReady(false);wait.hidden=false;wait.textContent='3D-model laden…';loading('Atlas verbinden…');
    const next=new URL(url.href);if(retry)next.searchParams.set('retry',Date.now().toString(36));frame.src=next.href;
    poll=setInterval(()=>{if(!ready)send('get-state')},1000);
    timeout=setTimeout(()=>{if(ready)return;clearInterval(poll);wait.replaceChildren();const text=document.createElement('p');text.textContent='De atlas reageert niet. Controleer je verbinding.';const retryButton=document.createElement('button');retryButton.className='btn primary';retryButton.type='button';retryButton.textContent='Probeer opnieuw';retryButton.onclick=()=>connect(true);wait.append(text,retryButton);},25000);
  }
  connect();
  xray.onclick=()=>{showTools();isXray=!isXray;xray.setAttribute('aria-pressed',String(isXray));send('tool',{name:'xray',enabled:isXray})};
  app.querySelector('[data-frame]').onclick=()=>{showTools();send('tool',{name:'frame'})};
  dispose=()=>{dead=true;clearInterval(poll);clearTimeout(timeout);clearTimeout(fadeTimer);releasePending();touchControls.removeEventListener?.('change',showTools);window.removeEventListener('keydown',keys,true);window.removeEventListener('message',receive);frame.removeEventListener('load',init);frame.remove();};
 }
 window.LumoraNativeQuiz={mount,unmount,get current(){return current}};
})();
