/* A quiet, self-contained ambient recommendation; all artwork is original SVG.
   Only the library route can show it. No user-data collection or third-party assets. */
(() => {
  'use strict';
  const KEY = 'lumora.anatavioPromo.dismissed.v2';
  const FIRST = 7000, INTERVAL = 120000, DURATION = 14000, IDLE = 900;
  let dismissed = false, mounted = null, priorFocus = null, timer = 0, lastAction = Date.now(), nextAt = Date.now() + FIRST, shownAt = 0, cursor = 0;
  try { dismissed = sessionStorage.getItem(KEY) === '1'; } catch {}
  if (dismissed) return;
  const variants = [
    { id: 'skeleton', title: 'Explore the skeleton', desc: 'See how bones fit together.', art: `<g class="ap-piece"><g class="ap-head"><path d="M56 16c-9 0-15 6-15 14 0 7 4 11 8 14l1 7h12l1-7c5-3 8-7 8-14 0-8-6-14-15-14Z"/></g><path d="M40 52 21 59 12 86M72 52l19 7 9 27M56 51v38M34 57Q18 73 35 89l21 8 21-8Q94 73 78 57M36 65q20 13 40 0M34 74q22 15 44 0M35 83q21 13 42 0M56 98l-19 6-5 14 12 10 12-10 12 10 12-10-5-14-19-6Z"/></g><g class="ap-accent"><circle cx="56" cy="73" r="4"/><path d="M56 51v38"/></g>` },
    { id: 'skull', title: 'Look inside the skull', desc: 'Find the landmarks of the head.', art: `<g class="ap-piece"><path d="M56 14C28 14 17 31 18 55c0 12 6 22 17 29l3 15 11 5v10h14v-10l11-5 3-15c11-7 17-17 17-29 1-24-10-41-38-41Z"/><path d="M25 51q31-13 62 0M39 61c-11-2-16 7-11 13 4 5 12 5 17 0 4-5 3-11-6-13ZM73 61c11-2 16 7 11 13-4 5-12 5-17 0-4-5-3-11 6-13ZM56 77l-6 10h12l-6-10ZM40 96h32M44 97v8m8-8v8m8-8v8m8-8v8M56 14v31"/></g><g class="ap-accent"><path d="M25 51q31-13 62 0"/><circle cx="56" cy="45" r="4"/></g>` },
    { id: 'heart', title: 'Follow the heartbeat', desc: 'Explore the heart in three dimensions.', art: `<g class="ap-piece"><path d="M58 107C38 95 18 71 20 53c1-13 12-24 25-22 8 1 11 5 13 10 5-10 14-14 23-11 15 4 20 18 15 33-5 18-21 34-38 44Z"/><path d="M57 42c-3-18 2-31 13-33 11-2 20 5 19 14l-2 7M43 32l-2-17h11l1 20M73 30V17h10M55 48q-7 20 3 35l4 15M58 56q15 6 23 0M59 72l18 11M52 62l-16 13"/></g><g class="ap-accent"><path d="M30 65h10l5-12 8 26 6-14h12"/><circle cx="57" cy="42" r="3.5"/></g>` },
    { id: 'lungs', title: 'Breathe in anatomy', desc: 'Explore the lungs and airways.', art: `<g class="ap-piece"><g class="ap-lung ap-lung-left"><path d="M49 34C39 23 25 36 18 51 9 72 8 96 24 105c9 5 21 3 29-8V43"/><path d="M56 44 39 61 24 71m15-10-1 25"/><path class="ap-airway" d="M56 44 39 61"/></g><g class="ap-lung ap-lung-right"><path d="M63 34c10-11 24 2 31 17 9 21 10 45-6 54-9 5-21 3-29-8V43"/><path d="M56 44 73 61 88 71m-15-10 1 25"/><path class="ap-airway" d="M56 44 73 61"/></g><path d="M56 14v30M50 16h12m-12 7h12m-12 7h12"/><path class="ap-diaphragm" fill="none" d="M9 112q47-20 94 0"/></g><g class="ap-accent"><path d="M56 14v30"/><circle cx="56" cy="44" r="3.5"/></g>` },
    { id: 'spine', title: 'Explore the vertebral column', desc: 'Travel from the neck to the lower back.', art: `<g class="ap-piece"><path d="M59 10Q40 31 56 50t-2 36q-10 16 5 37M46 15l21-2 1 9-22 3Zm-5 14 22-3 2 10-22 3ZM44 43l24-1 1 10-24 1ZM49 56l25 3-2 10-25-3ZM46 70l27 4-2 10-27-4ZM39 86l28 3-2 10-27-3ZM39 103l28-1 1 11-28 1Zm2 14 15 12 14-14"/><path d="M42 20l-9-3M40 34l-9-3M44 48l-9-3M49 61l-9-3M45 75l-9-3M39 91l-9-3"/></g><g class="ap-accent"><path d="M46 70l27 4-2 10-27-4Z"/><circle cx="58" cy="77" r="3"/></g>` },
    { id: 'shoulder', title: 'See the shoulder move', desc: 'Discover the shoulder girdle and joint.', art: `<g class="ap-piece"><path d="M18 29 44 20 82 25l9 5-9 8-37-4-27-1Z"/><path d="M39 36 19 48l11 48 41-15 8-29-16-16-24 0Z"/><path d="M32 54 72 54M61 40l20 9"/><g class="ap-humerus"><path d="M78 52c10-13 24-5 25 7 1 9-4 15-12 16l2 36-9 8-6-42c-8-4-9-16 0-25Z"/><path d="M83 76 88 93"/></g></g><g class="ap-accent"><circle cx="82" cy="64" r="12"/><path d="M82 34v-9"/></g>` },
    { id: 'arm', title: 'Explore arm muscles', desc: 'Understand the elbow and forearm.', art: `<g class="ap-piece"><path d="M42 12q-10 1-11 11l1 45-7 15 13 8 13-9-5-15 7-43q-1-11-11-12Z"/><g class="ap-forearm"><path d="M33 88l-5 31 9 7 7-35m4-1 8 36 10-3-6-38"/><path d="M45 84l12-1"/></g><path class="ap-biceps" d="M46 24l9 5 15 28q4 12-12 20l-9-8 7-12-10-33Z"/><path d="M45 23q18 9 28 31"/></g><g class="ap-accent"><path d="M46 24l9 5 15 28q4 12-12 20l-9-8 7-12-10-33Z"/><circle cx="41" cy="82" r="6"/></g>` },
    { id: 'hand', title: 'Discover the hand', desc: 'Recognise bones, fingers and joints.', art: `<g class="ap-piece"><path d="M47 125V95l-7-11-14-14-11-13q-4-8 2-11 5-2 9 4l16 16V35q0-7 6-7 5 0 5 7v25-40q0-7 6-7 6 0 6 7v40-34q0-7 6-7 6 0 6 7v42-22q0-6 6-6 6 0 6 6v36l-9 16v27Z"/><path d="M46 95l10-17 6 20 10-16 10 13M51 40v10m13-23v10m12-4v10m12 11v9M53 62l5 13m7-13 2 14m11-8-5 9"/></g><g class="ap-accent"><path d="M46 95l10-17 6 20 10-16 10 13"/><circle cx="56" cy="78" r="3"/></g>` },
    { id: 'pelvis', title: 'Explore the pelvis', desc: 'See the connections between spine and hip.', art: `<g class="ap-piece"><path d="M56 34 44 27 38 11 16 17 10 39 14 65 29 74 31 90 44 108l12-11 12 11 13-18 2-16 15-9 4-26-6-22-22-6-6 16-12 7Z"/><path d="M56 34 43 54 48 78l8 9 8-9 5-24-13-20Zm-37 5q-5 26 12 26 13 0 9-18-8-13-21-8Zm74 0q5 26-12 26-13 0-9-18 8-13 21-8ZM28 81q0-13 12-8t7 24q-15 5-19-16Zm56 0q0-13-12-8t-7 24q15 5 19-16Z"/></g><g class="ap-accent"><circle class="ap-hip-left" cx="28" cy="66" r="8"/><circle class="ap-hip-right" cx="84" cy="66" r="8"/></g>` },
    { id: 'knee', title: 'Understand the knee', desc: 'Inspect the bones and joint surfaces.', art: `<g class="ap-piece"><path d="M32 11h20l-1 40q16 12 12 21-4 12-20 5-15 7-21-5-4-9 10-21V11Z"/><path d="M24 74q19-7 38 0"/><g class="ap-shin"><path d="M26 89q17-12 35 0l-4 17-4 19H31l-2-18-3-18ZM70 88q8-10 15-2l-3 40H70l3-24-3-14Z"/><path d="M26 86q17-7 35 0"/></g><path d="M50 75l-15 16m0-16 15 16"/></g><g class="ap-accent"><path d="M50 75 35 91"/><circle cx="43" cy="83" r="11"/></g>` },
    { id: 'foot', title: 'Find the bones of the foot', desc: 'Explore the foot and ankle.', art: `<g class="ap-piece"><path d="M38 14h18l1 49 9 7-27-4 1-7-2-45Z"/><path d="M57 14h10l-2 47"/><g class="ap-foot"><path d="M39 66 64 70l15 1 20 8 5 12-9 10-17 5-23 5-24 13H14l-5-13 8-20 16-14 6-11Z"/><path d="M39 66 64 72 51 89 27 94 18 110m33-21 26 9 17-8m-43-1 8 18m10-21 12 9m-42-9-5 15"/><g class="ap-accent"><path d="M39 66 64 72 51 89 27 94"/><circle cx="51" cy="89" r="4"/></g></g></g>` },
    { id: 'nerves', title: 'Discover the nervous system', desc: 'Trace structures from brain to spinal cord.', art: `<g class="ap-piece"><path d="M56 19q-12-12-26 0-16-1-20 17-8 17 5 28 1 18 20 20 12 9 21-3 9 12 21 3 19-2 20-20 13-11 5-28-4-18-20-17-14-12-26 0ZM56 21v60M25 27q-13 11 1 21-11 10 2 23m16-47q-8 11 1 20-10 9 0 26m41-43q13 11-1 21 11 10-2 23m-16-47q8 11-1 20 10 9 0 26M48 87v14l8 23 8-23V87"/></g><g class="ap-accent"><path d="M56 81v43M56 104l-18 10m18-10 18 10"/><path class="ap-impulse" d="M56 81v43M56 104l-18 10m18-10 18 10"/><circle cx="56" cy="104" r="4"/></g>` }
  ];
  try { cursor = Number(sessionStorage.getItem('lumora.anatavioPromo.next.v1')) || 0; } catch {}
  const translate = (str) => {
    try { return typeof window.LumoraI18n?.t === 'function' ? window.LumoraI18n.t(str) || str : str; } catch { return str; }
  };
  const eligible = () => {
    if (dismissed || document.hidden || !['', '#', '#/', '#/sets', '#/home'].includes(location.hash)) return false;
    if (!document.querySelector('#app.simple-home .simple-sets, #app.lumora-landing')) return false;
    if (document.querySelector('dialog[open], [aria-modal="true"], .course-chapter-dialog, .auth:not(.out), .auth-overlay, .modal-backdrop, .modal-overlay, .folder-share-dialog')) return false;
    const active = document.activeElement;
    if (active && !mounted?.contains(active) && active.matches('input,textarea,select,[contenteditable=true]')) return false;
    return true;
  };
  const hide = () => {
    if (!mounted) return;
    mounted.remove();
    mounted = null;
  };
  const suppress = () => {
    dismissed = true;
    try { sessionStorage.setItem(KEY, '1'); } catch {}
    clearTimeout(timer);
    const hadFocus = mounted?.contains(document.activeElement);
    hide();
    if (hadFocus && priorFocus?.isConnected && priorFocus !== document.body) priorFocus.focus({ preventScroll: true });
    window.removeEventListener('hashchange', route);
    window.removeEventListener('lumora-language-change',route);
    document.removeEventListener('visibilitychange', route);
    document.removeEventListener('focusin', onFocus);
    window.removeEventListener('scroll', onActivity);
    document.removeEventListener('pointerdown', onActivity);
    document.removeEventListener('keydown', onActivity);
  };
  const make = (tag, cls, value) => {
    const n = document.createElement(tag); if (cls) n.className = cls;
    if (value) n.textContent = translate(value);
    return n;
  };
  const show = () => {
    const v = variants[((Math.floor(cursor) % variants.length) + variants.length) % variants.length];
    cursor = (cursor + 1) % variants.length;
    try { sessionStorage.setItem('lumora.anatavioPromo.next.v1', String(cursor)); } catch {}
    const wrap = make('aside', 'anatavio-promo');
    wrap.dataset.variant = v.id;
    wrap.setAttribute('aria-label', translate('From Anatavio'));
    const art = make('div', 'ap-art');
    art.setAttribute('aria-hidden', 'true');
    // Trusted static paths only, no user or URL input.
    art.innerHTML = `<svg viewBox="0 0 112 138" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><g class="ap-structure">${v.art}</g></svg>`;
    const content = make('div', 'ap-content');
    content.append(make('p','ap-brand','ANATAVIO · 3D ATLAS'), make('strong','ap-title',v.title), make('p','ap-desc',v.desc));
    const links = make('div','ap-links');
    const atlas = make('a','ap-link ap-primary','Open Anatavio');
    atlas.href = 'https://pwndatomic.github.io/anatavio/app/'; atlas.target = '_blank'; atlas.rel = 'noopener noreferrer';
    const quiz = make('a','ap-link','3D atlas quiz'); quiz.href = '#/atlas-quiz';
    links.append(atlas, quiz); content.append(links);
    const close = make('button','ap-close','×'); close.type = 'button';
    close.setAttribute('aria-label',translate('Dismiss Anatavio suggestions for this session'));
    close.title = translate('Dismiss for this session');
    close.addEventListener('click', suppress);
    wrap.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); suppress(); } });
    wrap.append(art, content, close);
    priorFocus = document.activeElement;
    document.body.append(wrap); mounted = wrap; shownAt = Date.now(); nextAt = shownAt + INTERVAL;
  };
  const onActivity = e => {
    if (mounted?.contains(e.target) || (e.type === 'keydown' && e.key === 'Tab')) return;
    lastAction = Date.now();
    // Scrolling and ordinary clicks should not make a promo vanish before it can be seen.
    // Route changes, modal dialogs, and text-entry focus still hide it.
  };
  const onFocus = () => { if (mounted && !eligible()) hide(); };
  const schedule = (ms = 1000) => {
    clearTimeout(timer); if (!dismissed && !document.hidden && ['', '#', '#/', '#/sets', '#/home'].includes(location.hash)) timer = setTimeout(tick, ms);
  };
  const tick = () => {
    if (dismissed || document.hidden) { hide(); return; }
    const now = Date.now();
    if (mounted) {
      // Do not disappear under a keyboard user or someone exploring the banner.
      const interacting = mounted.contains(document.activeElement) || mounted.matches(':hover');
      if (!eligible() || (now - shownAt >= DURATION && !interacting)) hide();
    }
    if (!mounted && eligible() && now >= nextAt && now - lastAction >= IDLE) show();
    schedule(mounted ? 750 : Math.max(1000, Math.min(15000, nextAt - now)));
  };
  function route() {
    hide();
    clearTimeout(timer);
    lastAction = Date.now();
    if (!dismissed && !document.hidden && ['', '#', '#/', '#/sets', '#/home'].includes(location.hash)) {
      nextAt = Math.max(nextAt, lastAction + FIRST);
      schedule(Math.max(1000, Math.min(15000, nextAt - Date.now())));
    }
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('lumora-language-change',route);
  document.addEventListener('visibilitychange', route);
  document.addEventListener('focusin', onFocus);
  window.addEventListener('scroll', onActivity, { passive: true });
  document.addEventListener('pointerdown', onActivity, { passive: true });
  document.addEventListener('keydown', onActivity);
  route();
})();
