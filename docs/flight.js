'use strict';
// All world positions use metres, +x east, +y up, +z north. Angles in radians.
const PI=Math.PI, tau=2*PI, rad=PI/180, {hypot,sin,cos,atan2,abs,sqrt,min,max}=Math;
const clamp=(v,a,b)=>min(b,max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
const wrap=a=>atan2(sin(a),cos(a)), approach=(a,b,s)=>a+clamp(b-a,-s,s);
const vec=(x=0,y=0,z=0)=>({x,y,z}), add=(a,b,s=1)=>vec(a.x+s*b.x,a.y+s*b.y,a.z+s*b.z), sub=(a,b)=>add(a,b,-1);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z, mag=a=>hypot(a.x,a.y,a.z), dist=(a,b)=>mag(sub(a,b));
const unit=v=>{let l=mag(v)||1;return vec(v.x/l,v.y/l,v.z/l)};
const forward=(yaw,pitch)=>vec(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
function basis(yaw,pitch,bank){
 const f=forward(yaw,pitch),r=vec(cos(yaw),0,-sin(yaw)),u=forward(yaw,pitch+PI/2),s=sin(bank),c=cos(bank);
 return {f,r:vec(r.x*c-u.x*s,-u.y*s,r.z*c-u.z*s),u:vec(u.x*c+r.x*s,u.y*c,u.z*c+r.z*s)};
}
const ZONE=[
 {name:'峽谷追擊',kind:'攔截作戰',text:'追蹤沿峽谷突防的敵方編隊，擊落兩架敵機。',time:'黃昏',weather:'day',count:2,level:'一般',rating:2,art:'canyon'},
 {name:'極夜纏鬥',kind:'空中纏鬥',text:'迎戰極光下的敵方中隊，擊落三架敵機。',time:'夜間',weather:'night',count:3,level:'困難',rating:3,art:'frost'},
 {name:'自由飛行',kind:'飛行訓練',text:'從海島跑道起飛，穿越五道光環或自由探索。',time:'晴晝',weather:'sun',count:0,level:'練習',rating:1,art:'ocean'}
];
class Flight{
 constructor(id,opts,fx){
  this.id=id;this.cfg=ZONE[id];this.opts=opts;this.fx=fx;this.night=id===1;this.free=id===2;
  this.time=0;this.ended=false;this.won=false;this.reason='';this.health=100;this.kills=0;this.ammo=500;
  this.flares=8;this.flaresAt=0;this.flareTime=-99;this.gunTime=0;this.missiles=this.night?8:6;this.launchTime=0;
  this.lock=0;this.target=null;this.alert='';this.shake=0;this.hurt=0;this.shots=0;this.hits=0;this.fired=0;
  this.craft=[];this.rockets=[];this.lines=[];this.puffs=[];this.bursts=[];this.tip='';this.tipTime=0;
  this.gearTime=0;this.surfaceRoll=0;this.surfacePitch=0;this.surfaceBrake=0;
  this.air=!this.free;this.p=this.free?vec(0,19,-10800):this.night?vec(10,2680,2400):vec(40,1520,-1850);
  this.yaw=0;this.pitch=0;this.bank=0;this.speed=this.free?9:this.night?272:235;this.throttle=this.free?1:.69;this.g=1;this.rollRate=0;this.load=0;this.braking=false;
  this.f=vec(0,0,1);this.cam=opts.camera?1:0;this.agl=this.p.y-ground(this.p.x,this.p.z);this.stall=false;
  this.course=[vec(0,370,-7030),vec(470,680,-4940),vec(60,990,-2680),vec(-60,1200,-240),vec(520,1450,2500)];
  this.gates=0;this.flightDistance=0;this.groundTimer=0;this.nextTone=0;this.wasThreat=false;
  this.bestAlt=0;this.bestSpeed=0;this.phase=0;this.respawnAt=0;this.trails=[[],[]];this.zoom=1;
  if(!this.free){
   this.spawn(0,this.night?-600:70,this.night?160:20,this.night?2600:1490);
   this.spawn(1,this.night?1750:-7490,this.night?-365:1060,this.night?2350:1350);
   this.pick();this.toast(this.night?'敵機接近，留意飛彈警報':'保持敵機在瞄準圈內，鎖定後發射飛彈',5);
  }
 }
 toast(text,duration=2){this.tip=text;this.tipTime=this.time+duration}
 spawn(id,x,y,z){
  const p=add(this.p,vec(x,y,z));p.y=max(p.y,ground(p.x,p.z)+520);
  this.craft.push({id,p,hp:100,yaw:id===2?this.yaw+PI:id===1?(this.night?-.6:1.69):.05,pitch:0,bank:0,v:this.night?230:170,
   born:this.time,shoot:this.time+(this.night?3:8)+id*1.2,trail:[],f:vec(0,0,1)});
 }
 pick(cycle=false){
  const live=this.craft.filter(e=>e.hp>0);let old=this.target,t=null,best=-1e10;
  if(cycle&&live.length){t=live[(live.indexOf(old)+1)%live.length]}
  else for(const e of live){const v=sub(e.p,this.p),score=dot(unit(v),this.f)-mag(v)*.00005;if(score>best){best=score;t=e}}
  this.target=t;if(old!==t)this.lock=0;
  if(cycle&&t){this.fx('tap');this.toast('追蹤目標  BANDIT 0'+(t.id+1),1.3)}
 }
 action(key){
  if(this.ended)return;
  if(key==='camera'){this.cam=(this.cam+1)%2;this.fx('tap');this.toast(this.cam?'機外視角':'座艙視角',1)}
  if(this.free){return}
  if(key==='target')this.pick(true);
  if(key==='gun')this.gun(0);
  if(key==='flare'){
   if(!this.flares){this.toast('誘餌彈已用盡');return}
   if(this.time<this.flaresAt)return;
   this.flares--;this.flaresAt=this.time+1.6;this.flareTime=this.time;this.fx('flare');
   for(let j=0;j<12;j++){
    let dir=forward(this.yaw+PI+(j%2?1:-1)*(.25+Math.random()*.8),Math.random()*.8-.43);
    this.particle(add(this.p,this.f,3),add(vec(),dir,65+Math.random()*60),'flare',2.9,1.5);
   }
   let n=0;for(let m of this.rockets)if(m.hostile&&!m.lost&&dist(m.p,this.p)<4100){m.lost=true;m.life=min(m.life,.94);n++}
   this.toast(n?'成功干擾來襲飛彈':'已投放誘餌彈',1.6)
  }
  if(key==='missile'){
   if(this.time<this.launchTime)return;
   if(!this.missiles){this.toast('飛彈已用盡，改用機砲');return}
   if(!this.target||this.lock<1){this.toast('將敵機移入瞄準圈，等待鎖定',1.8);this.fx('deny');return}
   if(this.rockets.some(m=>m.aim===this.target)){this.toast('飛彈追蹤中，可切換目標',1.3);return}
   let b=basis(this.yaw,this.pitch,this.bank);this.launchTime=this.time+1.1;this.fired++;this.missiles--;
   this.launch(add(add(add(this.p,b.r,this.fired%2?4:-4),b.u,-1),b.f,4),this.target,this.f);
   this.shake=.42;this.fx('launch');this.toast('飛彈已發射',1.25);
  }
 }
 launch(p,aim,f){
  this.rockets.push({p,f,aim,hostile:!aim,life:10,speed:aim?465:440,trail:[],lost:false});
 }
 particle(p,v,type,life,size){this.puffs.push({p,v,type,life,ttl:life,size})}
 boom(p,scale){
  this.bursts.push({p,scale,t:0});
  for(let i=0;i<36;i++){
   let a=Math.random()*tau,v=forward(a,(Math.random()-.5)*PI);
   this.particle(p,add(vec(),v,(.2+Math.random())*112*scale),i%3?'spark':'smoke',.6+Math.random()*2.6,(4+Math.random()*18)*scale)
  }
 }
 damage(e,d){
  if(e.hp<=0)return;e.hp-=d;this.hits++;
  if(e.hp>0){this.fx('hit');return}
  this.kills++;this.fx('boom');this.boom(e.p,1);
  this.toast('擊落 BANDIT 0'+(e.id+1)+'　'+this.kills+' / '+this.cfg.count,2.5);
  if(e===this.target)this.pick();
  if(this.night&&this.kills===1)this.respawnAt=this.time+6;
  if(this.kills===this.cfg.count){this.completeAt=this.time+2;this.rockets=[];this.toast('空域安全，所有目標已清除',2.2)}
 }
 end(won,reason){if(this.ended)return;this.reason=reason;this.won=won;this.ended=true;this.fx(won?'success':'fail')}
 manual(dt,steer,climb,yawIn,ctrl,sensitivity){
  // Resolve lift, gravity, yaw and roll in the local aircraft frame. Rebuild
  // orthogonal axes after each integration step, including vertical attitudes.
  this.rollRate=mix(this.rollRate,steer*2.53*ctrl*sensitivity,1-Math.exp(-6*dt));
  const body=basis(this.yaw,this.pitch,this.bank+this.rollRate*dt);
  const normal=clamp(1+climb*(climb>0?8.1:4.1)*sensitivity,-3,9.1)*ctrl;
  const accel=add(add(vec(0,-9.81,0),body.u,normal*9.81),body.r,yawIn*19*ctrl);
  const dir=unit(add(body.f,accel,dt/this.speed));
  this.pitch=atan2(dir.y,hypot(dir.x,dir.z));
  this.yaw=atan2(dir.x,dir.z);
  const flat=basis(this.yaw,this.pitch,0);
  this.bank=atan2(-dot(body.r,flat.u),dot(body.r,flat.r));
  this.g=normal;
 }
 move(dt,a){
  let steer=a.x,climb=a.y,yawIn=a.yaw;
  const p=this.p;
  let follow=(a.track&&this.air)?(this.target?.p||(this.free?this.course[this.gates]:null)):null;
  const th=this.throttle=clamp(this.throttle+a.throttle*dt*.43,.05,1);
  // The simplified flight model loses kinetic energy in climbs and high-load turns.
  this.braking=!!a.brake&&this.air;
  let thrust=th*31+(th>.93?9:0),drag=3.3+.00026*this.speed*this.speed+6*abs(sin(this.bank))**2+max(0,this.g-1)*.78+(this.braking?36:0);
  this.speed=clamp(this.speed+dt*(thrust-drag-9.81*sin(this.pitch)),this.air?46:0,411);
  if(!this.air){
   this.groundTimer+=dt;
   if(this.speed>=72&&(climb>.1||this.speed>=87)){
    this.pitch=.115;this.gearTime=this.time;this.air=true;this.p.y=22;this.toast('起飛成功，朝青色光環前進',3.6);this.fx('lock')
   }
  }
  if(this.air){
   if(follow){
    const v=sub(follow,p), diff=wrap(atan2(v.x,v.z)-this.yaw);
    steer=clamp(diff*2.05,-1,1);climb=clamp((atan2(v.y,hypot(v.x,v.z))-this.pitch)*4.8,-1,1);
    yawIn=clamp(diff*4,-1,1)*.65;
   }
   this.stall=this.speed<76;
   const ctrl=clamp((this.speed-50)/82,.15,1),r=(this.opts.feel||1);
   if(this.opts.manual&&!follow&&!a.level){
    this.manual(dt,steer,climb,yawIn,ctrl,r);
   }else{
   this.rollRate=0;
   const wantBank=steer*1.31*ctrl;
   this.bank+=(wantBank-this.bank)*(1-Math.exp(-dt*4.3*r));
   const turn=sin(this.bank)*min(.53,89/max(128,this.speed))*(1+.3*abs(steer));
   this.yaw=wrap(this.yaw+(turn+yawIn*.215*ctrl)*dt);
   const lift=climb*.47*ctrl*(follow?1:r);
   this.pitch=clamp(this.pitch+(lift-(this.stall?.26:0))*dt,-1.29,1.29);
   if(!climb&&this.opts.stable&&!this.stall&&abs(this.pitch)>.002)this.pitch*=Math.exp(-.57*dt);
   if(a.level){this.pitch=approach(this.pitch,0,dt*.64);this.bank=approach(this.bank,0,dt*2.3)}
   this.g=clamp(1+abs(turn)*this.speed/17+lift*this.speed/22,-3,9.5);
   }
   // Pose only. Visual smoothing never changes the control response.
   const response=1-Math.exp(-dt*8);
   const roll=this.opts.manual&&!follow&&!a.level?this.rollRate/2.53:clamp((steer*1.31*ctrl-this.bank)*1.14,-1,1);
   this.surfaceRoll=mix(this.surfaceRoll,roll,response);
   this.surfacePitch=mix(this.surfacePitch,clamp(climb,-1,1),response);
   this.surfaceBrake=mix(this.surfaceBrake,Number(this.braking),response);
   this.load=clamp(this.load+dt*(this.g>7.2?.5:this.g<-1.8?-.4:-Math.sign(this.load)*min(.58,abs(this.load)*2)),-.62,1);
  }
  this.f=forward(this.yaw,this.pitch);this.p=add(p,this.f,this.speed*dt);this.flightDistance+=this.speed*dt;
  if(this.p.y>9200){this.p.y=9200;this.pitch=min(this.pitch,0);this.toast('已達飛行高度上限',1)}
  this.agl=this.p.y-ground(this.p.x,this.p.z);this.bestAlt=max(this.bestAlt,this.p.y);this.bestSpeed=max(this.bestSpeed,this.speed);
  if(this.air&&this.agl<1.7){this.health=0;this.end(false,this.p.y<4?'墜入海面':'撞擊地形');return}
  if(!this.air&&this.p.z>-8010){this.end(false,'衝出跑道');return}
  const ahead=add(this.p,this.f,this.speed*2.65);
  this.groundAlert=this.air&&(this.agl<95||ahead.y-ground(ahead.x,ahead.z)<110)&&!(this.free&&this.p.z<-7700&&this.pitch>.01);
  if(this.free&&this.gates<this.course.length){
   const gate=this.course[this.gates];
   if(dist(this.p,gate)<242){
    this.gates++;this.fx('gate');this.toast('通過光環　'+this.gates+' / 5',2);
    if(this.gates===5){this.trainingTime=this.time;this.toast('航線完成，可繼續飛行或暫停結算',6);this.fx('success')}
   }
  }
  if(this.air&&this.speed>215&&this.g>3){
   const b=basis(this.yaw,this.pitch,this.bank);
   for(let i=0;i<2;i++){let t=this.trails[i];if(!t.length||this.time-t.at(-1).t>.04)t.push({p:add(add(add(this.p,b.r,i?7.55:-7.55),b.u,-.086),b.f,-3.36),t:this.time})}
  }
  for(let t of this.trails)while(t.length&&this.time-t[0].t>.85)t.shift();
 }
 enemy(dt){
  if(this.respawnAt&&this.time>=this.respawnAt){
   this.respawnAt=0;const f=forward(this.yaw-2.13,.14);
   this.spawn(2,f.x*4800,450,f.z*4800);this.toast('敵方增援進入空域',2);
   if(!this.target)this.pick()
  }
  for(const e of this.craft){
   if(e.hp<=0)continue;
   const age=this.time-e.born,v=sub(this.p,e.p),d=mag(v),k=age*(this.night?.69:.41)+e.id*3.6;
   let alt=(this.night?2710:1520)+sin(k)*190+e.id*120;
   let yaw=.24*sin(k*.77)+clamp(-e.p.x/2200,-.62,.62);
   if(age>(this.night?2:13)||e.id>0||v.z>0){
    const head=atan2(v.x,v.z),side=e.id%2?-1:1;
    yaw=head+side*clamp((2450-d)/1230,0,2.26)+sin(k)*.41;
    alt=clamp(this.p.y+sin(k*.55)*400,660,8190);
   }
   if(d<940&&(!e.extend||this.time>e.extend+3)){
    e.extend=this.time+9.5;e.escape=e.yaw+(e.id%2?.74:-.74);
   }
   if(e.extend>this.time){yaw=e.escape;alt=this.night?2870:2290}
   let test=add(e.p,e.f,940);
   alt=max(alt,ground(test.x,test.z)+490);
   let rate=clamp(wrap(yaw-e.yaw)*1.13,this.night?-.36:-.235,this.night?.36:.235);
   e.yaw=wrap(e.yaw+rate*dt);e.bank=mix(e.bank,rate*3,1-Math.exp(-dt*3.5));
   e.pitch=approach(e.pitch,clamp((alt-e.p.y)/1030,-.37,.52),dt*.22);
   e.f=forward(e.yaw,e.pitch);e.p=add(e.p,e.f,dt*e.v);
   e.p.y=max(e.p.y,ground(e.p.x,e.p.z)+160);
   if(!e.trail.length||this.time-e.trail.at(-1).t>.082)e.trail.push({p:e.p,t:this.time});
   while(e.trail.length&&this.time-e.trail[0].t>2.7)e.trail.shift();
   if(d<29){this.health=0;this.end(false,'空中碰撞');return}
   if(this.time>e.shoot&&d<4900&&d>1050&&!occluded(e.p,this.p)&&!this.rockets.some(m=>m.hostile&&!m.lost)){
    e.shoot=this.time+(this.night?12:19)+Math.random()*4;
    this.launch(e.p,null,unit(v));this.fx('warn');this.nextTone=this.time+.55;
   }
  }
  if(this.target){
   const v=sub(this.target.p,this.p),d=mag(v),can=d<4800&&dot(this.f,unit(v))>cos(.215)&&!occluded(this.p,this.target.p);
   const old=this.lock;this.lock=can?min(1,this.lock+dt*(this.night?.84:1.1)):0;
   if(!old&&can)this.fx('acquire');
   if(old<1&&this.lock===1)this.fx('lock')
  }
 }
 gun(dt){
  if(this.time<this.gunTime)return;
  if(this.ammo<=0){this.toast('機砲彈藥耗盡',1);return}
  this.ammo--;this.shots++;this.shake=max(this.shake,.115);this.gunTime=this.time+.066;this.fx('gun');
  let best=.9993,t=null,aim=add(this.p,this.f,1750);
  for(let e of this.craft){
   if(e.hp<=0)continue;const d=dist(e.p,this.p);if(d>1650||occluded(this.p,e.p))continue;
   const a=add(e.p,e.f,e.v*d/1400),q=dot(unit(sub(a,this.p)),this.f);
   if(q>best||(!t&&d<280&&q>.992)){best=q;t=e;aim=a}
  }
  const b=basis(this.yaw,this.pitch,this.bank);
  aim=add(add(aim,b.r,(Math.random()-.5)*12),b.u,(Math.random()-.5)*12);
  this.lines.push({a:add(add(add(this.p,this.f,12),b.r,this.ammo%2?2:-2),b.u,-1),b:aim,t:0,ttl:mag(sub(aim,this.p))/1800,enemy:t});
 }
 weapons(dt){
  for(let b of this.lines){
   b.t+=dt;if(b.t>=b.ttl&&b.enemy&&dist(b.enemy.p,b.b)<85)this.damage(b.enemy,22);
  }
  this.lines=this.lines.filter(b=>b.t<b.ttl);
  for(const m of this.rockets){
   m.life-=dt;if(m.life<=0)continue;
   if(m.aim&&m.aim.hp<=0){m.life=0;continue}
   const p=m.aim?m.aim.p:this.p,d=dist(p,m.p);
   if(m.hostile&&this.time-this.flareTime<1.15&&d<4100){m.lost=true;m.life=min(m.life,1)}
   if(this.night&&m.aim&&!m.aim.decoy&&d<890&&d>630&&m.life<9.45){
    let e=m.aim;e.decoy=true;m.lost=true;m.life=.65;
    for(let i=0;i<14;i++)this.particle(e.p,add(vec(),forward(e.yaw+PI+(i%2?1:-1)*(.4+Math.random()*.8),Math.random()-.6),140),'flare',2.85,3);
    if(e===this.target)this.lock=0;
    this.toast('敵機投放誘餌，重新鎖定',2.6);this.fx('deny')
   }
   if(!m.lost){
    let int=add(p,m.aim?m.aim.f:this.f,(m.aim?m.aim.v:this.speed)*min(2,d/m.speed)*.85);
    let des=unit(sub(int,m.p));let cosA=dot(des,m.f);
    if(m.hostile&&cosA<-.25){m.lost=true;m.life=.6;this.toast('成功閃避飛彈',1.6)}
    else m.f=unit(add(m.f,sub(des,m.f),min(1,(m.hostile?3.2:10)*dt)));
   }
   m.speed=min(m.hostile?625:1000,m.speed+dt*385);m.p=add(m.p,m.f,dt*m.speed);
   if(!m.trail.length||this.time-m.trail.at(-1).t>.037)m.trail.push({p:m.p,t:this.time});
   if(m.trail.length>44)m.trail.shift();
   if(!m.lost&&dist(p,m.p)<(m.hostile?46:58)){
    m.life=0;
    if(m.hostile){
     this.health=max(0,this.health-(this.night?38:28));this.shake=1;this.hurt=.88;this.fx('boom');this.toast('機體受損　剩餘 '+this.health+'%',2.2);
     if(!this.health)this.end(false,'機體遭擊毀')
    }else this.damage(m.aim,105)
   }else if(m.p.y<ground(m.p.x,m.p.z)){this.boom(m.p,.45);m.life=0}
  }
  this.rockets=this.rockets.filter(m=>m.life>0);this.threat=this.rockets.find(m=>m.hostile&&!m.lost);
  if(!this.missiles&&!this.ammo&&!this.rockets.some(m=>!m.hostile)&&!this.lines.length&&this.kills<this.cfg.count)this.end(false,'彈藥耗盡')
 }
 step(dt,a){
  if(this.ended)return;this.time+=dt;this.shake=max(0,this.shake-dt*1.8);this.hurt=max(0,this.hurt-dt);
  if(!this.completeAt){
   this.move(dt,a);if(this.ended)return;
   if(!this.free){this.enemy(dt);if(a.gun)this.gun(dt);this.weapons(dt)}
  }else{
   this.p=add(this.p,this.f,this.speed*dt);this.p.y=max(this.p.y,ground(this.p.x,this.p.z)+35);
   if(this.time>=this.completeAt)this.end(true,'空域已清除')
  }
  this.alert=this.groundAlert?'地勢過低　拉起機頭':this.stall?'失速　加大推力':this.threat?'飛彈來襲　投放誘餌':'';
  if(this.alert&&this.time>this.nextTone){this.fx('warn');this.nextTone=this.time+(this.threat?.58:1)}
  for(const t of this.puffs){t.life-=dt;t.p=add(t.p,t.v,dt);t.v.y-=(t.type==='smoke'?-6:14)*dt}
  this.puffs=this.puffs.filter(m=>m.life>0);for(const b of this.bursts)b.t+=dt;this.bursts=this.bursts.filter(b=>b.t<1.65)
 }
}
