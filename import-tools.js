/* Lumora import preview: no account data is modified until the user confirms. */
(()=>{
 'use strict';
 const MAX_BYTES=5*1024*1024,MAX_JSON_BYTES=12*1024*1024,MAX_CARDS=10000,MAX_SETS=1000,PAGE=40;
 const delimiters={auto:null,tab:'\t',comma:',',semicolon:';',pipe:'|'};
 const termHeaders=new Set(['term','word','front','question','prompt','vraag','woord','begrip','begrippen','flashcard','voorzijde','recto','mot','latin','latijn']);
 const defHeaders=new Set(['definition','meaning','back','answer','description','definitie','betekenis','antwoord','achterzijde','verso','traduction','translation','uitleg']);
 const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
 const pairKey=(t,d)=>JSON.stringify([norm(t),norm(d)]);
 const textPart=(s,limit)=>typeof s==='string'?s.slice(0,limit):'';
 const imageOk=s=>typeof s==='string'&&s.length<500000&&/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/i.test(s);
 const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 function schedule(c){
  if(!c||typeof c!=='object'||Array.isArray(c))return{};
  const out={star:c.star===true};
  for(const [k,max] of Object.entries({reps:100000,ease:100,int:365000,lapses:100000,due:8640000000000000}))if(finite(c[k],0,max))out[k]=c[k];
  return out;
 }
 function row(t,d,line,issue='',meta={},image){return {t:typeof t==='string'?t:'',d:typeof d==='string'?d:'',line,issue,wanted:true,meta,...(imageOk(image)?{image}:{})}}
 function deck(title,desc,cards,meta={},allowEmpty=false){return {title:textPart(title,500)||'Imported set',desc:textPart(desc,5000),cards,meta,allowEmpty}}
 function stem(filename){return String(filename||'Imported set').replace(/\.[^.]+$/,'').trim()||'Imported set'}
 // RFC-style delimited records: quoted multiline fields, escaped double quotes,
 // CRLF, and sensible whitespace handling outside quote boundaries.
 function parseDelimited(raw,separator,limit=MAX_CARDS+2,truncate=false){
  const records=[];let cells=[],field='',quoted=false,afterQuote=false,problem='',line=1,start=1;
  const pushField=()=>{cells.push(field);field='';afterQuote=false};
  const pushRecord=()=>{pushField();if(cells.some(x=>x.trim())||problem){records.push({cells,line:start,problem});if(records.length>limit&&!truncate)throw Error('This file has too many rows. Split it into smaller sets.')}cells=[];problem='';start=line+1;};
  for(let i=0;i<raw.length;i++){
   if(truncate&&records.length>=limit)break;const ch=raw[i];
   if(quoted){
    if(ch==='"'){if(raw[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}
    else{field+=ch;if(ch==='\n')line++;else if(ch==='\r'&&raw[i+1]!=='\n')line++;}
    continue;
   }
   if(ch===separator){pushField();continue}
   if(ch==='\n'||ch==='\r'){if(ch==='\r'&&raw[i+1]==='\n')i++;pushRecord();line++;continue}
   if(afterQuote){if(ch===' '||ch==='\t')continue;problem=problem||'Characters after a closing quote';afterQuote=false;field+=ch;continue}
   if(ch==='"'&&!field.trim()){field='';quoted=true;continue}
   field+=ch;
  }
  if(quoted)problem=problem||'Unclosed quoted field';
  if((!truncate||records.length<limit)&&(field||cells.length||problem))pushRecord();
  return records;
 }
 function headerMap(cells){const normalized=cells.map(norm);const t=normalized.findIndex(n=>termHeaders.has(n)),d=normalized.findIndex(n=>defHeaders.has(n));return t>=0&&d>=0&&t!==d?{t,d}:null}
 function chooseSeparator(raw,hint){
  if(hint&&delimiters[hint])return delimiters[hint];
  const sample=raw.slice(0,150000);
  let choice='\t',best=-Infinity;
  for(const sep of ['\t',';',',','|']){
   const rec=parseDelimited(sample,sep,40,true);
   const plausible=rec.filter(r=>r.cells.length===2&&!r.problem&&r.cells.every(c=>c.trim())).length;
   const bad=rec.filter(r=>r.problem||r.cells.length!==2).length;
   const header=rec[0]&&headerMap(rec[0].cells);
   const score=plausible*5-bad*2+(header?40:0);
   if(score>best){best=score;choice=sep;}
  }
  return choice;
 }
 function parseText(raw,name,delimiter='auto',header='auto'){
  raw=raw.replace(/^\ufeff/,'');
  const sep=chooseSeparator(raw,delimiter),records=parseDelimited(raw,sep);
  const detected=records[0]&&headerMap(records[0].cells);
  const hasHeader=header==='yes'||(header==='auto'&&!!detected);
  const columns=hasHeader&&detected?detected:{t:0,d:1};
  const lines=hasHeader?records.slice(1):records;
  if(lines.length>MAX_CARDS)throw Error('This file has more than '+MAX_CARDS+' rows. Split it into smaller sets.');
  return [deck(stem(name),'',lines.map(r=>{
   const recognized=hasHeader&&detected;
   const wrongCount=recognized?(r.cells.length<=Math.max(columns.t,columns.d)):r.cells.length!==2;
   const issue=r.problem||(wrongCount?'Expected a term and definition in two columns':'');
   const d=recognized?r.cells[columns.d]:r.cells.slice(1).join(sep);
   return row(r.cells[columns.t],d,r.line,issue);
  }))];
 }
 function fromJson(value,name){
  let backup=null,sets;
  if(value?.format==='lumora-backup'){
   if(value.version!==1||!value.data||!Array.isArray(value.data.sets))throw Error('Invalid Lumora backup');
   backup=value;sets=value.data.sets;
  }else if(value&&typeof value.t==='string'&&Array.isArray(value.c)){
   sets=[{title:value.t,desc:value.d,cards:value.c.map(c=>Array.isArray(c)?{t:c[0],d:c[1],invalid:c.length!==2}:c)}];
  }else if(Array.isArray(value)){
   if(value.length&&value.every(x=>x&&Array.isArray(x.cards)))sets=value;
   else sets=[{title:stem(name),cards:value}];
  }else if(value&&Array.isArray(value.sets))sets=value.sets;
  else if(value&&Array.isArray(value.cards))sets=[value];
  else if(value&&('term' in Object(value)||'t' in Object(value)))sets=[{title:stem(name),cards:[value]}];
  else throw Error('JSON must contain flashcards or a Lumora backup.');
  if(!sets.length&&backup)return {decks:[deck('Backup: no sets','',[])],backup};
  if(!sets.length||sets.length>MAX_SETS)throw Error('No sets found or too many sets in this file.');
  let count=0;
  const decks=sets.map((s,i)=>{
   if(!s||!Array.isArray(s.cards))throw Error('Invalid set '+(i+1));
   count+=s.cards.length;if(s.cards.length>MAX_CARDS||count>MAX_CARDS*10)throw Error('Too many flashcards. Split the file into smaller imports.');
   const cards=s.cards.map((c,k)=>{
    const t=Array.isArray(c)?c[0]:c?.t??c?.term??c?.front??c?.question;
    const d=Array.isArray(c)?c[1]:c?.d??c?.definition??c?.back??c?.answer;
    let issue=(Array.isArray(c)&&c.length!==2)||c?.invalid||typeof t!=='string'||typeof d!=='string'?'Expected two text fields':'';
    if(!issue&&c?.quiz!==undefined&&!window.LumoraExam.quiz(c.quiz))issue='Invalid authored quiz (needs four distinct options and a correct index)';
    const img=c?.image??c?.img??s.imgs?.[c?.id]??backup?.data?.imgs?.[c?.id];
    const atlas=window.LumoraAnatavio?.cardMeta(c?.atlas);return row(typeof t==='string'?t:'',typeof d==='string'?d:'',k+1,issue,{...schedule(c),...(window.LumoraAnatavio?.chapterMeta(c)||{}),...(window.LumoraAnatavio?.studyMeta(c)||{}),...window.LumoraExam.cardMeta(c),...(atlas?{atlas}:{})},img);
   });
   const meta={};const atlasSource=window.LumoraAnatavio?.setMeta(s.atlasSource||s);if(atlasSource)meta.atlasSource=atlasSource;if(typeof s.courseMetaVersion==='string'&&/^hc-membership-[a-zA-Z0-9._-]{1,60}$/.test(s.courseMetaVersion))meta.courseMetaVersion=s.courseMetaVersion;if(s.courseLevel==='all'||s.courseLevel==='easy')meta.courseLevel=s.courseLevel;if(Array.isArray(s.chapterSelection))meta.chapterSelection=s.chapterSelection.map(v=>window.LumoraAnatavio?.normalizeHC(v)).filter(Boolean);
   if(Array.isArray(s.sectionSelection))meta.sectionSelection=window.LumoraExam.selection(s.sectionSelection);if(typeof s.folder==='string')meta.folder=s.folder.slice(0,80);
   if(typeof s.lang==='string'&&/^[a-zA-Z0-9-]{0,40}$/.test(s.lang))meta.lang=s.lang;
   if(finite(s.best,0,10000000))meta.best=s.best;
   return deck(s.title??(sets.length>1?stem(name)+' '+(i+1):stem(name)),s.desc??s.description,cards,meta,true);
  });
  return {decks,backup};
 }
 async function decodeToken(token){
  if(!window.DecompressionStream)throw Error('This browser cannot open compressed links. Ask for the JSON export instead.');
  if(!/^[A-Za-z0-9_-]+$/.test(token)||token.length>400000)throw Error('Invalid or excessively large shared set.');
  let b64=token.replace(/-/g,'+').replace(/_/g,'/');while(b64.length%4)b64+='=';
  const input=Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));
  const reader=new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  let length=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>MAX_BYTES){await reader.cancel();throw Error('Shared set is too large to import safely. Use JSON instead.')}parts.push(value)}}finally{reader.releaseLock()}
  const bytes=new Uint8Array(length);let off=0;for(const p of parts){bytes.set(p,off);off+=p.length}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }
 function tokenFrom(raw){const value=raw.trim();const match=value.match(/^(?:https?:\/\/[^\s#]+)?#\/import\/([A-Za-z0-9_-]+)$/);return match?.[1]||null;}
 function anatavioLinkFrom(raw){if(typeof raw!=='string'||raw.length>500000||!/^\s*(?:https:\/\/|#\/atlas-import)/.test(raw))return null;try{const u=new URL(raw.trim(),location.origin);if(![location.origin,'https://uselumora.pages.dev','https://lumora.pages.dev','https://pwndatomic.github.io'].includes(u.origin))return null;if(!/^#\/atlas-import(?:\?|\/)/.test(u.hash))return null;return u.hash}catch{return null}}
 function readFile(file){
  const max=/\.json$/i.test(file.name)?MAX_JSON_BYTES:MAX_BYTES;
  if(file.size>max)throw Error('File is too large (maximum '+Math.round(max/1024/1024)+' MB). Split it into smaller files.');
  return file.arrayBuffer().then(buffer=>{
   const bytes=new Uint8Array(buffer);
   const encoding=bytes[0]===0xff&&bytes[1]===0xfe?'utf-16le':bytes[0]===0xfe&&bytes[1]===0xff?'utf-16be':'utf-8';
   return new TextDecoder(encoding,{fatal:true}).decode(bytes);
  }).catch(e=>{if(e instanceof TypeError)throw Error('This file is not valid UTF-8 or UTF-16 text. Save it as CSV, TSV, TXT or JSON.');throw e});
 }
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
 const btn=(label,cls='btn')=>{const b=el('button',cls,label);b.type='button';return b};
 const field=(label,control)=>{const l=el('label','import-field');l.append(el('span','',label),control);return l};
 let activeCleanup=()=>{};
 function unmount(){activeCleanup();activeCleanup=()=>{}}
 function mount(host,opts={}){
  unmount();
  const append=opts.mode==='append',existing=Array.isArray(opts.existingCards)?opts.existingCards:[];
  let closed=false,busy=false,version=0,decks=[],backup=null,setIndex=0,page=0,skipDup=true,rawFile='',filename='',sourceKind='',notice='';
  const panel=el('section','import-panel');
  host.replaceChildren(panel);
  const heading=el('div','import-heading');
  const h=el('div');h.append(el('h1','',append?'Add cards in bulk':'Import flashcards'),el('p','muted',append?'Preview and edit cards before adding them to your draft.':'Bring a set in from a file, spreadsheet, or shared link. Nothing is saved until you confirm.'));
  const back=btn(append?'Close':'Back to sets','btn ghost');back.onclick=()=>opts.onCancel?.();heading.append(h,back);panel.append(heading);
  if(!append&&!opts.token){
   const generator=el('a','btn',window.aiLabels()[0]);
   generator.href='#/edit/new/ai';generator.dataset.aiLink='';panel.append(generator)
  }
  const drop=el('div','import-dropzone');const label=el('label','btn primary','Choose file');const file=el('input');file.type='file';file.accept='.csv,.tsv,.txt,.json,text/csv,text/tab-separated-values,text/plain,application/json';file.className='import-file-input';label.append(file);
  drop.append(el('strong','','Drop CSV, TSV, TXT or JSON here'),el('span','muted','Text up to 5 MB · JSON up to 12 MB · one file at a time'),label);panel.append(drop);
  const source=el('div','import-source'),paste=el('textarea','input');paste.rows=5;paste.placeholder='Term,Definition\nFemur,Thigh bone\n\nOr paste a Lumora share link…';
  source.append(field('Paste cards or share link',paste));
  const settings=el('div','import-options'),delimiter=el('select','input'),headers=el('select','input');
  for(const [v,t] of [['auto','Detect automatically'],['tab','Tab (TSV)'],['comma','Comma (CSV)'],['semicolon','Semicolon'],['pipe','Vertical bar']]){const o=el('option','',t);o.value=v;delimiter.append(o)}
  for(const [v,t] of [['auto','Detect automatically'],['yes','First row is a header'],['no','No header']]){const o=el('option','',t);o.value=v;headers.append(o)}
  settings.append(field('Column separator',delimiter),field('Header row',headers));source.append(settings);
  const parse=btn('Preview cards','btn primary'),clear=btn('Clear','btn ghost'),sourceActions=el('div','import-actions');sourceActions.append(parse,clear,el('span','muted','Quoted fields, including multiline definitions, are supported.'));source.append(sourceActions);panel.append(source);
  const status=el('p','import-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');panel.append(status);
  const preview=el('div','import-preview');preview.hidden=true;panel.append(preview);
  const setBusy=(v,text='')=>{busy=v;file.disabled=v;parse.disabled=v;clear.disabled=v;if(text)status.textContent=text;panel.setAttribute('aria-busy',String(v));};
  function showError(e){status.className='import-status import-error';status.textContent=e?.message||String(e||'Import failed');}
  function showStatus(text){status.className='import-status';status.textContent=text;}
  function analyses(){
   const out=[];let sharedSeen=append?new Set(existing.filter(c=>c.t&&c.d).map(c=>pairKey(c.t,c.d)+(c.atlas?JSON.stringify(c.atlas):'')+JSON.stringify(window.LumoraAnatavio?.chapters(c)||[]))):null;
   for(const set of decks){
    const seen=sharedSeen??new Set();
    out.push(set.cards.map(c=>{
     const issue=c.issue||(!c.t.trim()||!c.d.trim()?'Both fields are required':c.t.length>10000||c.d.length>30000?'A field exceeds the text limit':'');
     const key=pairKey(c.t,c.d)+(c.meta?.atlas?JSON.stringify(c.meta.atlas):'')+JSON.stringify(window.LumoraAnatavio?.chapters(c.meta)||[])+JSON.stringify(window.LumoraExam.cardMeta(c.meta)),duplicate=!issue&&seen.has(key);
     const include=!!c.wanted&&!issue&&(!skipDup||!duplicate);
     // Only included cards establish new duplicates; skipped rows never hide later valid rows.
     if(include)seen.add(key);
     return {issue,duplicate,include};
    }));
   }
   return out;
  }
  function selected(a=analyses()){
   return decks.map((s,i)=>({
    title:s.title.trim(),desc:s.desc.trim(),...s.meta,cards:s.cards.flatMap((c,j)=>a[i][j].include?[{t:c.t.trim(),d:c.d.trim(),...c.meta,...(c.image?{image:c.image}:{})}]:[]),allowEmpty:s.allowEmpty&&s.cards.length===0
   })).filter(s=>s.cards.length||(!append&&s.allowEmpty));
  }
  function showPreview(){
   preview.replaceChildren();preview.hidden=!decks.length;if(!decks.length)return;
   setIndex=Math.max(0,Math.min(setIndex,decks.length-1));const current=decks[setIndex],analysis=analyses();
   const top=el('div','import-preview-top'),title=el('h2','','Review before '+(append?'adding':'importing'));
   const select=el('select','input');decks.forEach((s,i)=>{const o=el('option','',s.title||'Untitled set');o.value=String(i);select.append(o)});select.value=String(setIndex);select.onchange=()=>{setIndex=+select.value;page=0;showPreview()};
   top.append(title);if(decks.length>1)top.append(field('Preview set',select));preview.append(top);
   if(!append){
    const ti=el('input','input'),desc=el('textarea','input');ti.value=current.title;ti.maxLength=500;desc.value=current.desc;desc.maxLength=5000;desc.rows=2;
    ti.oninput=()=>{current.title=ti.value;if(select.options[setIndex])select.options[setIndex].textContent=ti.value||'Untitled set';refresh()};
    desc.oninput=()=>{current.desc=desc.value;};const info=el('div','import-set-fields');info.append(field('Set title',ti),field('Description (optional)',desc));preview.append(info);
   }
   const filter=el('div','import-options'),dedup=el('input');dedup.type='checkbox';dedup.checked=skipDup;dedup.onchange=()=>{skipDup=dedup.checked;refresh()};
   const dl=el('label','import-check');dl.append(dedup,document.createTextNode(' Skip exact duplicate cards'));filter.append(dl);preview.append(filter);
   const summary=el('p','import-summary');summary.setAttribute('aria-live','polite');preview.append(summary);
   const table=el('div','import-rows'),maxPage=Math.max(0,Math.ceil(current.cards.length/PAGE)-1);page=Math.min(page,maxPage);
   const header=el('div','import-grid import-grid-header');header.append(el('span','','Use'),el('span','','Term'),el('span','','Definition'),el('span','','Status'));table.append(header);
   const displayed=[];
   current.cards.slice(page*PAGE,(page+1)*PAGE).forEach((c,k)=>{
    const index=page*PAGE+k,r=el('div','import-grid import-row'),pick=el('input');pick.type='checkbox';pick.setAttribute('aria-label','Use card '+c.line);
    const t=el('textarea','input'),d=el('textarea','input');t.rows=d.rows=2;t.value=c.t;d.value=c.d;t.setAttribute('aria-label','Term, row '+c.line);d.setAttribute('aria-label','Definition, row '+c.line);
    const issue=el('span','import-row-status');pick.onchange=()=>{c.wanted=pick.checked;refresh()};
    const update=()=>{c.t=t.value;c.d=d.value;c.issue='';refresh();};t.oninput=update;d.oninput=update;
    r.append(pick,t,d,issue);table.append(r);displayed.push({index,r,pick,issue});
   });
   if(!current.cards.length)table.append(el('p','muted','No card rows in this set.'));
   preview.append(table);
   const paging=el('div','import-pagination'),prev=btn('Previous','btn ghost'),next=btn('Next','btn ghost'),range=el('span','muted',current.cards.length?((page*PAGE+1)+'–'+Math.min((page+1)*PAGE,current.cards.length)+' of '+current.cards.length):'0 cards');
   prev.disabled=page<=0;next.disabled=page>=maxPage;prev.onclick=()=>{page--;showPreview()};next.onclick=()=>{page++;showPreview()};paging.append(prev,range,next);preview.append(paging);
   const buttons=el('div','import-actions'),all=btn('Select all','btn ghost'),none=btn('Unselect all','btn ghost'),confirm=btn(append?'Add to draft':'Import set','btn primary');
   all.onclick=()=>{decks.forEach(s=>s.cards.forEach(c=>c.wanted=true));refresh()};none.onclick=()=>{decks.forEach(s=>s.cards.forEach(c=>c.wanted=false));refresh()};buttons.append(all,none,confirm);preview.append(buttons);
   if(backup&&!append&&opts.onRestore){
    const restore=el('div','import-restore');restore.append(el('strong','','Full backup restore'),el('p','muted','Import above adds separate copies of the preview sets. Restore instead replaces all existing sets, study statistics, images and saved progress with the original backup. Preview edits do not change a full restore.'));
    const rb=btn('Restore complete backup','btn bad');rb.onclick=async()=>{if(busy)return;const chosenBackup=backup;if(!await window.LumoraConfirm.confirm('Replace all your existing data with this full backup? Export your current backup first.',{title:'Restore backup',accept:'Restore',danger:true}))return;if(closed||busy||backup!==chosenBackup)return;setBusy(true,'Restoring backup…');try{const ok=await opts.onRestore(backup);if(ok===false)throw Error('Could not restore this backup. Existing data was kept.')}catch(e){showError(e)}finally{if(!closed){setBusy(false);showPreview()}}};restore.append(rb);preview.append(restore);
   }
   confirm.onclick=async()=>{
    if(busy)return;const chosen=selected();if(!chosen.length||chosen.some(s=>!s.title))return;
    setBusy(true,append?'Adding to draft…':'Saving sets…');refresh();
    try{const ok=await opts.onCommit?.(chosen);if(ok===false)throw Error('Could not save your import. Your existing data was kept.');}
    catch(e){if(!closed)showError(e)}finally{if(!closed){setBusy(false);showPreview()}}
   };
   function refresh(){
    const a=analyses(),rows=a.flat(),chosen=selected(a),count=chosen.reduce((n,s)=>n+s.cards.length,0);
    const invalid=rows.filter(r=>r.issue).length,duplicates=rows.filter(r=>r.duplicate).length;
    summary.textContent=count+' selected · '+invalid+' invalid · '+duplicates+' duplicate'+(duplicates===1?'':'s')+(skipDup?' (skipped)':'');
    for(const {index,r,pick,issue} of displayed){const x=a[setIndex][index];pick.checked=x.include;pick.disabled=busy||!!x.issue||(skipDup&&x.duplicate);r.classList.toggle('import-invalid',!!x.issue);r.classList.toggle('import-duplicate',x.duplicate);issue.textContent='Row '+current.cards[index].line+' · '+(x.issue|| (x.duplicate?'Duplicate pair':x.include?'Ready':'Excluded'));}
    confirm.disabled=busy||!chosen.length||(!append&&chosen.some(s=>!s.title));if(busy)preview.querySelectorAll('input,textarea,select,button').forEach(n=>n.disabled=true);
    confirm.textContent=append?'Add '+count+' card'+(count===1?'':'s')+' to draft':'Import '+chosen.length+' set'+(chosen.length===1?'':'s')+' · '+count+' cards';
   }
   refresh();
  }
  async function parseSource(raw,name,token=''){
   const ticket=++version;setBusy(true,'Reading and validating cards…');showStatus('Reading and validating cards…');
   try{
    const max=/\.json$/i.test(name)||/^[\s\ufeff]*[\[{]/.test(raw)?MAX_JSON_BYTES:MAX_BYTES;
    if(!token&&(raw.length>max||new TextEncoder().encode(raw).length>max))throw Error('Text is too large. Split it into smaller imports.');
    let parsed;
    const shareToken=token||tokenFrom(raw),atlasLink=!token&&anatavioLinkFrom(raw);
    if(atlasLink){const tool=window.LumoraAnatavio;if(!tool?.readTransfer)throw Error('The Anatavio import tool is unavailable.');parsed=fromJson(await tool.readTransfer(atlasLink),'Anatavio set')}
    else if(shareToken)parsed=fromJson(await decodeToken(shareToken),'Shared set');
    else if(/\.json$/i.test(name)||/^[\s\ufeff]*[\[{]/.test(raw)){
     let json,valid=false;try{json=JSON.parse(raw.replace(/^\ufeff/,''));valid=true}catch(e){if(/\.json$/i.test(name))throw Error('Invalid JSON: '+e.message)}
     parsed=valid?fromJson(json,name):{decks:parseText(raw,name,delimiter.value,headers.value),backup:null};
    }else parsed={decks:parseText(raw,name,delimiter.value,headers.value),backup:null};
    if(closed||ticket!==version)return;
    if(!parsed.decks.length||(!parsed.backup&&!parsed.decks.some(s=>s.cards.length||s.allowEmpty)))throw Error('No cards found. Add one term and definition per line.');
    decks=parsed.decks;backup=parsed.backup;setIndex=0;page=0;setBusy(false);showStatus('Preview ready. Review the rows and confirm to save.');showPreview();
   }catch(e){if(!closed&&ticket===version){decks=[];backup=null;preview.hidden=true;preview.replaceChildren();setBusy(false);showError(e)}}
  }
  async function picked(files){
   if(busy)return;const f=files?.[0];if(!f)return;if(files.length>1){showError(Error('Choose one file at a time. JSON can contain multiple sets.'));return;}
   const ticket=++version;setBusy(true,'Reading '+f.name+'…');try{const contents=await readFile(f);if(closed||ticket!==version)return;rawFile=contents;filename=f.name;sourceKind='file';paste.value=contents.length<200000?contents:'';if(/\.tsv$/i.test(f.name))delimiter.value='tab';else delimiter.value='auto';setBusy(false);await parseSource(contents,f.name);}catch(e){if(!closed&&ticket===version){setBusy(false);showError(e)}}finally{file.value=''}
  }
  file.onchange=()=>picked(file.files);
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('import-drop-active');};
  drop.ondragleave=()=>drop.classList.remove('import-drop-active');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('import-drop-active');picked(e.dataTransfer?.files)};
  paste.oninput=()=>{sourceKind='paste';};
  parse.onclick=()=>{const text=sourceKind==='file'&&rawFile?rawFile:paste.value;if(!text.trim()){showError(Error('Choose a file or paste cards first.'));return}void parseSource(text,sourceKind==='file'?filename:'Pasted cards')};
  delimiter.onchange=headers.onchange=()=>{};
  clear.onclick=()=>{++version;decks=[];backup=null;sourceKind='';rawFile='';filename='';paste.value='';preview.replaceChildren();preview.hidden=true;showStatus('')};
  if(opts.token){sourceKind='share';paste.value='https://uselumora.pages.dev/#/import/'+opts.token;void parseSource('', 'Shared set',opts.token);}
  else if(opts.focusPaste)window.setTimeout(()=>paste.focus(),0);
  activeCleanup=()=>{closed=true;++version;host.replaceChildren();opts.onClose?.()};
  return ()=>unmount();
 }
 function open(opts){
  const modal=el('dialog','import-dialog');document.body.append(modal);
  const dismiss=()=>{unmount();};
  let onClose=()=>{try{modal.close()}catch{}modal.remove();};
  modal.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  mount(modal,{...opts,onCancel:dismiss,onClose,focusPaste:true,onCommit:async sets=>{const result=await opts.onCommit?.(sets);if(result!==false)dismiss();return result;}});
  if(!modal.open)modal.showModal();
 }
 window.LumoraImport={mount,open,unmount};
})();
