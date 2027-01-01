/* Lumora confirmations: asynchronous user decisions, never browser-owned popups. */
(()=>{
 let active=null,translator=null;
 const tr=(text,values={})=>{let translated=text;try{const fn=translator||window.LumoraI18n?.t?.bind(window.LumoraI18n);translated=fn?.(text,values)||text}catch{}return String(translated).replace(/\{(\w+)\}/g,(m,k)=>Object.hasOwn(values,k)?String(values[k]):m)};
 function confirm(message,{title='Confirm action',accept='Confirm',cancel='Cancel',danger=false,values={}}={}){
  // Ignore a second request until the first resolves, rather than authorize two tasks.
  if(active)return Promise.resolve(false);
  return new Promise(resolve=>{
   const focusBefore=document.activeElement,dlg=document.createElement('dialog');dlg.className='lumora-confirm';dlg.setAttribute('role','alertdialog');dlg.setAttribute('aria-modal','true');dlg.setAttribute('aria-labelledby','lumora-confirm-title');dlg.setAttribute('aria-describedby','lumora-confirm-message');
   const head=document.createElement('h2');head.id='lumora-confirm-title';head.textContent=tr(title,values);
   const desc=document.createElement('p');desc.id='lumora-confirm-message';desc.textContent=tr(message,values);
   const actions=document.createElement('div');actions.className='lumora-confirm-actions';
   const no=document.createElement('button');no.type='button';no.className='btn';no.textContent=tr(cancel,values);
   const yes=document.createElement('button');yes.type='button';yes.className='btn '+(danger?'lumora-confirm-danger':'primary');yes.textContent=tr(accept,values);
   actions.append(no,yes);dlg.append(head,desc,actions);document.body.append(dlg);
   let done=false;const finish=decision=>{if(done)return;done=true;active=null;window.removeEventListener('hashchange',navigation);if(dlg.open)dlg.close();dlg.remove();if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});resolve(decision)};
   const navigation=()=>finish(false);active={cancel:navigation};window.addEventListener('hashchange',navigation);
   no.onclick=()=>finish(false);yes.onclick=()=>finish(true);dlg.addEventListener('cancel',e=>{e.preventDefault();finish(false)});dlg.addEventListener('close',()=>finish(false));
   // Native dialog semantics provide top-layer stacking (even above other dialogs)
   // and block interaction with underlying controls. Escape always cancels.
   try{dlg.showModal();no.focus({preventScroll:true})}catch{finish(false)}
  });
 }
 window.LumoraConfirm={confirm,setTranslator:fn=>{translator=typeof fn==='function'?fn:null},cancel:()=>active?.cancel()};
})();
