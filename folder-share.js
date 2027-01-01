/* Revocable unlisted content snapshots. No review data is shared. */
(()=>{
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const btn=(text,primary=false)=>{const b=el('button','btn'+(primary?' primary':''),text);b.type='button';return b};
 const base='https://uselumora.pages.dev/#/folder/';
 const payload=(sets,title,db)=>({title,sets:sets.map(s=>{
  const atlasSource=window.LumoraAnatavio?.setMeta(s.atlasSource);
  return {title:s.title,desc:s.desc||'',folder:title,...(atlasSource?{atlasSource}:{}),...(s.courseMetaVersion?{courseMetaVersion:s.courseMetaVersion}:{}),...(s.courseLevel?{courseLevel:s.courseLevel}:{}),cards:s.cards.map(c=>{
   const atlas=window.LumoraAnatavio?.cardMeta(c.atlas),image=db.imgs?.[c.id];
   return {t:c.t,d:c.d,...window.LumoraExam.cardMeta(c),...(window.LumoraAnatavio?.chapterMeta(c)||{}),...(window.LumoraAnatavio?.studyMeta(c)||{}),...(atlas?{atlas}:{}),...(validCardImage(image)?{image}:{})}
  })};
 })});
 function open(db,save,refresh,toast){
  const cloud=window.LumoraCloud,id=window.LumoraAccount?.cloudId;
  if(!id){toast('Sign in to a cloud account to make a shareable folder.');window.LumoraAccount?.open();return}
  if(!db.sets.length){toast('Create or import a set first');return}
  document.querySelector('.folder-share-dialog')?.remove();
  const d=el('dialog','folder-share-dialog'),body=el('div','folder-share-body'),header=el('div','folder-share-head'),close=btn('Close');
  header.append(el('h2','', 'Share a folder'),close);close.onclick=()=>d.close();
  body.append(header,el('p','muted','Choose the sets to include. Anyone with the link can import a copy; your personal progress and account details are not shared.'));
  const label=el('label','folder-share-name','Folder name'),name=el('input','input');name.maxLength=80;name.value=window._folder||'';name.placeholder='e.g. January exams';label.append(name);body.append(label);
  const controls=el('div','folder-share-actions'),all=btn('Select all'),none=btn('Clear selection');controls.append(all,none);body.append(controls);
  const list=el('div','folder-share-list'),checks=[];
  for(const s of db.sets){
   const row=el('label','folder-share-row'),check=el('input');check.type='checkbox';check.checked=window._folder?s.folder===window._folder:false;
   const details=el('span');details.append(el('strong','',s.title),el('small','muted',s.cards.length+' cards'+(s.folder?' · '+s.folder:'')));row.append(check,details);list.append(row);checks.push({check,s});
  }
  body.append(list);
  const move=el('label','folder-share-row'),organise=el('input');organise.type='checkbox';move.append(organise,el('span','','Also organize the selected sets in this folder in my library'));body.append(move);
  const status=el('p','folder-share-status'),create=btn('Create share link',true),result=el('div','folder-share-result'),manage=el('div','folder-share-manage');
  status.setAttribute('role','status');body.append(create,status,result,manage);
  let busy=false;
  const update=()=>{const selected=checks.filter(x=>x.check.checked);create.disabled=busy||!name.value.trim()||!selected.length||selected.length>30;create.textContent='Create share link ('+selected.length+' sets)'};
  all.onclick=()=>{checks.forEach(x=>x.check.checked=true);update()};none.onclick=()=>{checks.forEach(x=>x.check.checked=false);update()};name.oninput=update;checks.forEach(x=>x.check.onchange=update);
  function showLink(link,host){
   host.replaceChildren();const input=el('input','input');input.readOnly=true;input.value=link;input.setAttribute('aria-label','Share link');input.onclick=()=>input.select();
   const copy=btn('Copy link',true);copy.onclick=async()=>{try{await navigator.clipboard.writeText(link);toast('Link copied')}catch{input.select();toast('Select and copy the link')}};
   const open=el('a','btn','Open link');open.href=link;open.target='_blank';open.rel='noopener';host.append(input,copy,open);
  }
  async function manageLinks(){
   try{
    const r=await cloud.folderList(id);if(!d.isConnected)return;manage.replaceChildren(el('h3','','Your shared links'));
    for(const f of r.folders||[]){
     const row=el('div','folder-share-actions'),a=el('a','btn',f.title);a.href=base+f.id;a.target='_blank';a.rel='noopener';const copy=btn('Copy link'),revoke=btn('Revoke');
     copy.onclick=async()=>{try{await navigator.clipboard.writeText(base+f.id);toast('Link copied')}catch{showLink(base+f.id,result)}};
     revoke.onclick=async()=>{if(!confirm('Revoke this link? Copies already imported by others remain.'))return;revoke.disabled=true;try{await cloud.folderRevoke(id,f.id);await manageLinks();toast('Link revoked')}catch(e){status.textContent=e.message;revoke.disabled=false}};
     row.append(a,copy,revoke);manage.append(row)
    }
   }catch(e){manage.textContent=e.message||'Existing links unavailable'}
  }
  create.onclick=async()=>{
   if(busy)return;const title=name.value.trim(),sets=checks.filter(x=>x.check.checked).map(x=>x.s);if(!title||!sets.length)return;
   busy=true;update();status.textContent='Creating an unlisted link…';result.replaceChildren();
   try{
    const data=await cloud.folderCreate(id,payload(sets,title,db));
    if(!/^[a-f0-9]{48}$/.test(data?.id))throw Error('Share link unavailable');
    if(organise.checked){
     const old=sets.map(s=>s.folder);sets.forEach(s=>s.folder=title);
     if(!save()){sets.forEach((s,i)=>s.folder=old[i]);status.textContent='Link created; local folder could not be organized.'}
     else{window._folder=title;refresh();status.textContent=data.sets+' sets · '+data.count+' cards · link ready'}
    }else status.textContent=data.sets+' sets · '+data.count+' cards · link ready';
    showLink(base+data.id,result);void manageLinks();
   }catch(e){status.textContent=e.message||'Could not create link'}
   finally{busy=false;update()}
  };
  d.append(body);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();update();void manageLinks();
 }
 async function mount(host,shareId,importSets){
  host.className='simple-home folder-shared';host.replaceChildren();
  const hero=el('section','simple-hero'),box=el('div');box.append(el('h1','','Shared study folder'),el('p','muted','Loading sets…'));hero.append(box);host.append(hero);
  const back=el('a','btn','Your library');back.href='#/sets';hero.append(back);
  try{
   if(!/^[a-f0-9]{48}$/.test(shareId))throw Error('Invalid folder link.');
   const data=await window.LumoraCloud.folderRead(shareId);
   if(location.hash!=='#/folder/'+shareId)return;
   if(!data||typeof data.title!=='string'||!Array.isArray(data.sets)||!data.sets.length)throw Error('This shared folder is empty.');
   box.replaceChildren(el('h1','',data.title),el('p','muted',data.sets.length+' sets · '+data.count+' flashcards. Import to study on your device.'));
   const description=el('p','muted','Flashcards, quiz questions, chapter structure and available visuals are included. Your own progress will be separate.');
   const list=el('div','folder-share-list'),checked=[];
   data.sets.forEach(s=>{const row=el('label','folder-share-row'),check=el('input');check.type='checkbox';check.checked=true;const details=el('span');details.append(el('strong','',s.title),el('small','muted',s.cards.length+' cards'+(s.atlasSource?' · Interactive 3D atlas':'')));row.append(check,details);list.append(row);checked.push({check,s})});
   const add=btn('Import all sets',true),status=el('p','folder-share-status');status.setAttribute('role','status');
   const update=()=>{const n=checked.filter(x=>x.check.checked).length;add.disabled=!n;add.textContent=n===checked.length?'Import all '+n+' sets':'Import '+n+' selected sets'};
   checked.forEach(x=>x.check.onchange=update);
   add.onclick=()=>{add.disabled=true;try{const selected=checked.filter(x=>x.check.checked).map(x=>x.s);if(importSets(selected)===false)throw Error('Could not save your sets.');window._folder=data.title;window._q='';if(selected.length>1)location.hash='#/sets'}catch(e){status.textContent=e.message;update()}};
   host.append(description,list,add,status);update();
  }catch(e){if(location.hash==='#/folder/'+shareId)box.replaceChildren(el('h1','','Folder unavailable'),el('p','muted',e.message||'Could not load folder.'))}
 }
 window.LumoraFolderShare={open,mount};
})();
