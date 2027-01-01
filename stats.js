// Anonymous statistics for Lumora, only on https://uselumora.pages.dev (the numbers go to the statistics service and are counted apart from Anatavio).
// What is sent: a random code that only exists in memory for this visit, and coarse classes (browser, system, screen width class, installed or in the browser, theme, language, where the visitor came from),
// whether the person is active (clicked, tapped, scrolled or typed in the last minute) and counts of which screens were opened (the part of the address after #/, letters only).
// Never: names, e-mail addresses, the text of cards or sets, notes, or anything that a person types.
// Nothing is sent before a one-time notice has been shown. The notice has a "Do not share" button; the switch stays in the footer ("Statistics: on/off"). Choice is kept in localStorage (lumora.stats: 1 = on, 0 = off).
(function () {
  'use strict';
  if (location.hostname !== 'uselumora.pages.dev') return;
  var URL_ = 'https://osteoatlas-stats.pwndatomic.workers.dev/ping';
  var VERSION = '1.0';
  var K = 'lumora.stats', KN = 'lumora.stats.notice', BEAT = 30000, ACTIVE = 60000;
  var read = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var write = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage not available */ } };
  if (read('lumora.owner') === '1') return;
  var nl = /^nl/i.test(navigator.language || '');
  var T = function (a, b) { return nl ? a : b; };

  var sid = '', timer = 0, started = false, lastInput = Date.now(), bound = false, ev = {}, lastScreen = '';
  var enabled = function () { return read(K) === '1'; };
  function bind() {
    if (bound) return; bound = true;
    var mark = function () { lastInput = Date.now(); };
    ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (n) { window.addEventListener(n, mark, { passive: true, capture: true }); });
  }
  var active = function () { return document.visibilityState === 'visible' && Date.now() - lastInput < ACTIVE; };
  function code() { var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function track(name) { if (!started || !/^[a-z0-9_]{2,40}$/.test(name)) return; if (name in ev || Object.keys(ev).length < 40) ev[name] = (ev[name] || 0) + 1; }
  function screenName() {
    var h = (location.hash || '').replace(/^#\/?/, '').split(/[/?]/)[0].toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 28);
    return h.length >= 2 ? 'scr_' + h : '';
  }
  function onRoute() { var s = screenName(); if (s && s !== lastScreen) { lastScreen = s; track(s); } }
  function referrer() {
    var rf = document.referrer; if (!rf) return 'direct';
    try {
      var h = new URL(rf).hostname.replace(/^www\./, '');
      if (h === location.hostname) return 'direct';
      if (h === 'github.com' || /\.github\.io$/.test(h)) return 'github';
      if (/(^|\.)google\./.test(h)) return 'google';
      if (/(^|\.)bing\./.test(h)) return 'bing';
      if (/duckduckgo\./.test(h)) return 'duckduckgo';
      if (/(facebook|instagram|twitter|(^|\.)x\.com|t\.co|reddit|whatsapp|telegram|linkedin|tiktok|youtube|discord|snapchat)/.test(h)) return 'social';
      return 'other';
    } catch (e) { return 'other'; }
  }
  function classes() {
    var o = {};
    try {
      var ua = navigator.userAgent || '';
      o.browser = /Edg\//.test(ua) ? 'edge' : /OPR\/|Opera/.test(ua) ? 'opera' : /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Chrome|CriOS/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other';
      o.os = /Windows/.test(ua) ? 'windows' : /Android/.test(ua) ? 'android' : (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) ? 'ios' : /Mac OS X|Macintosh/.test(ua) ? 'macos' : /Linux|X11/.test(ua) ? 'linux' : 'other';
      var w = window.innerWidth; o.viewport = w < 480 ? 'xs' : w < 768 ? 'sm' : w < 1100 ? 'md' : w < 1600 ? 'lg' : 'xl';
      o.mode = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true ? 'installed' : 'browser';
      o.touch = navigator.maxTouchPoints > 0 ? 'yes' : 'no';
      o.scheme = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      o.ref = referrer();
      var off = -new Date().getTimezoneOffset() / 60;
      o.tz = 'z' + (off < 0 ? 'm' : 'p') + Math.abs(Math.trunc(off)) + (Math.abs(off % 1) >= 0.25 ? 'h' : '');
    } catch (e) { /* the classes are optional */ }
    return o;
  }
  function device() { try { if (!window.matchMedia('(pointer: coarse)').matches) return 'desktop'; return Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet'; } catch (e) { return 'desktop'; } }
  function theme() { var t = document.documentElement.getAttribute('data-theme'); if (t === 'light' || t === 'dark') return t; return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; }
  function send(first) {
    if (!sid) sid = code();
    var pending = Object.keys(ev).length ? { ev: ev } : {};
    var body = Object.assign({ sid: sid, first: first, act: active(), platform: 'web', device: device(), theme: theme(), lang: (nl ? 'nl' : (document.documentElement.lang || navigator.language || 'en').slice(0, 2).toLowerCase()), version: VERSION }, first ? classes() : {}, pending);
    ev = {};
    try { fetch(URL_, { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) }).catch(function () { /* no connection */ }); } catch (e) { /* blocked */ }
  }
  function start() {
    if (started || !enabled()) return;
    started = true; bind(); send(true); onRoute();
    timer = window.setInterval(function () { if (document.visibilityState === 'visible') send(false); }, BEAT);
  }
  function stop() { if (timer) { window.clearInterval(timer); timer = 0; } started = false; sid = ''; ev = {}; }
  function set(on) { write(K, on ? '1' : '0'); if (on) start(); else stop(); label(); }

  function label() { var a = document.getElementById('lumora-stats-toggle'); if (a) a.textContent = T('Statistieken: ', 'Statistics: ') + (enabled() ? T('aan', 'on') : T('uit', 'off')); }
  function footerToggle() {
    var f = document.querySelector('.public-study-footer');
    if (!f || document.getElementById('lumora-stats-toggle')) return;
    var a = document.createElement('a'); a.id = 'lumora-stats-toggle'; a.href = '#'; a.setAttribute('role', 'button');
    a.addEventListener('click', function (e) { e.preventDefault(); set(!enabled()); });
    f.appendChild(a); label();
  }
  function notice() {
    if (read(KN) === '1' || document.querySelector('.lumora-stats-note')) return;
    write(KN, '1');
    var box = document.createElement('div'); box.className = 'lumora-stats-note'; box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2000;display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:min(440px,calc(100vw - 24px));padding:10px 10px 10px 16px;border-radius:12px;border:1px solid rgba(128,128,128,.4);background:Canvas;color:CanvasText;box-shadow:0 6px 24px rgba(0,0,0,.25);font:inherit';
    var msg = document.createElement('span'); msg.style.flex = '1 1 100%';
    msg.textContent = T('Lumora deelt anonieme gebruiksstatistieken om de site te verbeteren. Je kunt dit altijd uitzetten onderaan de pagina.', 'Lumora shares anonymous usage statistics to improve the site. You can turn this off at any time at the bottom of the page.');
    var no = document.createElement('button'); no.type = 'button'; no.textContent = T('Niet delen', 'Do not share');
    var ok = document.createElement('button'); ok.type = 'button'; ok.textContent = 'OK';
    [no, ok].forEach(function (b) { b.style.cssText = 'min-height:40px;min-width:56px;border:0;border-radius:8px;padding:8px 14px;font:inherit;cursor:pointer;background:rgba(128,128,128,.25);color:inherit'; });
    var gone = window.setTimeout(function () { box.remove(); }, 15000);
    no.addEventListener('click', function () { window.clearTimeout(gone); box.remove(); set(false); });
    ok.addEventListener('click', function () { window.clearTimeout(gone); box.remove(); });
    box.appendChild(msg); box.appendChild(no); box.appendChild(ok); document.body.appendChild(box);
  }

  function go() {
    footerToggle();
    if (read(K) === null) { window.setTimeout(function () { if (read(K) !== null) return; write(K, '1'); notice(); start(); footerToggle(); }, 6000); }
    else start();
    window.addEventListener('hashchange', onRoute);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && started) send(false); });
    new MutationObserver(footerToggle).observe(document.body, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
  window.LumoraStats = { enabled: enabled, set: set };
})();
