(() => {
  const config = window.LUMORA_AUTH || {};
  const button = document.getElementById('account');
  const dialog = document.getElementById('account-dialog');
  const status = document.getElementById('account-status');
  const form = document.getElementById('account-form');
  const signout = document.getElementById('account-signout');
  let client;
  let user = null;
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url || '') && !!config.publishableKey;
  function render() {
    button.textContent = user ? 'Account' : 'Sign in';
    form.hidden = !!user || !configured;
    signout.hidden = !user;
    status.textContent = user ? `Signed in as ${user.email}. Study data stays on this device.` : configured ? 'Receive a sign-in link by email. Study data stays on this device.' : 'Account sign-in is not configured yet. You can continue studying without an account.';
  }
  async function init() {
    if (!configured) { render(); return; }
    try {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
      client = createClient(config.url, config.publishableKey);
      const result = await client.auth.getSession();
      if (result.error) throw result.error;
      user = result.data.session?.user || null;
      client.auth.onAuthStateChange((_event, session) => { user = session?.user || null; render(); });
      render();
    } catch { status.textContent = 'Sign-in service unavailable. Your local cards remain available.'; }
  }
  button.addEventListener('click', () => { render(); if (!dialog.open) dialog.showModal(); });
  document.getElementById('account-close').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!client) { status.textContent = 'Sign-in service is unavailable. Try again online.'; return; }
    const submit = form.querySelector('button');
    submit.disabled = true;
    try {
      const email = document.getElementById('account-email').value.trim();
      const result = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: new URL('./', document.baseURI).href } });
      if (result.error) throw result.error;
      status.textContent = 'Check your email for the sign-in link.';
    } catch { status.textContent = 'Could not send the link. Try again later.'; }
    finally { submit.disabled = false; }
  });
  signout.addEventListener('click', async () => {
    try { const result = await client.auth.signOut(); if (result.error) throw result.error; user = null; render(); }
    catch { status.textContent = 'Could not sign out. Try again online.'; }
  });
  render();
  void init();
})();
