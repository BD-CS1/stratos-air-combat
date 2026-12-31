'use strict';
const $=byId,all=s=>Array.from(document.querySelectorAll(s)),sym=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const read=(name,def)=>{try{return JSON.parse(localStorage.getItem('stratos1.'+name))??def}catch{return def}};
function write(name,val){try{localStorage.setItem('stratos1.'+name,JSON.stringify(val))}catch{}}
// The old game saved invert:false even if the player never visited Settings.
const pref=Object.assign({camera:0,manual:false,stable:true,muted:false,music:34,effects:70,feel:1},read('prefs',{})),records=read('records',[]);
delete pref.invert;
const pitchModes={
 stick:{name:'飛行搖桿',raise:'後拉',lower:'前推',raiseKey:'↓',lowerKey:'↑',sign:-1},
 direct:{name:'一般操控',raise:'前推',lower:'後拉',raiseKey:'↑',lowerKey:'↓',sign:1}
};
function pitchMapping(){return pitchModes[pref.pitchMode]}
function pitchKeys(){const m=pitchMapping();return m.raiseKey+' 抬頭　'+m.lowerKey+' 俯衝'}
function choosePitch(mode){
 pref.pitchMode=mode==='direct'?'direct':'stick';
 const m=pitchMapping();
 $('stick').dataset.top=m.sign<0?'俯衝':'抬頭';
 $('stick').dataset.bottom=m.sign<0?'抬頭':'俯衝';
 all('[data-pitch]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pitch===pref.pitchMode)));
 if($('pitchKeys'))$('pitchKeys').textContent=pitchKeys();
 write('prefs',pref);
}
function pitchPicker(){
 const choices=Object.entries(pitchModes).map(([id,m])=>
  '<button data-pitch="'+id+'" aria-pressed="'+(pref.pitchMode===id)+'"><strong>'+m.name+'</strong><span>'+m.raise+'抬頭・'+m.lower+'俯衝</span>'+sym('check')+'</button>'
 ).join('');
 return '<section class="pitch-picker" role="group" aria-labelledby="pitchLabel"><div><strong id="pitchLabel">俯仰方向</strong><span id="pitchKeys" aria-live="polite">'+pitchKeys()+'</span></div><div>'+choices+'</div></section>'
}
choosePitch(pref.pitchMode);
let sim,selected=0,mode='home',page='',inGame=false,fetched=false,loading=false,touch=matchMedia('(pointer:coarse)').matches;
let retFocus=null,flashTimer;const score=$('score');
const timeText=sec=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(Math.floor(sec%60)).padStart(2,'0');
function flash(t){$('flash').textContent=t;$('flash').hidden=false;clearTimeout(flashTimer);flashTimer=setTimeout(()=>$('flash').hidden=true,2400)}
let ac,master,air,rumble,high,wind,whine,noise,engine;
function makeSound(){
 if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
 try{
  ac=new (window.AudioContext||window.webkitAudioContext)();
  master=ac.createGain();master.connect(ac.destination);
  noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
  const a=noise.getChannelData(0);for(let j=0;j<a.length;j++)a[j]=2*Math.random()-1;
  engine=ac.createGain();engine.gain.value=0;engine.connect(master);
  for(let i=0;i<2;i++){
    let src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain();
    src.buffer=noise;src.loop=true;src.playbackRate.value=i?.86:1;
    filter.type=i?'bandpass':'lowpass';filter.Q.value=i?.8:.65;filter.frequency.value=i?1950:195;g.gain.value=i?.14:1.9;
    src.connect(filter);filter.connect(g);g.connect(engine);src.start();
    if(i)wind=filter;else rumble=filter
  }
  whine=ac.createOscillator();whine.type='sine';whine.frequency.value=520;
  let mix=ac.createGain();mix.gain.value=.025;whine.connect(mix);mix.connect(engine);whine.start();
  syncAudio();
 }catch{}
}
function syncAudio(){
 $('audioBtn').innerHTML=sym(pref.muted?'mute':'sound');$('audioBtn').title=pref.muted?'開啟聲音':'靜音';
 if(ac&&master)master.gain.setTargetAtTime(pref.muted?0:pref.effects*.01,ac.currentTime,.035);
 score.muted=pref.muted;score.volume=pref.music*.009*(mode==='live'?1:.62);
 if(pref.muted||!pref.music||mode==='pause'||document.hidden)score.pause();
 else if(ac&&score.paused)score.play().catch(()=>{});
 write('prefs',pref)
}
function engines(on){
 if(!ac||!engine)return;
 const t=ac.currentTime;
 engine.gain.setTargetAtTime(on?.16+sim.throttle*.44:0,t,.095);
 if(!on)return;
 rumble.frequency.setTargetAtTime(90+sim.throttle*158,t,.16);
 whine.frequency.setTargetAtTime(370+sim.throttle*460,t,.27);
 wind.frequency.setTargetAtTime(660+sim.speed*5,t,.18)
}
function fx(n){
 if(!ac||!master||pref.muted||pref.effects<=0)return;
 const now=ac.currentTime;
 function beep(hz,to,len,vol,delay=0,kind='sine'){
  const start=now+delay,g=ac.createGain();let o;
  if(kind==='noise'){
    o=ac.createBufferSource();o.buffer=noise;let f=ac.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(hz,start);f.frequency.exponentialRampToValueAtTime(to,start+len);
    o.connect(f);f.connect(g)
  }else{o=ac.createOscillator();o.type=kind;o.frequency.setValueAtTime(hz,start);o.frequency.exponentialRampToValueAtTime(to,start+len);o.connect(g)}
  g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(vol,start+.007);g.gain.exponentialRampToValueAtTime(.0001,start+len);g.connect(master);o.start(start);o.stop(start+len+.03)
 }
 switch(n){
  case 'tap':beep(650,430,.089,.13);beep(1150,1100,.06,.03,.037);break;
  case 'launch':beep(5500,210,1.33,.83,0,'noise');beep(260,40,.8,.34);break;
  case 'gun':beep(3400,75,.16,.57,0,'noise');beep(152,46,.1,.36);break;
  case 'flare':beep(2100,680,.47,.47,0,'noise');beep(1500,650,.65,.44,.1,'noise');break;
  case 'boom':case 'fail':beep(1900,50,1.85,1.14,0,'noise');beep(115,28,1.25,.58);beep(640,55,1.53,.95,.16,'noise');break;
  case 'hit':beep(540,99,.26,.22,0,'triangle');break;
  case 'acquire':beep(890,950,.14,.06);break;
  case 'warn':beep(780,730,.2,.2,0,'triangle');beep(780,730,.2,.19,.16,'triangle');break;
  case 'gate':case 'lock':case 'success':beep(1220,1220,.12,.11);beep(1220,1220,.25,.1,.105);break;
  case 'deny':beep(360,245,.19,.1,0,'triangle');break;
 }
}
function toggleAudio(){pref.muted=!pref.muted;makeSound();syncAudio();fx('tap')}
function select(i){
 selected=i;let m=ZONE[i];
 all('#scenery>div').forEach((el,j)=>el.classList.toggle('shown',j===i));
 all('.card').forEach((el,j)=>{el.classList.toggle('chosen',j===i);el.setAttribute('aria-pressed',String(j===i))});
 $('missionNo').textContent='MISSION 0'+(i+1);$('kind').textContent=m.kind;$('missionName').textContent=m.name;
 $('summary').textContent=m.text;
 $('spec').innerHTML='<span><span class="level">'+[1,2,3].map(v=>'<i class="'+(v<=m.rating?'on':'')+'"></i>').join('')+'</span>'+m.level+'</span><span>'+sym('target')+(m.count?m.count+' 架敵機':'5 道光環')+'</span><span>'+sym(m.weather)+m.time+'</span>';
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)$('briefText').animate([{opacity:.5,transform:'translateX(-7px)'},{opacity:1,transform:'translateX(0)'}],{duration:260})
}
$('missions').innerHTML=ZONE.map((m,i)=>'<button class="card" aria-label="'+m.name+'"><div class="thumb"></div><small>MISSION 0'+(i+1)+'</small><strong>'+m.name+'</strong>'+sym('check')+'</button>').join('');
all('.card').forEach((b,i)=>b.onclick=()=>{makeSound();fx('tap');select(i)});
select(0);syncAudio();
$('audioBtn').onclick=toggleAudio;
async function full(){
 try{
  if(!document.fullscreenElement)await document.documentElement.requestFullscreen();
  else await document.exitFullscreen();
 }catch{flash('此瀏覽器無法全螢幕顯示')}
}
all('.full').forEach(b=>{b.onclick=full;if(!document.fullscreenEnabled)b.hidden=true});
document.addEventListener('fullscreenchange',()=>all('.full').forEach(b=>b.innerHTML=sym(document.fullscreenElement?'exit':'full')));
const row=(a,b)=>'<div class="row"><span>'+a+'</span><div>'+b+'</div></div>';
const key=k=>k.split(' ').map(s=>'<kbd>'+s+'</kbd>').join('');
const btn=(id,txt,main=false)=>'<button class="'+(main?'primary':'secondary')+'" data-do="'+id+'">'+txt+'</button>';
function dialog(name){
 if(!page)retFocus=document.activeElement;
 page=name;let title,tag,body='',actions='',close=true;
 if(name==='guide'){
  title='操作指南';tag='FLIGHT MANUAL';
  body='<p>把目標帶進中央瞄準圈。距離在 4.8 公里內且視線無遮擋時，等方框轉綠即可發射飛彈。距離小於 1.65 公里時，可用機砲瞄準前置圓點。</p>';
  const m=pitchMapping();
  body+='<h3>俯仰方向 · '+m.name+'</h3><p>搖桿'+m.raise+'抬頭、'+m.lower+'俯衝。按住滑鼠向'+(m.sign<0?'下':'上')+'拖曳可抬頭，向'+(m.sign<0?'上':'下')+'拖曳可俯衝。可在「遊戲設定」中切換方向。</p>';
  let list=[['抬頭',m.raiseKey],['俯衝',m.lowerKey],[pref.manual?'左右滾轉':'向左／向右轉彎','← → A D'],['加大／減小推力','W S'],['機鼻微調／減速板','Q E B'],['按住輔助追蹤／改換目標','SHIFT TAB'],['發射飛彈／連射機砲','F SPACE'],['投放誘餌彈','X'],['切換視角／改平／暫停','C H ESC']];
  if(touch)body+='<h3>觸控飛行</h3><p>左右拖曳搖桿可控制'+(pref.manual?'滾轉':'轉向')+'。＋／－ 可調推力。按住「追蹤」可跟隨敵機或光環。聽見警報時，輕觸「誘餌」甩開敵方飛彈。</p>';
  body+=('<h3>飛行模式</h3><p>'+(pref.manual?'手動滾轉時，先左右壓坡度，再抬頭帶入轉彎。按住 H 可恢復水平。':'輔助模式會協調轉彎，放開左右鍵即可改平機翼。遊戲設定可切換手動滾轉。')+'</p><h3>鍵盤操作</h3>')+list.map(([k,v])=>row(k,key(v))).join('')+'<p class="tip">自由飛行時，時速 260 公里後可抬頭，持續加速會自動離地。按住追蹤可練習穿越光環。飛彈接近至 4.1 公里內時投放誘餌。夜戰敵機會干擾飛彈，請重新鎖定。</p>';
  actions=btn('back','瞭解',true)
 }else if(name==='setup'){
  title='遊戲設定';tag='SETTINGS';
  const toggle=(label,k,y,n)=>row(label,'<button class="toggle" data-key="'+k+'" data-on="'+y+'" data-off="'+n+'" aria-pressed="'+!!pref[k]+'">'+(pref[k]?y:n)+'</button>');
  const range=(label,k,min,max)=>row(label,'<input type="range" aria-label="'+label+'" data-range="'+k+'" min="'+min+'" max="'+max+'" value="'+Math.round(pref[k]*(k==='feel'?100:1))+'"><span>'+Math.round(pref[k]*(k==='feel'?100:1))+'%</span>');
  body=pitchPicker()+toggle('起始視角','camera','機外','座艙')+toggle('轉彎控制','manual','手動滾轉','輔助轉向')+toggle('輔助模式自動改平俯仰','stable','開啟','關閉')+range('操控靈敏度','feel',55,155)+toggle('全部靜音','muted','靜音','有聲')+range('背景音樂','music',0,100)+range('飛行音效','effects',0,100)+'<p class="tip">手動滾轉時，左右控制坡度，抬頭帶入轉彎。起始視角於下次出擊套用。設定和紀錄儲存在此瀏覽器。</p>';
  actions=btn('back','完成',true)
 }else if(name==='install'){
  title='安裝與離線遊玩';tag='STRATOS / '+StratosPWA.version;
  body=StratosPWA.panel();
  actions=btn('back','返回')
 }else if(name==='record'){
  title='飛行紀錄';tag='FLIGHT LOG';
  body=ZONE.map((m,i)=>{const a=records.filter(r=>r.id===i),b=a.filter(r=>r.won);
   return '<h3>'+m.name+'</h3>'+row('出擊次數',a.length+' 次')+(i<2?row('擊落總數',a.reduce((t,r)=>t+r.kills,0)+' 架')+row('最快完成',b.length?timeText(min(...b.map(r=>r.time))):'尚未通關'):row('最遠航程',a.length?(max(...a.map(r=>r.meters))*.001).toFixed(1)+' 公里':'尚無紀錄')+row('最快穿越五道光環',a.some(r=>r.rings)?timeText(min(...a.filter(r=>r.rings).map(r=>r.rings))):'尚未完成'))
  }).join('')+'<p class="tip">統計最近 100 次已結算的飛行。</p>';actions=btn('back','返回',true)
 }else if(name==='pause'){
  title='飛行暫停';tag='PAUSED';close=false;
  body='<p>'+sim.cfg.name+'　／　'+timeText(sim.time)+'</p>'+row(sim.free?'通過光環':'擊落敵機',sim.free?sim.gates+' / 5':sim.kills+' / '+sim.cfg.count)+row('機體狀態',sim.health+'%');
  actions=btn('resume','繼續飛行',true)+'<div>'+btn('guide','操作指南')+btn('setup','遊戲設定')+'</div>'+btn('retry','重新出擊')+(sim.free?btn('finish','結束飛行並結算'):btn('home','返回任務選擇'))
 }else if(name==='end'){
  title=sim.won?(sim.free?'飛行結束':'任務完成'):'任務失敗';tag=sim.won?'DEBRIEFING':'MISSION FAILED';close=false;
  body='<p>'+sim.cfg.name+'　／　'+sim.reason+'</p>'+row('飛行時間','<b>'+timeText(sim.time)+'</b>')+row('航程',(sim.flightDistance/1000).toFixed(1)+' 公里')+row(sim.free?'通過光環':'擊落敵機',sim.free?sim.gates+' / 5':sim.kills+' / '+sim.cfg.count)+(sim.free?row('最高速度',Math.round(sim.bestSpeed*3.6)+' 公里／時'):row('飛彈／機砲消耗',sim.fired+' 枚 ／ '+sim.shots+' 發'))+row('剩餘機體耐久',sim.health+'%');
  if(!sim.won)body+='<p class="tip">'+(sim.health===0&&sim.agl<5?'接近山脊前先拉起機頭，留意高度表下方的離地高度。':'按住追蹤輔助轉向。敵方飛彈接近時，立即投放誘餌。')+'</p>';
  actions=(sim.won&&sim.id===0?btn('next','前往極夜纏鬥',true):'')+btn('retry','再次出擊',!(sim.won&&sim.id===0))+btn('home','返回任務選擇')
 }
 $('panel').dataset.page=page;$('panel').innerHTML='<header><div><div class="eyebrow"><b class="stripes"></b>'+tag+'</div><h2 id="heading">'+title+'</h2></div>'+(close?'<button class="cross" data-do="back" aria-label="關閉">'+sym('close')+'</button>':'')+'</header>'+body+'<div class="actions">'+actions+'</div>';
 $('shade').hidden=false;$('panel').scrollTop=0;$('panel').querySelector('button')?.focus({preventScroll:true});
 if(name==='install')StratosPWA.refresh();
}
function clearDialog(){page='';$('shade').hidden=true;$('panel').replaceChildren()}
function back(){
 if(page==='pause'){resume();return}
 if(mode==='pause'){dialog('pause');return}
 if(page==='end')return;
 clearDialog();retFocus?.focus({preventScroll:true})
}
all('[data-modal]').forEach(b=>b.onclick=()=>{makeSound();fx('tap');dialog(b.dataset.modal)});
$('shade').onclick=e=>{
 const b=e.target.closest('button');
 if(!b){if(e.target===$('shade')&&page!=='end')back();return}
 fx('tap');
 if(b.dataset.pitch){choosePitch(b.dataset.pitch);return}
 const k=b.dataset.key;
 if(k){if(k==='manual'&&sim){sim.bank=0;sim.rollRate=0}pref[k]=k==='camera'?Number(!pref[k]):!pref[k];b.textContent=pref[k]?b.dataset.on:b.dataset.off;b.setAttribute('aria-pressed',String(!!pref[k]));syncAudio();return}
 const action=b.dataset.do;
 if(b.dataset.app){StratosPWA.action(b.dataset.app);return}
 if(action==='back')back();
 else if(action==='home')home();
 else if(action==='retry')start();
 else if(action==='next'){select(1);start()}
 else if(action==='resume')resume();
 else if(action==='finish'){sim.end(true,sim.gates===5?'航線完成':'自主返航');debrief()}
 else dialog(action)
};
$('panel').oninput=e=>{
 const k=e.target.dataset.range;if(!k)return;
 pref[k]=+e.target.value/(k==='feel'?100:1);e.target.nextElementSibling.textContent=e.target.value+'%';syncAudio()
};
let keys=new Set(),held=new Set(),stick={x:0,y:0},drag=null,last=0,stepDebt=0,lowFrames=0,frameCount=0,animId;
const actions={Space:'gun',KeyC:'camera',KeyF:'missile',KeyX:'flare',Tab:'target',KeyT:'target'};
function input(){
 const any=(...a)=>a.some(k=>keys.has(k)||held.has(k))?1:0;
 // Resolve direction once at the device boundary. Positive pitch always raises the nose.
 const vertical=clamp(stick.y+any('ArrowUp')-any('ArrowDown'),-1,1);
 return {x:clamp(stick.x+any('ArrowRight','KeyD')-any('ArrowLeft','KeyA'),-1,1),y:vertical*pitchMapping().sign,
 yaw:any('KeyE')-any('KeyQ'),throttle:any('KeyW','up')-any('KeyS','down'),track:any('ShiftLeft','ShiftRight','track'),gun:any('Space','gun'),brake:any('KeyB'),level:any('KeyH')}
}
function clearInput(){
 keys.clear();held.clear();stick={x:0,y:0};drag=null;
 $('stick').lastElementChild.style.transform='none';all('#pad button').forEach(b=>b.classList.remove('active'))
}
function home(){
 cancelAnimationFrame(animId);mode='home';inGame=false;clearInput();clearDialog();$('game').hidden=true;$('hangar').hidden=false;sim=null;engines(false);syncAudio();$('launch').blur()
}
function debrief(){
 cancelAnimationFrame(animId);if(mode==='end')return;mode='end';engines(false);syncAudio();clearInput();
 records.unshift({id:sim.id,won:sim.won,time:sim.time,kills:sim.kills,meters:sim.flightDistance,rings:sim.trainingTime||0});
 records.length=min(100,records.length);write('records',records);dialog('end')
}
function pause(){if(mode!=='live')return;mode='pause';cancelAnimationFrame(animId);clearInput();engines(false);syncAudio();dialog('pause')}
function resume(){clearDialog();last=0;mode='live';syncAudio();animId=requestAnimationFrame(loop)}
function enableTouch(){
 touch=true;$('game').classList.add('touch')
}
async function start(){
 if(loading||mode==='live')return;
 loading=true;makeSound();fx('tap');$('launch').disabled=true;$('launch').querySelector('strong').textContent='準備中';
 try{
  await loadAssets();clearDialog();clearInput();cancelAnimationFrame(animId);sim=new Flight(selected,pref,fx);
  if(touch)enableTouch();
  all('#weapons button').forEach(b=>b.hidden=sim.free&&b.dataset.act!=='track');
  $('weapons').style.display=sim.free?'flex':'grid';
  $('hangar').hidden=true;$('game').hidden=false;inGame=true;last=0;stepDebt=0;mode='live';renderScale=1;lowFrames=0;frameCount=0;
  syncAudio();draw(sim);animId=requestAnimationFrame(loop)
 }catch(e){console.error(e);home();flash('載入飛行場景失敗，請重新整理後再試')}
 finally{loading=false;$('launch').disabled=false;$('launch').querySelector('strong').textContent='開始任務'}
}
function loop(t){
 if(mode!=='live')return;
 let elapsed=last?min((t-last)*.001,.12):0;last=t;stepDebt+=elapsed;
 if(elapsed>.035)lowFrames++;
 if(++frameCount===38){if(lowFrames>20&&renderScale>.5)renderScale*=.73;lowFrames=0;frameCount=0}
 const a=input();sim.follow=a.track;
 while(stepDebt>=1/90&&!sim.ended){sim.step(1/90,a);stepDebt-=1/90}
 if(sim.ended){debrief();return}
 engines(true);if(touch)document.querySelector('[data-act=missile]').classList.toggle('ready',sim.lock===1);
 draw(sim);animId=requestAnimationFrame(loop)
}
$('launch').onclick=start;$('pause').onclick=pause;$('swap').onclick=()=>sim?.action('camera');
document.addEventListener('keydown',e=>{
 const k=e.code;if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(page){
  if(k==='Escape'&&!e.repeat){e.preventDefault();back()}
  if(k==='Tab'){
   const a=all('#panel button,#panel input');if(!a.length)return;
   if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus()}
   else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus()}
  }
  return
 }
 if(mode==='home'){
  if(e.repeat||loading)return;
  if(k==='ArrowLeft'||k==='ArrowRight'||/^Digit[123]$/.test(k)){
   e.preventDefault();makeSound();fx('tap');select(k==='ArrowLeft'?(selected+2)%3:k==='ArrowRight'?(selected+1)%3:+k[5]-1);
   if(document.activeElement?.classList.contains('card'))document.activeElement.blur()
  }
  if(k==='Enter'&&(!e.target.closest('button')||e.target.closest('.card'))){e.preventDefault();start()}
  if(k==='KeyM')toggleAudio();return
 }
 if(mode!=='live')return;
 e.preventDefault();if(e.repeat)return;
 if(k==='Escape'||k==='KeyP'){pause();return}
 if(k==='KeyM'){toggleAudio();return}
 keys.add(k);if(actions[k])sim.action(actions[k]);
});
document.addEventListener('keyup',e=>keys.delete(e.code));
function joystick(e){
 if(!drag||drag.id!==e.pointerId)return;
 let x=(e.clientX-drag.x)/drag.scale,y=(e.clientY-drag.y)/drag.scale;const fac=max(1,hypot(x,y));
 x/=fac;y/=fac;stick={x:abs(x)<.06?0:x,y:abs(y)<.06?0:-y};
 $('stick').lastElementChild.style.transform='translate('+(x*drag.scale)+'px,'+(y*drag.scale)+'px)'
}
function dragStart(e){
 if(mode!=='live'||drag||e.button!==0)return;
 const isTouch=e.pointerType!=='mouse';
 if(isTouch&&!touch)enableTouch();
 const r=$('stick').getBoundingClientRect();
 if(isTouch&&e.currentTarget!==$('stick')&&e.clientX>W*.5)return;
 drag={id:e.pointerId,x:e.currentTarget===$('stick')?r.x+r.width/2:e.clientX,y:e.currentTarget===$('stick')?r.y+r.height/2:e.clientY,scale:isTouch?r.width*.34:95};
 e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);joystick(e)
}
for(const el of [hud,$('stick')]){
 el.onpointerdown=dragStart;el.onpointermove=joystick;
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
  if(drag?.id===e.pointerId){drag=null;stick={x:0,y:0};$('stick').lastElementChild.style.transform='none'}
 }
}
all('#pad [data-act]').forEach(b=>{
 const act=b.dataset.act;
 b.onpointerdown=e=>{if(mode!=='live')return;e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('active');held.add(act);sim.action(act)};
 b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>{b.classList.remove('active');held.delete(act)}
});
$('game').oncontextmenu=e=>e.preventDefault();
window.addEventListener('blur',()=>{if(mode==='live')pause();else clearInput()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='live')pause();syncAudio()});
window.addEventListener('resize',()=>{if(sim&&mode==='pause')draw(sim)});
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')enableTouch()},{once:true});
if(typeof requestIdleCallback==='function')requestIdleCallback(()=>loadAssets().catch(()=>{}),{timeout:2400});
