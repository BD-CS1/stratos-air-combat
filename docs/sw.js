'use strict';
// AUTO START
const BUILD = 'b312a3ea804cf550';
const FILES = [
 "air-render.js",
 "airframe.js",
 "draw.js",
 "flight.js",
 "game.js",
 "./",
 "inspect.js",
 "land.js",
 "livery.js",
 "manifest.webmanifest",
 "media/albedo.webp",
 "media/apple-touch-icon.png",
 "media/aurora.webp",
 "media/barlow.woff",
 "media/canyon.webp",
 "media/frost.webp",
 "media/height.png",
 "media/icon-192.png",
 "media/icon-512.png",
 "media/mark.svg",
 "media/maskable-512.png",
 "media/ocean.webp",
 "media/pit.webp",
 "media/sky.webp",
 "media/stratos.mp3",
 "media/zh.woff",
 "pwa.js",
 "style.css"
];
// AUTO END
const scope = new URL(self.registration.scope);
const prefix = 'stratos-offline:' + scope.pathname + ':';
const cacheName = prefix + BUILD;
const assets = FILES.map(path => new URL(path, scope).href);
const urls = new Set(assets);
const homeFile = new URL('index.html',scope).href;
const music = new URL('media/stratos.mp3',scope).href;

// Prepare the whole release before activating it. A failed install leaves the
// previous worker in control. Never cache a sign-in page or a partial response.
async function populate() {
 const cache = await caches.open(cacheName);
 const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
 let count=0;
 await Promise.all(assets.map(async url => {
  const response = await fetch(url,{cache:'reload',credentials:'same-origin',redirect:'error'});
  const html = (response.headers.get('content-type')||'').includes('text/html');
  if(response.status !== 200 || html !== (url===scope.href))throw Error('Invalid asset '+url);
  await cache.put(url,response);
  count++;
  for(const tab of windows)if(tab.url.startsWith(scope.href))tab.postMessage({type:'stratos-progress',count,total:assets.length});
 }));
}
self.addEventListener('install',event=>event.waitUntil(populate()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const previous = (await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==cacheName);
 await Promise.all(previous.map(k=>caches.delete(k)));
 await self.clients.claim();
})()));

async function audit(){
 const cache=await caches.open(cacheName);
 const found=new Set((await cache.keys()).map(k=>k.url));
 return {build:BUILD, total:assets.length, count:assets.filter(a=>found.has(a)).length};
}
self.addEventListener('message',event=>{
 const action=event.data?.action, reply=event.ports[0];
 if(action==='activate')event.waitUntil(self.skipWaiting());
 if(action==='audit'&&reply)event.waitUntil(audit().then(info=>reply.postMessage(info)).catch(()=>reply.postMessage(null)));
 if(action==='repair'&&reply)event.waitUntil((async()=>{
  try{
   const info=await audit();
   if(info.count<info.total)await populate();
   reply.postMessage(await audit());
  }catch{reply.postMessage(null)}
 })());
});

// Mobile media players commonly request the MP3 in byte ranges.
async function audioRange(response, range) {
 const bytes=await response.arrayBuffer(), size=bytes.byteLength;
 const match=/^bytes=(\d*)-(\d*)$/i.exec(range.trim());
 const from=match && (match[1]?Number(match[1]):Math.max(0,size-Number(match[2])));
 const to=match && (match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1);
 if(!match||from>to||from>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 return new Response(bytes.slice(from,to+1),{status:206,headers:{
  'Accept-Ranges':'bytes', 'Content-Type':'audio/mpeg',
  'Content-Length':String(to-from+1),'Content-Range':'bytes '+from+'-'+to+'/'+size
 }});
}
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==scope.origin)return;
 url.search='';url.hash='';
 let key=url.href;
 if(key===homeFile)key=scope.href;
 if(!urls.has(key))return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName);
  const stored=await cache.match(key,{ignoreVary:true});
  if(!stored)return fetch(req);
  const range=req.headers.get('range');
  return key===music&&range?audioRange(stored,range):stored;
 })());
});
