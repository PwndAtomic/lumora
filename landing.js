/* Public Lumora landing, independent of user storage and authentication. */
(()=>{'use strict';
 const icons={cards:'<rect x="5" y="4" width="13" height="16" rx="3"/><path d="M9 8h5M9 12h5M9 16h3M3 8v9a4 4 0 0 0 4 4"/>',quiz:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',write:'<path d="m4 20 4-1L20 7l-4-4L4 15zM14 5l4 4M4 20l5-1"/>',match:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><path d="M14 6h4v4M10 18H6v-4"/>',layer:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',import:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',sync:'<path d="M4 10a8 8 0 0 1 14-4l2 3M20 3v6h-6M20 14A8 8 0 0 1 6 18l-2-3M4 21v-6h6"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3z"/>',book:'<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4V5ZM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6V5Z"/>',cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5M12 12v10"/>',folder:'<path d="M3 7V5h7l2 2h9v12H3z"/>',check:'<path d="m5 12 4 4 10-10"/>',flip:'<path d="M4 12a8 8 0 0 1 15-3M19 4v5h-5M20 12a8 8 0 0 1-15 3M5 20v-5h5"/>'};
 const icon=(name,cls='')=>`<svg class="${cls}" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.cards}</svg>`;
 const modes=[['cards','Flashcards','Recall terms and definitions, then flip the card to check your answer.'],['quiz','Learn & quizzes','Practise recognition with multiple-choice questions and instant feedback.'],['write','Write','Type your answer from memory and check what you know.'],['match','Match & test','Match terms to descriptions or review your knowledge with a practice test.']];
 const features=[['import','Bring your notes','Create your own sets or import text, spreadsheets and supported files.'],['folder','Organise by topic','Keep sets together and find the chapters or topics you need to revise.'],['sync','Keep your progress','Continue as a guest or create a free account to sync your study progress.']];
 const guideLinks=[['Flashcards','/flashcards/'],['Importing flashcards','/import-flashcards/'],['Spaced repetition','/spaced-repetition/']];
 const samples=[{q:'What is active recall?',a:'Retrieving information from memory before checking the answer.',label:'Study skills'},{q:'What is the basic unit of life?',a:'The cell.',label:'Biology'},{q:'What does pH measure?',a:'The acidity of a solution, based on hydronium ion activity.',label:'Chemistry'}];


 let disposeAtlasPreview=()=>{};
 function setupAtlasPreview(host){
  disposeAtlasPreview();if(!host)return;
  const video=host.querySelector('video'),button=host.querySelector('[data-ll-atlas-motion]'),fallback=host.querySelector('.ll-atlas-preview-fallback');
  if(!video||!button)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)'),tr=s=>window.LumoraI18n?.t?.(s)||s;
  let wantsPlay=!media.matches,visible=false,disposed=false,lastRequest=0;
  video.muted=true;video.defaultMuted=true;video.playsInline=true;
  const label=()=>{const playing=!video.paused;const msg=playing?'Pause animation':'Play animation';button.textContent=playing?'Ⅱ':'▶';button.setAttribute('aria-label',tr(msg));button.title=tr(msg);button.setAttribute('aria-pressed',String(playing))};
  function reconcile(){
   if(disposed)return;const id=++lastRequest;
   if(wantsPlay&&visible&&!document.hidden){
    const p=video.play();if(p?.then)p.then(()=>{if(id===lastRequest)label()}).catch(()=>{if(id===lastRequest)label()});
   }else{video.pause();label()}
  }
  const int=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es)if(e.target===host){visible=e.isIntersecting&&e.intersectionRatio>=.08;reconcile()}},{threshold:[0,.08]}):null;
  if(int)int.observe(host);else{visible=true;reconcile()}
  button.onclick=()=>{wantsPlay=video.paused;visible=true;reconcile()};
  const onReduced=()=>{wantsPlay=!media.matches;reconcile()};
  const onError=()=>{fallback.hidden=false;button.hidden=true;video.pause()};
  const ready=()=>{fallback.hidden=true;button.hidden=false;label()};
  video.addEventListener('play',label);video.addEventListener('pause',label);video.addEventListener('error',onError);video.addEventListener('loadeddata',ready);
  document.addEventListener('visibilitychange',reconcile);window.addEventListener('lumora-language-change',label);media.addEventListener?.('change',onReduced);
  const detached=new MutationObserver(()=>{if(!host.isConnected)dispose()});detached.observe(host.closest('main')||document.body,{childList:true,subtree:true});
  label();
  function dispose(){if(disposed)return;disposed=true;lastRequest++;video.pause();int?.disconnect();detached.disconnect();document.removeEventListener('visibilitychange',reconcile);window.removeEventListener('lumora-language-change',label);media.removeEventListener?.('change',onReduced);video.removeEventListener('play',label);video.removeEventListener('pause',label);video.removeEventListener('error',onError);video.removeEventListener('loadeddata',ready)}
  disposeAtlasPreview=dispose;
 }
 function mount(app){disposeAtlasPreview();if(!app)return;app.className='lumora-landing';app.innerHTML=`
 <section class="ll-hero" aria-labelledby="ll-title">
 <div class="ll-hero-content">
 <h1 id="ll-title">Make studying<br><em class="ll-script">time well spent.</em></h1><p class="ll-lead">Turn your notes into flashcards, practise what you know and build confidence for your next exam. Everything you need to study, in one place.</p>
 <div class="ll-actions"><a class="ll-btn ll-primary" href="#/sets">Start studying ${icon('arrow')}</a><a class="ll-btn ll-secondary" href="#/import">Import a set</a><a class="ll-btn ll-secondary" data-ai-link href="#/edit/new/ai">${window.aiLabels()[0]}</a></div>
 <p class="ll-note">${icon('check')} No account required to get started. <a href="#/signin">Sign in</a> to sync.</p></div>
 <div class="ll-preview" aria-label="Interactive demo of a Lumora flashcard"><div class="ll-preview-top"><span class="ll-preview-brand"><img src="favicon.svg" alt="">Flashcards</span><span class="ll-counter"><span data-ll-index>1</span> / 3</span></div>
 <div class="ll-meter" aria-hidden="true"><span data-ll-progress></span></div>
 <button class="ll-demo-card" type="button" aria-pressed="false" data-ll-flip aria-label="Show flashcard answer"><span class="ll-demo-label" data-ll-label>Study skills · Question</span><strong data-ll-text>What is active recall?</strong><span class="ll-flip-hint">${icon('flip')} <span data-ll-hint>Tap to reveal</span></span></button>
 <div class="ll-demo-controls"><button type="button" data-ll-prev disabled aria-label="Previous sample card">${icon('arrow','ll-back-arrow')}</button><span>Try a sample card</span><button type="button" data-ll-next aria-label="Next sample card">${icon('arrow')}</button></div></div></section>
 <section class="ll-section" aria-labelledby="ll-modes-title"><div class="ll-section-heading"><div><span class="ll-kicker">Study your way</span><h2 id="ll-modes-title">One set. More ways to learn.</h2></div><a class="ll-text-link" href="#/sets">Explore study modes ${icon('arrow')}</a></div><div class="ll-four">${modes.map(([i,title,description])=>`<article class="ll-feature"><span class="ll-icon">${icon(i)}</span><h3>${title}</h3><p>${description}</p></article>`).join('')}</div></section>
 <section class="ll-atlas" aria-labelledby="ll-atlas-title"><div class="ll-atlas-art ll-atlas-live ll-atlas-recorded" data-ll-atlas><video class="ll-atlas-video" muted loop playsinline preload="metadata" poster="https://pwndatomic.github.io/anatavio/preview/lumora-head-hd.webp?v=f4228a4" aria-label="Anatavio 3D anatomy"><source src="https://pwndatomic.github.io/anatavio/preview/lumora-head-hd.mp4?v=f4228a4" type="video/mp4"></video><div class="ll-atlas-preview-fallback" hidden><a class="ll-btn ll-secondary" href="https://pwndatomic.github.io/anatavio/app/" target="_blank" rel="noopener">Open Anatavio ↗</a></div><div class="ll-atlas-preview-bar"><div class="ll-art-label"><span>3D anatomy</span><strong data-no-i18n>Os temporale</strong></div><div class="ll-atlas-preview-controls"><button type="button" class="ll-atlas-motion" data-ll-atlas-motion aria-label="Play animation" title="Play animation">▶</button></div></div><small class="ll-atlas-credit"><a href="https://www.z-anatomy.com/" target="_blank" rel="noopener">Z-Anatomy</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></small></div><div class="ll-atlas-copy"><span class="ll-kicker">Made for anatomy students</span><h2 id="ll-atlas-title">Explore anatomy in 3D.</h2><p>Identify anatomical structures in an interactive atlas, practise with model-based questions and open the detailed model in Anatavio when you need more context.</p><div class="ll-actions"><a class="ll-btn ll-primary" href="#/atlas-quiz">Open 3D atlas quiz ${icon('arrow')}</a><a class="ll-text-link" href="https://pwndatomic.github.io/anatavio/app/" target="_blank" rel="noopener">Open Anatavio ↗</a></div></div></section>
 <section class="ll-section" aria-labelledby="ll-features-title"><div class="ll-section-heading"><div><span class="ll-kicker">From notes to knowledge</span><h2 id="ll-features-title">Less setup. More studying.</h2></div></div><div class="ll-three">${features.map(([i,title,description])=>`<article class="ll-feature ll-quiet"><span class="ll-icon">${icon(i)}</span><h3>${title}</h3><p>${description}</p></article>`).join('')}</div></section>
 <section class="ll-guide-strip" aria-label="Study resources"><span class="ll-guide-icon">${icon('book')}</span><div><h2>Study resources</h2><p>Find practical ways to learn more effectively.</p></div><div class="ll-guide-links">${guideLinks.map(([label,href])=>`<a href="${href}">${label} ${icon('arrow')}</a>`).join('')}</div></section>
 <section class="ll-bottom"><div><h2>Ready to make progress?</h2><p>Create your first set and start practising in seconds.</p></div><a class="ll-btn ll-primary" href="#/sets">Open Lumora ${icon('arrow')}</a></section>`;
 let index=0,flipped=false;const $=q=>app.querySelector(q);
 const render=()=>{const s=samples[index];$('[data-ll-index]').textContent=index+1;$('[data-ll-progress]').style.width=`${(index+1)/samples.length*100}%`;$('[data-ll-label]').textContent=`${s.label} · ${flipped?'Answer':'Question'}`;$('[data-ll-text]').textContent=flipped?s.a:s.q;$('[data-ll-hint]').textContent=flipped?'Tap to see question':'Tap to reveal';$('[data-ll-flip]').setAttribute('aria-pressed',String(flipped));$('[data-ll-flip]').setAttribute('aria-label',`${flipped?'Show flashcard question':'Show flashcard answer'}: ${flipped?s.a:s.q}`);$('[data-ll-prev]').disabled=index===0;$('[data-ll-next]').disabled=index===samples.length-1};
 $('[data-ll-flip]').addEventListener('click',()=>{flipped=!flipped;render()});$('[data-ll-prev]').addEventListener('click',()=>{index=Math.max(0,index-1);flipped=false;render()});$('[data-ll-next]').addEventListener('click',()=>{index=Math.min(samples.length-1,index+1);flipped=false;render()});render();setupAtlasPreview($('[data-ll-atlas]'));
 }
 window.LumoraLanding={mount};
})();
