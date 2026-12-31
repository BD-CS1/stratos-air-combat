'use strict';
// Exercise the shipped worker with an in-memory CacheStorage, including a
// second version that fails to download and an origin shared by other apps.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=fs.existsSync('dist/index.html')?'dist/':'docs/';
const read=path=>fs.readFileSync(base+path);
const manifest=JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.display,'standalone');
assert.equal(manifest.id,'./');assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');
for(const icon of [...manifest.icons,{src:'media/apple-touch-icon.png',sizes:'180x180'}]){
 const buf=read(icon.src);
 assert.equal(buf.readUInt32BE(0),0x89504e47);
 assert.equal(buf.readUInt32BE(16)+'x'+buf.readUInt32BE(20),icon.sizes);
}
assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
assert.ok(['192x192','512x512'].every(s=>manifest.icons.some(icon=>icon.sizes===s&&icon.purpose==='any')));
const worker=read('sw.js').toString();
const inventory=JSON.parse(worker.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
assert.equal(inventory.length,new Set(inventory).size);
for(const path of ['media/height.png','media/sky.webp','media/albedo.webp','media/aurora.webp','media/pit.webp',
 'media/stratos.mp3',...manifest.icons.map(i=>i.src),'./',
 ...[...read('index.html').toString().matchAll(/(?:href|src)="([^"#][^"]*)"/g)].map(m=>m[1].replace(/^\.\//,'')),
 ...[...read('style.css').toString().matchAll(/url\(['"]?([^)'" ]+)/g)].map(m=>m[1])])assert.ok(inventory.includes(path),path);
async function test(root){
 const scope='https://example.org'+root;
 const store=new Map([['external-cache',null],['stratos-offline:/different/:other',null]]);
 const url=p=>new URL(p,scope).href;
 let offline=false,bad=false,claims=0,skips=0;
 let netCalls=0;
 const caches={
  keys:async()=>Array.from(store.keys()),delete:async n=>store.delete(n),
  async open(name){
   if(store.has(name))return store.get(name);
   const entries=new Map();
   const cache={put:async(u,r)=>entries.set(u,r),match:async u=>entries.get(u)?.clone(),
    delete:async u=>entries.delete(u),keys:async()=>[...entries.keys()].map(url=>({url}))};
   store.set(name,cache);return cache;
  }
 };
 function boot(src){
  const events={};
  const self={registration:{scope},clients:{claim:async()=>claims++,matchAll:async()=>[]},
    skipWaiting:async()=>skips++,addEventListener:(n,f)=>events[n]=f};
  const fetch=async u=>{
   netCalls++;assert.ok(!offline,'unexpected network access while offline');
   u=typeof u==='string'?u:u.url;
   if(bad&&u.endsWith('albedo.webp'))return new Response('<html>redirect</html>',{headers:{'content-type':'text/html'}});
   assert.ok(u.startsWith(scope));
   const path=u.slice(scope.length)||'index.html';
   return new Response(read(path),{headers:{'content-type':path.endsWith('.html')?'text/html; charset=UTF-8':'application/octet-stream'}});
  };
  vm.runInNewContext(src,{caches,self,URL,Response,fetch});
  return {
   send:async(name,props={})=>{let result;events[name]({...props,waitUntil:p=>result=p,respondWith:p=>result=p});return result},
   async message(action){let reply;await this.send('message',{data:{action},ports:[{postMessage:x=>reply=x}]});return reply},
   load(path,headers={},method='GET'){return this.send('fetch',{request:new Request(url(path),{headers,method})})}
  }
 }
 const app=boot(worker);
 await app.send('install');await app.send('activate');assert.equal(claims,1);assert.equal(skips,0);
 const audit=await app.message('audit');
 assert.equal(audit.total,inventory.length);assert.equal(audit.count,audit.total);
 const calls=netCalls;offline=true;
 for(const path of [...inventory,'index.html','?start=launcher']){
  const resp=await app.load(path);assert.equal(resp.status,200,path);
  const actual=Buffer.from(await resp.arrayBuffer());
  assert.deepEqual(actual,read(path==='./'||path.startsWith('?')?'index.html':path));
 }
 const song='media/stratos.mp3',audio=read(song);
 for(const [range,start,end] of [['0-1',0,2],['71-800',71,801],['-16',audio.length-16,audio.length],[(audio.length-90)+'-',audio.length-90,audio.length]]){
  const response=await app.load(song,{Range:'bytes='+range});
  assert.equal(response.status,206);assert.equal(response.headers.get('Content-Length'),String(end-start));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),audio.subarray(start,end))
 }
 assert.equal((await app.load(song,{Range:'bytes=99999999-'})).status,416);
 assert.equal(await app.load('https://outside.example.org/'),undefined);
 assert.equal(await app.load('not-in-app'),undefined);
 assert.equal(await app.load('game.js',{},'POST'),undefined);
 assert.equal(netCalls,calls);
 offline=false;bad=true;
 const next=boot(worker.replace(/const BUILD = '[^']+';/,"const BUILD = 'second';"));
 await assert.rejects(next.send('install'),/Invalid asset/);
 offline=true;assert.equal((await app.load('media/albedo.webp')).status,200);
 assert.equal(claims,1);assert.equal((await app.message('audit')).count,inventory.length);
 offline=false;bad=false;
 await next.send('install');await next.message('activate');assert.equal(skips,1);await next.send('activate');
 assert.equal(store.size,3);assert.ok(store.has('external-cache'));assert.ok(store.has('stratos-offline:/different/:other'));
 const active=store.get('stratos-offline:'+root+':second');
 await active.delete(url('airframe.js'));
 assert.equal((await next.message('audit')).count,inventory.length-1);
 assert.equal((await next.message('repair')).count,inventory.length);
 console.log('PASS',root,inventory.length,'assets offline, range audio, failed & successful updates, cache isolation and repair');
}
(async()=>{await test('/');await test('/stratos-air-combat/')})().catch(e=>{console.error(e);process.exitCode=1});
