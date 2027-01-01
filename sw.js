/* Offline shell only; authenticated requests always go straight to the Cloudflare API. */
const BUILD='__LUMORA_BUILD__';
const CACHE='lumora-shell-'+(BUILD.startsWith('__')?'legacy':BUILD);
const base=new URL(self.registration.scope);
const FALLBACK=['./','index.html','favicon.svg','manifest.webmanifest','styles.css','simple.css','auth.css','extras.css','atlas-quiz.css','app.js','auth.js','auth-config.js','cloud-auth.js','extras.js','atlas-quiz.js','import-tools.js','import-tools.css','account-settings.js','account-settings.css','anatavio-cards.js','anatavio-cards.css','exam-study.js','exam-study.css','folder-share.js','folder-share.css','landing.js','landing.css','confirmation.js','confirmation.css','locale-data.js','i18n.js','i18n.css','anatavio-promo.js','anatavio-promo.css','native-design.css'];
const local=u=>new URL(u,base).href;
const isApi=(u,r)=>u.pathname.startsWith('/api/')||u.pathname.includes('/api/auth/')||r.headers.has('Authorization');
// Public crawl/ownership metadata should always be read from the network.
const publicMetadata=u=>/\/(?:robots\.txt|sitemap\.xml|google1224cc0560562635(?:\.html)?)$/i.test(u.pathname);
const shellPath=u=>u.pathname===base.pathname||u.pathname===new URL('index.html',base).pathname;
function usable(r,url){
 if(!r||!r.ok||r.type==='opaque')return false;
 const c=r.headers.get('Content-Type')||'';
 if(/\.(?:js|css|json|svg|webmanifest)$/i.test(url.pathname)&&/text\/html/i.test(c))return false;
 return true
}
self.addEventListener('install',event=>{
 self.skipWaiting();
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  let assets=FALLBACK,manifest=false;
  try{const r=await fetch(local('shell-manifest.json'),{cache:'no-store'});const j=await r.json();if(r.ok&&j.version===BUILD&&Array.isArray(j.assets)&&j.assets.length<=60){assets=j.assets.filter(a=>typeof a==='string'&&new URL(a,base).origin===base.origin);manifest=true}}catch{}
  await Promise.allSettled(assets.map(async asset=>{const url=new URL(asset,base);if(url.pathname.startsWith('/api/'))return;const r=await fetch(url.href,{cache:'no-cache'});if(usable(r,url))await cache.put(url.href,r)}));
  if(manifest)for(const asset of ['index.html','app.js?v='+BUILD,'auth.js?v='+BUILD,'cloud-auth.js?v='+BUILD,'styles.css?v='+BUILD])if(!await cache.match(local(asset)))throw Error('Incomplete Lumora release');
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys(),previous=names.filter(name=>name.startsWith('lumora-shell-')&&name!==CACHE).slice(-1)[0];
  for(const name of names)if((name.startsWith('lumora-shell-')||name==='lumora-v1')&&name!==CACHE&&name!==previous)await caches.delete(name);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==base.origin||!u.pathname.startsWith(base.pathname)||isApi(u,req)||publicMetadata(u))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const navigation=req.mode==='navigate';
  const versioned=!BUILD.startsWith('__')&&u.searchParams.get('v')===BUILD&&/\.(?:js|css)$/i.test(u.pathname);
  const freshConfig=u.pathname.endsWith('/auth-config.js')||u.pathname.endsWith('/shell-manifest.json');
  const requested=u.searchParams.get('v');
  if(requested&&requested!==BUILD&&!freshConfig&&/^[a-zA-Z0-9._-]{1,40}$/.test(requested)&&/\.(?:js|css)$/i.test(u.pathname)){const oldName='lumora-shell-'+requested;if(await caches.has(oldName)){const old=await (await caches.open(oldName)).match(req);if(old)return old}}
  if(versioned&&!freshConfig){const hit=await cache.match(req);if(hit)return hit}
  try{
   const r=await fetch(req,{cache:navigation||freshConfig?'no-store':'no-cache'});
   if(usable(r,u)){
    // Never cache any user data, transient server response or HTML masquerading as an asset.
    await cache.put(req,r.clone()).catch(()=>{});
    if(navigation&&shellPath(u))await cache.put(local('index.html'),r.clone()).catch(()=>{});
   }
   if(r.status>=500||r.status===429){const old=await cache.match(req);if(old)return old}
   return r
  }catch{
   const cached=await cache.match(req);if(cached)return cached;
   if(navigation&&shellPath(u)){const shell=await cache.match(local('index.html'))||await cache.match(local('./'));if(shell)return shell}
   if(!requested){const legacy=await cache.match(req,{ignoreSearch:true});if(legacy)return legacy}
   return new Response('Offline',{status:503,headers:{'Content-Type':'text/plain'}})
  }
 })());
});
