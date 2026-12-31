const fs=require('node:fs'),vm=require('node:vm'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const base=fs.existsSync('dist/index.html')?'dist/':'docs/';
const h=execFileSync('convert',[base+'media/height.png','-depth','8','gray:-'],{maxBuffer:2000000});
const engine=fs.readFileSync(base+'flight.js','utf8'),map=fs.readFileSync(base+'land.js','utf8');
const ctx=vm.createContext({terrain:Uint16Array.from(h,x=>x*16),console,assert});
vm.runInContext(engine+'\n'+map.slice(map.indexOf('function ground'),map.indexOf('let assetsReady'))+'('+run.toString()+')()',ctx);
function run(){
 const empty={x:0,y:0,yaw:0,throttle:0},fx=()=>{},prefs={stable:true,feel:1};
 function advance(s,seconds,overrides={}){for(let j=0;j<Math.round(seconds*90);j++)s.step(1/90,{...empty,...overrides})}
 for(let i=0;i<3;i++){
  const s=new Flight(i,prefs,fx),ctrl={...empty,track:true};
  for(let t=0;t<90*160&&!s.ended;t++){
   if(s.threat&&dist(s.p,s.threat.p)<2950)s.action('flare');
   if(s.lock===1&&!s.rockets.some(m=>m.aim===s.target))s.action('missile');
   s.step(1/90,ctrl);
   assert.ok(Number.isFinite(s.p.y)&&Number.isFinite(s.p.x)&&Number.isFinite(s.p.z));
   if(s.free&&s.gates===5)break;
  }
  console.log(s.cfg.name,s.time.toFixed(1),s.reason,s.kills,s.gates,s.health);
  if(s.free){assert.equal(s.gates,5);assert.ok(s.air&&s.trainingTime)}else{assert.ok(s.won&&s.kills===s.cfg.count)}
 }
 let a=new Flight(0,prefs,fx);
 a.action('missile');assert.equal(a.missiles,6);
 advance(a,1.25);assert.equal(a.lock,1);a.action('missile');assert.equal(a.missiles,5);
 advance(a,3);assert.equal(a.kills,1);
 let b=new Flight(0,prefs,fx);b.action('target');assert.equal(b.target.id,1);
 b.action('camera');assert.equal(b.cam,1);
 b.action('flare');b.action('flare');assert.equal(b.flares,7);
 advance(b,1,{gun:1});assert.ok(b.ammo<490);
 let c=new Flight(0,prefs,fx);advance(c,8,{y:-1});assert.ok(c.ended&&!c.won);
 let d=new Flight(1,prefs,fx);d.launch(add(d.p,d.f,2600),null,forward(PI,0));
 d.action('flare');assert.equal(d.rockets[0].lost,true);
 let e=new Flight(0,prefs,fx);advance(e,.6,{x:1});assert.ok(e.yaw>0&&e.bank>0);advance(e,3);assert.ok(abs(e.bank)<.002);
 let f=new Flight(0,{...prefs,manual:true},fx);advance(f,1.42,{x:1});
 assert.ok(abs(f.bank)>2.9);advance(f,.85,{level:1});assert.ok(abs(f.bank)<.1);
 advance(f,1.4,{brake:true});assert.ok(f.speed<225);advance(f,6,{brake:true,throttle:-1});assert.ok(f.stall);
 console.log('Passed lock, fire, switch, view, flare cooldown, cannon, terrain, decoy, coordinated turn, inverted flight, recovery, brake and stall tests.');
}
