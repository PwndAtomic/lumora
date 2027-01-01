/* Account settings uses the signed-in account bridge in auth.js.
 * No password leaves this UI except through the existing credential derivation path.
 */
(()=>{
 const $=(s,e=document)=>e.querySelector(s);
 function mount(app,{label,guest,online,changePassword,onSignIn}){
  app.className='simple-home account-settings';
  if(guest){
   app.innerHTML='<a class="back" href="#/">← Back to sets</a><section class="empty-sets"><h2>Account settings</h2><p class="muted">Sign in to manage your account and keep your progress.</p><button class="btn primary" type="button" data-sign-in>Sign in</button></section>';
   $('[data-sign-in]',app).onclick=onSignIn;return
  }
  app.innerHTML=`<a class="back" href="#/">← Back to sets</a>
   <div class="simple-hero"><div><h1>Account settings</h1><p class="muted">Manage the password for your Lumora account.</p></div></div>
   <section class="account-settings-card" aria-labelledby="account-identity-title">
    <h2 id="account-identity-title">Your account</h2>
    <div class="account-profile"><span class="avatar" aria-hidden="true"></span><div><b data-account-name></b><small class="muted">${online?'Online account':'Device-only account'}</small></div></div>
    <hr>
    <h2>Change password</h2>
    <p class="muted">Use your current password and choose a new one. ${online?'Other signed-in devices will be signed out. You stay signed in here.':'Your saved flashcards and study progress remain on this device.'}</p>
    <form class="account-password-form">
     <input type="text" name="username" autocomplete="username" hidden readonly>
     <label>Current password<input class="input" type="password" name="current" autocomplete="current-password" maxlength="256" required></label>
     <label>New password<input class="input" type="password" name="new" autocomplete="new-password" minlength="8" maxlength="256" required aria-describedby="account-password-hint"></label>
     <small id="account-password-hint" class="muted">At least 8 characters.</small>
     <label>Confirm new password<input class="input" type="password" name="confirm" autocomplete="new-password" minlength="8" maxlength="256" required></label>
     <p class="account-password-message" role="status" aria-live="polite"></p>
     <button class="btn primary" type="submit">Change password</button>
    </form>
   </section>`;
  $('[data-account-name]',app).textContent=label;
  $('.account-profile .avatar',app).textContent=label.slice(0,1).toUpperCase();
  const form=$('form',app),current=form.elements.namedItem('current'),next=form.elements.namedItem('new'),confirmation=form.elements.namedItem('confirm'),submit=$('[type=submit]',form),message=$('.account-password-message',form);
  form.elements.namedItem('username').value=label;
  const show=(text,ok=false)=>{message.textContent=text;message.classList.toggle('success',ok)};
  form.onsubmit=async e=>{
   e.preventDefault();show('');
   if(next.value.length<8||next.value.length>256){show('Use a new password of 8–256 characters');return}
   if(next.value!==confirmation.value){show('New passwords do not match');return}
   if(next.value===current.value){show('Choose a different new password');return}
   const previousPassword=current.value,newPassword=next.value;submit.disabled=true;submit.textContent='Saving…';
   try{await changePassword(previousPassword,newPassword);form.reset();form.elements.namedItem('username').value=label;show(online?'Password changed. Other devices have been signed out.':'Password changed.',true)}
   catch(error){show(error?.message||'Could not change your password. Please try again.')}
   finally{submit.disabled=false;submit.textContent='Change password'}
  }
 }
 window.LumoraAccountSettings={mount};
})();
