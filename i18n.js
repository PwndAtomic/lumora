
/* Lumora interface localization. Translates interface strings only; study
   materials, entered answers, set titles and terms remain unchanged. */
(()=>{
 'use strict';
 const DICTIONARIES=window.LumoraLocaleData;
 const supported=[['en','English'],['nl','Nederlands'],['fr','Français'],['de','Deutsch'],['pt','Português'],['ar','العربية'],['ur','اردو'],['hi','हिन्दी'],['es','Español'],['zh-Hans','简体中文']];
 const names=new Map(supported),storageKey='lumora.interfaceLanguage.v1';
 let language='en';try{const stored=localStorage.getItem(storageKey);if(names.has(stored))language=stored}catch{}
 const aliases={
  '3D-atlasquiz':'3D atlas quiz','3D Atlas Quiz':'3D atlas quiz','Anatomiequiz':'Anatomy quiz',
  'Name the highlighted structure':'Benoem de gemarkeerde structuur','Name the structure':'Benoem de structuur',
  'Doorgaan als gast':'Continue as guest','Bewaar je voortgang':'Save your study progress','Account maken / inloggen':'Sign in / create account',
  'Terug naar sets':'Back to sets','Terug naar set':'Back to set','Annuleren':'Cancel','Alles':'All',
  'Regio':'Region','Alle regio’s':'All regions','Laag':'Layer','Alle lagen':'All layers','Aantal':'Number','Niveau':'Level','Naam':'Name','Latijn':'Latin','Nederlands':'Dutch','Beide':'Both','Basis':'Beginner','Gemiddeld':'Intermediate','Alle structuren':'All structures','Lichaamsdeel':'Body region','Alle lichaamsdelen':'All body regions','Onderdeel':'Subregion',
  'Aanwijzen':'Point','Benoemen':'Name structures','Gemengd':'Mixed','Spierfuncties':'Muscle functions','Klik de juiste structuur aan':'Select the correct structure','Typ de anatomische naam':'Type the anatomical name','Aanwijzen en benoemen':'Point and name','Meerkeuzevragen':'Multiple choice','MEERKEUZE':'Multiple choice','AANWIJZEN':'Point','BENOEMEN':'Name structures','ANATOMIE · 3D':'3D anatomy',
  'Test je anatomie':'Test your anatomy','Nieuwe quiz':'New quiz','Weet ik niet':"I don't know",'Probeer opnieuw':'Try again','QUIZ AFGEROND':'Quiz completed','Juist beantwoord':'Correctly answered','Punten':'Points','Beste reeks':'Best streak','3D-model laden…':'Loading 3D model…','3D-model laden...':'Loading 3D model…','Quiz voorbereiden…':'Preparing quiz…','Hervat':'Resume',
  'Centreer':'Center','Inzoomen':'Zoom in','Uitzoomen':'Zoom out','Verplaats':'Pan','Draai':'Rotate','Bediening':'Controls','Toon 3D-bediening':'Show 3D controls','3D-bediening':'Controls','Sleep · scroll · pijlen · Shift+pijlen':'Keyboard controls',
  'Bekijk in Anatavio':'Open Anatavio','Open in Anatavio':'Open Anatavio','Create a set':'New set','Upload file':'Choose file','Confirm password':'Confirm new password','Enter answer':'Type the answer',
  'Course sections':'Sections','Guess again':'Try again','Review due cards':'Review due','Due':'due','Flashcard':'Flashcards','Importing cards…':'Loading sets…',
  'Review cards':'Review','PRACTICE QUIZ':'Practice quiz','MOCK EXAM':'Mock exam','Name the marked structure':'Benoem de gemarkeerde structuur','Typ de naam…':'Type the answer','Jouw antwoord':'Type the answer','Controleer antwoord':'Check','Antwoord:':'Correct answer:',
  'Study sets':'Your sets','Library':'Your library','Import cards':'Import flashcards','All chapters':'Alle hoofdstukken','Choose chapters':'Hoofdstukken kiezen',
  'Free flashcards & study tools':'Free study tools','Create, import, review and study with Lumora.':'Create, import and study flashcards.','Copy share link':'Copy link','Copy original course link':'Copy link','Quiz':'Practice quiz','3D-quiz':'3D atlas quiz','Open 3D quiz':'Open 3D atlas quiz','Name a structure':'Benoem de structuur','No cards match the current filters.':'No cards available','Choose a file':'Choose file','Show flashcard answer':'Flip card','Show flashcard question':'Flip card','Previous card':'Previous','Next card':'Next',
  'X-Ray':'X-ray','Xray':'X-ray','Hele lichaam':'Whole body','Apart':'Isolate','Voor':'Front','Achter':'Back','Centreren':'Center','Centrer':'Center'
 };
 const canonical=s=>Object.hasOwn(aliases,s)?aliases[s]:s;
 function lookup(s){const k=canonical(s),table=DICTIONARIES[language];return Object.hasOwn(table,k)?table[k]:null}
 function format(s,values){return String(s).replace(/\{(\w+)\}/g,(m,k)=>Object.hasOwn(values,k)?String(values[k]):m)}
 function t(source,values={}){return format(lookup(String(source))??String(source),values)}
 const branded=/^(?:[^\p{L}\p{N}]+)(?=\p{L})/u;
 const trailing=/[ \t]*[←→↗‹›▾×✓✕]+$/u;

 const grammar={
  en:{card:['card','cards'],set:['set','sets'],due:'{n} due',today:'{n} reviewed today',streak:['day streak','days in a row'],mastered:'{n} mastered',point:['point','points'],of:'{a} of {b} {sets}',cardsDue:'{cards} due'},
  nl:{card:['kaart','kaarten'],set:['set','sets'],due:'{n} te herhalen',today:'{n} vandaag herhaald',streak:['dag op rij','dagen op rij'],mastered:'{n} beheerst',point:['punt','punten'],of:'{a} van {b} {sets}',cardsDue:'{cards} te herhalen'},
  fr:{card:['carte','cartes'],set:['série','séries'],due:'{n} à réviser',today:'{n} révisées aujourd’hui',streak:['jour consécutif','jours consécutifs'],mastered:'{n} maîtrisées',point:['point','points'],of:'{a} séries sur {b}',cardsDue:'{cards} à réviser'},
  de:{card:['Lernkarte','Lernkarten'],set:['Lernset','Lernsets'],due:'{n} fällig',today:'{n} heute wiederholt',streak:['Tag in Folge','Tage in Folge'],mastered:'{n} beherrscht',point:['Punkt','Punkte'],of:'{a} von {b} {sets}',cardsDue:'{cards} fällig'},
  pt:{card:['cartão','cartões'],set:['conjunto','conjuntos'],due:'{n} por rever',today:'{n} revistos hoje',streak:['dia seguido','dias seguidos'],mastered:'{n} dominados',point:['ponto','pontos'],of:'{a} de {b} {sets}',cardsDue:'{cards} por rever'},
  es:{card:['tarjeta','tarjetas'],set:['conjunto','conjuntos'],due:'{n} pendientes',today:'{n} repasadas hoy',streak:['día seguido','días seguidos'],mastered:'{n} dominadas',point:['punto','puntos'],of:'{a} de {b} {sets}',cardsDue:'{cards} pendientes'},
  ar:{card:['بطاقة','بطاقات'],set:['مجموعة','مجموعات'],due:'{n} للمراجعة',today:'تمت مراجعة {n} اليوم',streak:['يوم متتالٍ','أيام متتالية'],mastered:'تم إتقان {n}',point:['نقطة','نقاط'],of:'{a} من أصل {b} {sets}',cardsDue:'{cards} للمراجعة'},
  ur:{card:['کارڈ','کارڈز'],set:['سیٹ','سیٹس'],due:'{n} دہرانے باقی',today:'آج {n} دہرائے',streak:['دن مسلسل','دن مسلسل'],mastered:'{n} یاد ہو گئے',point:['پوائنٹ','پوائنٹس'],of:'{b} میں سے {a} سیٹس',cardsDue:'{cards} دہرانے باقی'},
  hi:{card:['कार्ड','कार्ड'],set:['सेट','सेट'],due:'{n} दोहराने बाकी',today:'आज {n} दोहराए',streak:['दिन लगातार','दिन लगातार'],mastered:'{n} याद हो चुके',point:['अंक','अंक'],of:'{b} में से {a} सेट',cardsDue:'{cards} दोहराने बाकी'},
  'zh-Hans':{card:['张卡片','张卡片'],set:['个学习集','个学习集'],due:'待复习 {n} 张',today:'今日已复习 {n} 张',streak:['天连续学习','天连续学习'],mastered:'已掌握 {n} 张',point:['分','分'],of:'{a} / {b} 个学习集',cardsDue:'待复习 {cards}'}
 };
 function countPhrase(n,kind){
  const g=grammar[language]||grammar.en,one=Number(n)===1;
  if(kind==='cardsDue')return format(g.cardsDue,{cards:countPhrase(n,'card')});
  const w=g[kind];if(typeof w==='string')return format(w,{n});
  if(!w)return n+' '+kind;
  if(language==='ar'&&['card','set','point'].includes(kind)){
   const count=Number(n),noun=count%100>=3&&count%100<=10?w[1]:w[0];return n+' '+noun;
  }
  return n+' '+w[one?0:1];
 }
 function localized(s){
  const found=lookup(s);if(found!==null)return found;
  // Preserve user-entered values and the original numerical quantities.
  const textPrefix='Create, import and study flashcards.';
  if(s.startsWith(textPrefix+' '))return t(textPrefix)+' '+localized(s.slice(textPrefix.length).trim());
  const correct=/^(Correct answer:|Juist antwoord:|Answer:|Antwoord:)\s*(.+)$/s.exec(s);if(correct)return t('Correct answer:')+' '+correct[2];
  const link=/^(Create share link|Review due|Cards|Import all)\s*\(([\d.,]+)(?:\s+(sets|cards))?\)$/.exec(s);
  if(link)return t(link[1])+' ('+(link[3]?countPhrase(link[2],link[3]==='sets'?'set':'card'):link[2])+')';
  const imp=/^Import( all)? (\d+) (?:selected )?sets?$/.exec(s);if(imp)return t(imp[1]?'Import all':'Import')+' '+countPhrase(imp[2],'set');
  const of=/^(\d+) of (\d+) sets$/.exec(s);if(of){const g=grammar[language]||grammar.en;return format(g.of,{a:of[1],b:of[2],sets:g.set[Number(of[2])===1?0:1]})}
  if(s.includes(' · ')){const parts=s.split(' · '),mapped=parts.map(part=>localized(part));if(mapped.some((v,i)=>v!==parts[i]))return mapped.join(' · ')}
  const number=/^(\d+(?:[.,]\d+)?)\s+(cards? due|cards?|sets?|due|reviewed today|day streak|mastered|points?|punten)$/.exec(s);
  if(number){const k={'cards due':'cardsDue','card due':'cardsDue',cards:'card',card:'card',sets:'set',set:'set',due:'due','reviewed today':'today','day streak':'streak',mastered:'mastered',point:'point',points:'point',punten:'point'}[number[2]];return countPhrase(number[1],k)}
  const left=branded.exec(s)?.[0]||'',tail=trailing.exec(s)?.[0]||'';
  if(left||tail){const inner=s.slice(left.length,tail?s.length-tail.length:s.length).trim(),l=lookup(inner);if(l!==null)return left+l+tail}
  return s
 }
 const textCache=new WeakMap(),attrCache=new WeakMap();
 const protectedContent=[
  'script','style','noscript','code','pre','textarea','[contenteditable]','[data-no-i18n]','.lumora-language-picker',
  '.setcard h3','.simple-deck-head h1','.folder-shared h1','.simple-deck-head p:not(:first-of-type)','.item > div','.chapter-card-tag','.chapter-choice[data-section]:not([data-section="all"]) strong',
  '.fchip:not([data-folder=""])','.folder-share-row strong','.folder-share-row small','.folder-share-manage a','.account-profile b','.lumora-account-link b','.lumora-account > b','.avatar',
  '.face','.atlas-card-back','.authored-quiz h2','.authored-options .opt','.quiz-explanation p','.course-text-clue p','.course-name-options .opt',
  '.q h2','.q .opt','.tile','.rock','.tq h3','.tq .rad span','.lq-term','.lq-options button','.lq-feedback p b','.lq-feedback p:not(:has(b))',
  '.import-preview-row input','.import-preview-row textarea','.study .top b'
 ].join(',');
 function shouldSkip(e){return !e||e.closest(protectedContent)!==null}
 function textNode(n){
  if(!n.parentElement||shouldSkip(n.parentElement))return;
  const old=textCache.get(n),now=n.data;
  const source=old&&now===old.out?old.source:now;
  const core=source.trim();if(!core)return;
  const out=source.replace(core,()=>localized(core));
  if(out!==now){textCache.set(n,{source,out});n.data=out}
  else if(old&&old.source!==source)textCache.delete(n)
 }
 const attributes=['aria-label','title','placeholder','alt'];
 function element(e){
  if(shouldSkip(e))return;
  let records=attrCache.get(e);
  for(const name of attributes){const value=e.getAttribute(name);if(!value)continue;const old=records?.[name],source=old&&old.out===value?old.source:value,out=localized(source);
   if(out!==value){if(!records){records={};attrCache.set(e,records)}records[name]={source,out};e.setAttribute(name,out)}
   else if(old&&old.source!==source)delete records[name]
  }
 }
 function scan(node){
  if(!node?.isConnected)return;
  if(node.nodeType===Node.TEXT_NODE){textNode(node);return}
  if(node.nodeType!==Node.ELEMENT_NODE||shouldSkip(node))return;
  element(node);
  const tr=document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
   acceptNode:n=>n.nodeType===Node.ELEMENT_NODE&&shouldSkip(n)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT
  });let n;while((n=tr.nextNode())){if(n.nodeType===Node.TEXT_NODE)textNode(n);else element(n)}
 }
 function picker(){
  const shell=document.createElement('label');shell.className='lumora-language-picker';shell.dir='ltr';
  const globe=document.createElement('span');globe.className='lumora-language-icon';globe.setAttribute('aria-hidden','true');globe.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>';
  const select=document.createElement('select');select.name='lumora-language';select.setAttribute('aria-label',t('Language'));select.title=t('Language');
  for(const [code,label] of supported){const option=document.createElement('option');option.value=code;option.lang=code;option.textContent=label;select.append(option)}
  select.value=language;select.onchange=()=>setLanguage(select.value);
  shell.append(globe,select);return shell
 }
 function ensurePickers(){
  const header=document.body.querySelector(':scope > header');if(header&&!header.querySelector('.lumora-language-picker')){const th=header.querySelector('#th');header.insertBefore(picker(),th||null)}
  for(const card of document.querySelectorAll('.authcard'))if(!card.querySelector('.lumora-language-picker'))card.append(picker());
  for(const sel of document.querySelectorAll('.lumora-language-picker select')){if(sel.value!==language)sel.value=language;const label=t('Language');if(sel.getAttribute('aria-label')!==label)sel.setAttribute('aria-label',label);if(sel.title!==label)sel.title=label}
 }
 function applyDirection(){document.documentElement.lang=language;document.documentElement.dir=['ar','ur'].includes(language)?'rtl':'ltr'}
 function setLanguage(next){
  if(!names.has(next))return;
  language=next;try{localStorage.setItem(storageKey,next)}catch{}applyDirection();ensurePickers();scan(document.body);
  window.dispatchEvent(new CustomEvent('lumora-language-change',{detail:{language}}))
 }
 window.LumoraI18n={t,setLanguage,get language(){return language},supported:supported.map(([code,label])=>({code,label}))};
 let pending=new Set(),scheduled=false;
 function queue(node){if(!node?.isConnected)return;pending.add(node)}
 const observer=new MutationObserver(records=>{
  for(const record of records){if(record.type==='childList')for(const n of record.addedNodes)queue(n);else queue(record.target)}
  if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{
   scheduled=false;const nodes=[...pending];pending.clear();
   ensurePickers();for(const n of nodes){if(n.nodeType===Node.ELEMENT_NODE&&nodes.some(m=>m!==n&&m.nodeType===Node.ELEMENT_NODE&&m.contains(n)))continue;scan(n)}
  })
 });
 function start(){applyDirection();ensurePickers();scan(document.body);observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes})}
 if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();
