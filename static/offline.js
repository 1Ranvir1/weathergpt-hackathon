// Keep a consistent, public interface across cold starts. All data stays network-only.
const version = 'wg-shell-__RELEASE__';
const files = new Set(['/', '/style.css', '/membership.css', '/membership.js', '/report.js',
  '/app.js', '/regional-map.css', '/regional-map.js', '/maps.js', '/features.js', '/features.css',
  '/maps.css', '/experience.css', '/suncalc.js', '/astronomy.js', '/experience.js']);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await Promise.all([...files].map(async path=>{
    const response=await fetch(path,{credentials:'omit',redirect:'error',cache:'no-store'});
    const mime=response.headers.get('Content-Type')||'';
    const expected=path==='/'?'text/html':path.endsWith('.js')?'javascript':'text/css';
    if(!response.ok || !mime.includes(expected))throw Error('Incomplete interface');
    if(path==='/' && !(await response.clone().text()).includes('id="chat-form"'))throw Error('Waiting for host');
    await cache.put(path,response);
  }));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('wg-shell-') && key!==version)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET' || url.origin!==self.location.origin || url.search || !files.has(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(version);
    return (await cache.match(req)) || fetch(req);
  })());
});
