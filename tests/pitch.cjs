// Drive the game's event handlers directly, with a 100px touch stick and a level airfield.
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=require('node:fs').existsSync('dist/index.html')?'dist/':'docs/';
const code=['flight','game'].map(f=>readFileSync(base+f+'.js','utf8')).join('\n');
function open(saved){
 const elements={},events={};
 const byId=id=>elements[id]??={
  dataset:{},classList:{add(){}},lastElementChild:{style:{}},setPointerCapture(){},
  getBoundingClientRect:()=>({x:20,y:20,width:100,height:100}),pause(){},focus(){},querySelector(){return null}
 };
 const context=vm.createContext({
  byId,hud:byId('hud'),ground:()=>16,W:900,
  document:{addEventListener:(name,f)=>events[name]=f,querySelectorAll:()=>[]},
  window:{addEventListener(){}},matchMedia:()=>({matches:true}),
  localStorage:{getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v}
 });
 const run=src=>vm.runInContext(src,context);
 run(code);
 const press=code=>events.keydown({code,preventDefault(){}});
 function axis(type,direction){
  run("clearInput();page='';mode='live'");
  if(type==='keyboard')press(direction>0?'ArrowDown':'ArrowUp');
  else{
   const target=byId(type==='mouse'?'hud':'stick');
   const pointer={pointerType:type,pointerId:1,button:0,clientX:70,clientY:70,currentTarget:target,preventDefault(){}};
   target.onpointerdown(pointer);
   target.onpointermove({...pointer,clientY:70+direction*(type==='mouse'?95:34)});
   const value=run('input().y');
   target.onpointerup(pointer);
   assert.ok(run('input().y')===0);
   return value;
  }
  const y=run('input().y');events.keyup({code:direction>0?'ArrowDown':'ArrowUp'});return y
 }
 return {run,press,axis,byId}
}
const saved={'stratos1.prefs':JSON.stringify({invert:false,feel:1.05,camera:1,music:15}),'stratos1.records':'[{"kills":2}]'};
assert.equal(open({}).run('pref.pitchMode'),'stick');
let app=open(saved);
assert.equal(app.run('pref.pitchMode'),'stick');
for(const [mode,sign] of [['stick',1],['direct',-1],['stick',1]]){
 app.run("choosePitch('"+mode+"')");
 app=open(saved);
 const {run,axis,press,byId}=app;
 assert.equal(run('pref.pitchMode'),mode);
 assert.equal(run('pref.music'),15);assert.equal(run('pref.camera'),1);
 assert.equal(run('records[0].kills'),2);
 assert.equal(byId('stick').dataset.top,sign===1?'俯衝':'抬頭');
 assert.equal(byId('stick').dataset.bottom,sign===1?'抬頭':'俯衝');
 run("dialog('guide')");
 assert.ok(byId('panel').innerHTML.includes('抬頭</span><div><kbd>'+(sign===1?'↓':'↑')+'</kbd>'));
 for(const type of ['keyboard','mouse','touch'])for(const direction of [1,-1]){
  const y=axis(type,direction);
  assert.equal(y,direction*sign);
  for(const manual of [false,true]){
   run("sim=new Flight(0,{...pref,manual:"+manual+"},()=>{});sim.move(1/90,{...input(),y:"+y+"})");
   assert.equal(Math.sign(run('sim.pitch')),direction*sign);
  }
  run('sim=new Flight(2,pref,()=>{});sim.speed=73;sim.move(1/90,{...input(),y:'+y+'})');
  assert.equal(run('sim.air'),direction*sign>0);
 }
 press('ArrowLeft');press('KeyW');assert.equal(run('input().x'),-1);assert.equal(run('input().throttle'),1);
 run('clearInput()');press('ArrowRight');assert.equal(run('input().x'),1);
 console.log(mode,'passed keyboard, mouse, touch, takeoff, manual and assisted flight, labels and persistence');
}
