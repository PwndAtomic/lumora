/* Public Lumora landing, independent of user storage and authentication. */
(()=>{'use strict';
 const icons={cards:'<rect x="5" y="4" width="13" height="16" rx="3"/><path d="M9 8h5M9 12h5M9 16h3M3 8v9a4 4 0 0 0 4 4"/>',quiz:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',write:'<path d="m4 20 4-1L20 7l-4-4L4 15zM14 5l4 4M4 20l5-1"/>',match:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M14 6h4v4M10 18H6v-4"/>',layer:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',import:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',sync:'<path d="M4 10a8 8 0 0 1 14-4l2 3M20 3v6h-6M20 14A8 8 0 0 1 6 18l-2-3M4 21v-6h6"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3z"/>',book:'<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4V5ZM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6V5Z"/>',cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10"/>',folder:'<path d="M3 7V5h7l2 2h9v12H3z"/>',check:'<path d="m5 12 4 4 10-10"/>',flip:'<path d="M4 12a8 8 0 0 1 15-3M19 4v5h-5M20 12a8 8 0 0 1-15 3M5 20v-5h5"/>'};
 const icon=(name,cls='')=>`<svg class="${cls}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.cards}</svg>`;
 const modes=[['cards','Flashcards','Recall terms and definitions, then flip the card to check your answer.'],['quiz','Learn & quizzes','Practise recognition with multiple-choice questions and instant feedback.'],['write','Write','Type your answer from memory and check what you know.'],['match','Match & test','Match terms to descriptions or review your knowledge with a practice test.']];
 const features=[['import','Bring your notes','Create your own sets or import text, spreadsheets and supported files.'],['folder','Organise by topic','Keep sets together and find the chapters or topics you need to revise.'],['sync','Keep your progress','Continue as a guest or create a free account to sync your study progress.']];
 const guideLinks=[['Flashcards','/flashcards/'],['Importing flashcards','/import-flashcards/'],['Spaced repetition','/spaced-repetition/'],['All study guides','/study-guides/']];
 const samples=[{q:'What is active recall?',a:'Retrieving information from memory before checking the answer.',label:'Study skills'},{q:'What is the basic unit of life?',a:'The cell.',label:'Biology'},{q:'What does pH measure?',a:'The acidity of a solution, based on hydronium ion activity.',label:'Chemistry'}];

 let disposeAtlasPreview=()=>{};
 function setupAtlasPreview(host){
  disposeAtlasPreview();
  if(!host)return;
  const ORIGIN='https://pwndatomic.github.io',ATLAS=ORIGIN+'/anatavio/app/';
  // Real structure IDs from Anatavio's checked-in Z-Anatomy skeleton index.
  const scenes=[['skeleton.frontal-bone','Os frontale'],['skeleton.scapula.dexter','Scapula'],['skeleton.manubrium-of-sternum','Manubrium sterni'],['skeleton.femur.dexter','Os femoris']];
  const status=host.querySelector('.ll-atlas-preview-status'),fallback=host.querySelector('.ll-atlas-preview-fallback'),bar=host.querySelector('.ll-atlas-preview-controls'),name=host.querySelector('[data-ll-atlas-name]'),motionButton=host.querySelector('[data-ll-atlas-motion]'),nextButton=host.querySelector('[data-ll-atlas-next]');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),tr=s=>window.LumoraI18n?.t?.(s)||s;
  let frame=null,active=false,bridgeReady=false,modelReady=false,playing=!reduce.matches,disposed=false,index=0,request='initial',serial=0,cycle=0,watchdog=0;
  const getTheme=()=>document.documentElement.dataset.theme==='dark'?'dark':'light';
  const send=(type,more={})=>frame?.contentWindow?.postMessage({channel:'lumora-card-v1',type,...more},ORIGIN);
  const isVisible=()=>active&&!document.hidden&&!disposed;
  const updateMotionButton=()=>{
   motionButton.textContent=playing?'Ⅱ':'▶';const msg=playing?'Pause animation':'Play animation';
   motionButton.setAttribute('aria-label',tr(msg));motionButton.title=tr(msg);motionButton.setAttribute('aria-pressed',String(!playing));motionButton.hidden=reduce.matches;
  };
  function cycleLater(){clearTimeout(cycle);if(isVisible()&&playing&&bridgeReady&&modelReady)cycle=setTimeout(next,15000)}
  function sendState(){send('theme',{theme:getTheme()});send('visibility',{visible:isVisible()});send('motion',{enabled:playing&&isVisible()});cycleLater()}
  function setLoading(on){
   modelReady=!on;status.hidden=!on;fallback.hidden=true;
   if(frame)frame.classList.toggle('ll-atlas-frame-ready',!on);
   if(on){clearTimeout(watchdog);watchdog=setTimeout(()=>failed(),40000)}
   else clearTimeout(watchdog);
  }
  function failed(){clearTimeout(watchdog);status.hidden=true;fallback.hidden=false;modelReady=false;bar.hidden=!bridgeReady;frame?.classList.remove('ll-atlas-frame-ready');clearTimeout(cycle)}
  function next(){
   if(!bridgeReady)return;
   index=(index+1)%scenes.length;request='preview-'+(++serial);name.textContent=scenes[index][1];
   setLoading(true);send('show',{structureId:scenes[index][0],request});clearTimeout(cycle)
  }
  function receive(e){
   if(disposed||!frame||e.origin!==ORIGIN||e.source!==frame.contentWindow||e.data?.channel!=='anatavio-card-v1')return;
   const d=e.data;
   if(d.type==='ready'){bridgeReady=true;bar.hidden=false;updateMotionButton();sendState();return}
   if(d.type==='status'&&d.request===request){
    if(d.status==='ready'){setLoading(false);bar.hidden=false;sendState()}
    else if(d.status==='text')failed();
   }
  }
  function load(){
   if(frame||disposed)return;
   frame=document.createElement('iframe');frame.className='ll-atlas-frame';frame.title='Anatavio 3D anatomy';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
   frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='fullscreen';
   const url=new URL(ATLAS);url.searchParams.set('fc-view','card');url.searchParams.set('fc-preview','1');url.searchParams.set('model-set','z-anatomy');url.searchParams.set('structure',scenes[index][0]);url.searchParams.set('theme',getTheme());url.searchParams.set('v','20270101homepage3d');
   frame.addEventListener('load',()=>{send('hello');sendState()});frame.src=url.href;
   host.prepend(frame);setLoading(true)
  }
  function visibility(on){active=on;if(on)load();sendState()}
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries)if(entry.target===host)visibility(entry.isIntersecting&&entry.intersectionRatio>=.08)},{threshold:[0,.08,.2]}):null;
  if(observer)observer.observe(host);else visibility(true);
  const themeObserver=new MutationObserver(()=>send('theme',{theme:getTheme()}));themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const detached=new MutationObserver(()=>{if(!host.isConnected)dispose()});detached.observe(host.closest('main')||document.body,{childList:true,subtree:true});
  const onReduced=()=>{playing=!reduce.matches;updateMotionButton();sendState()};
  const onLanguage=()=>updateMotionButton();
  motionButton.onclick=()=>{if(reduce.matches)return;playing=!playing;updateMotionButton();sendState()};
  nextButton.onclick=next;
  window.addEventListener('message',receive);document.addEventListener('visibilitychange',sendState);window.addEventListener('lumora-language-change',onLanguage);reduce.addEventListener?.('change',onReduced);
  updateMotionButton();
  function dispose(){if(disposed)return;disposed=true;clearTimeout(cycle);clearTimeout(watchdog);observer?.disconnect();themeObserver.disconnect();detached.disconnect();window.removeEventListener('message',receive);document.removeEventListener('visibilitychange',sendState);window.removeEventListener('lumora-language-change',onLanguage);reduce.removeEventListener?.('change',onReduced);frame?.remove();frame=null}
  disposeAtlasPreview=dispose;
 }

 function mount(app){disposeAtlasPreview();if(!app)return;app.className='lumora-landing';app.innerHTML=`
 <section class="ll-hero" aria-labelledby="ll-title">
 <div class="ll-hero-content"><span class="ll-eyebrow"><span class="ll-indicator" aria-hidden="true"></span> Free study tools</span>
 <h1 id="ll-title">Make studying<br><em class="ll-script">time well spent.</em></h1><p class="ll-lead">Turn your notes into flashcards, practise what you know and build confidence for your next exam. Everything you need to study, in one place.</p>
 <div class="ll-actions"><a class="ll-btn ll-primary" href="#/sets">Start studying ${icon('arrow')}</a><a class="ll-btn ll-secondary" href="#/import">Import a set</a></div>
 <p class="ll-note">${icon('check')} No account required to get started. <a href="#/signin">Sign in</a> to sync.</p></div>
 <div class="ll-preview" aria-label="Interactive demo of a Lumora flashcard"><div class="ll-preview-top"><span class="ll-preview-brand"><img src="favicon.svg" alt="">Flashcards</span><span class="ll-counter"><span data-ll-index>1</span> / 3</span></div>
 <div class="ll-meter" aria-hidden="true"><span data-ll-progress></span></div>
 <button class="ll-demo-card" type="button" aria-pressed="false" data-ll-flip aria-label="Show flashcard answer"><span class="ll-demo-label" data-ll-label>Study skills · Question</span><strong data-ll-text>What is active recall?</strong><span class="ll-flip-hint">${icon('flip')} <span data-ll-hint>Tap to reveal</span></span></button>
 <div class="ll-demo-controls"><button type="button" data-ll-prev disabled aria-label="Previous sample card">${icon('arrow','ll-back-arrow')}</button><span>Try a sample card</span><button type="button" data-ll-next aria-label="Next sample card">${icon('arrow')}</button></div></div></section>
 <section class="ll-section" aria-labelledby="ll-modes-title"><div class="ll-section-heading"><div><span class="ll-kicker">Study your way</span><h2 id="ll-modes-title">One set. More ways to learn.</h2></div><a class="ll-text-link" href="#/sets">Explore study modes ${icon('arrow')}</a></div><div class="ll-four">${modes.map(([i,title,description])=>`<article class="ll-feature"><span class="ll-icon">${icon(i)}</span><h3>${title}</h3><p>${description}</p></article>`).join('')}</div></section>
 <section class="ll-atlas" aria-labelledby="ll-atlas-title"><div class="ll-atlas-art ll-atlas-live" data-ll-atlas><div class="ll-atlas-grid"></div><div class="ll-atlas-preview-status" role="status"><span class="ll-atlas-spinner" aria-hidden="true"></span><span>Loading 3D model…</span></div><div class="ll-atlas-preview-fallback" hidden><a class="ll-btn ll-secondary" href="https://pwndatomic.github.io/anatavio/app/" target="_blank" rel="noopener">Open Anatavio ↗</a></div><div class="ll-atlas-preview-bar"><div class="ll-art-label"><span class="ll-indicator"></span><span>3D anatomy</span><strong data-ll-atlas-name data-no-i18n>Os frontale</strong></div><div class="ll-atlas-preview-controls" hidden><button type="button" class="ll-atlas-motion" data-ll-atlas-motion aria-label="Pause animation" title="Pause animation">Ⅱ</button><button type="button" data-ll-atlas-next aria-label="Next" title="Next">→</button></div></div></div><div class="ll-atlas-copy"><span class="ll-kicker">Made for anatomy students</span><h2 id="ll-atlas-title">Explore anatomy in 3D.</h2><p>Identify anatomical structures in an interactive atlas, practise with model-based questions and open the detailed model in Anatavio when you need more context.</p><div class="ll-actions"><a class="ll-btn ll-primary" href="#/atlas-quiz">Open 3D atlas quiz ${icon('arrow')}</a><a class="ll-text-link" href="https://pwndatomic.github.io/anatavio/app/" target="_blank" rel="noopener">Open Anatavio ↗</a><a class="ll-text-link" href="/anatomy/">Anatomy guides ${icon('arrow')}</a></div></div></section>
 <section class="ll-section" aria-labelledby="ll-features-title"><div class="ll-section-heading"><div><span class="ll-kicker">From notes to knowledge</span><h2 id="ll-features-title">Less setup. More studying.</h2></div></div><div class="ll-three">${features.map(([i,title,description])=>`<article class="ll-feature ll-quiet"><span class="ll-icon">${icon(i)}</span><h3>${title}</h3><p>${description}</p></article>`).join('')}</div></section>
 <section class="ll-guide-strip" aria-label="Study resources"><span class="ll-guide-icon">${icon('book')}</span><div><h2>Study resources</h2><p>Find practical ways to learn more effectively.</p></div><div class="ll-guide-links">${guideLinks.map(([label,href])=>`<a href="${href}">${label} ${icon('arrow')}</a>`).join('')}</div></section>
 <section class="ll-bottom"><div><h2>Ready to make progress?</h2><p>Create your first set and start practising in seconds.</p></div><a class="ll-btn ll-primary" href="#/sets">Open Lumora ${icon('arrow')}</a></section>`;
 let index=0,flipped=false;const $=q=>app.querySelector(q);
 const render=()=>{const s=samples[index];$('[data-ll-index]').textContent=index+1;$('[data-ll-progress]').style.width=`${(index+1)/samples.length*100}%`;$('[data-ll-label]').textContent=`${s.label} · ${flipped?'Answer':'Question'}`;$('[data-ll-text]').textContent=flipped?s.a:s.q;$('[data-ll-hint]').textContent=flipped?'Tap to see question':'Tap to reveal';$('[data-ll-flip]').setAttribute('aria-pressed',String(flipped));$('[data-ll-flip]').setAttribute('aria-label',`${flipped?'Show flashcard question':'Show flashcard answer'}: ${flipped?s.a:s.q}`);$('[data-ll-prev]').disabled=index===0;$('[data-ll-next]').disabled=index===samples.length-1};
 $('[data-ll-flip]').addEventListener('click',()=>{flipped=!flipped;render()});$('[data-ll-prev]').addEventListener('click',()=>{index=Math.max(0,index-1);flipped=false;render()});$('[data-ll-next]').addEventListener('click',()=>{index=Math.min(samples.length-1,index+1);flipped=false;render()});render();setupAtlasPreview($('[data-ll-atlas]'));
 }
 window.LumoraLanding={mount};
})();
