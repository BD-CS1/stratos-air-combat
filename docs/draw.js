'use strict';
const lime='#a9ffbc',cyan='#78f9ff',amber='#ffbb65',white='#f5faff',danger='#ff6d56';
let factor=1,small=false,portrait=false,compact=false;
function rect(x,y,w,h,c){ui.fillStyle=c;ui.fillRect(x,y,w,h)}
function line(x,y,a,b,c,w=1){
 ui.beginPath();ui.moveTo(x,y);ui.lineTo(a,b);ui.strokeStyle=c;ui.lineWidth=w;ui.stroke()
}
function arc(x,y,r,c,w=1,a=0,b=tau,fill=false){
 if(!(r>0))return;
 ui.beginPath();ui.arc(x,y,r,a,b);
 if(fill){ui.fillStyle=c;ui.fill()}else{ui.strokeStyle=c;ui.lineWidth=w;ui.stroke()}
}
function poly(points,fill,stroke,w=1){
 ui.beginPath();for(let p of points)ui.lineTo(p.x,p.y);ui.closePath();
 if(fill){ui.fillStyle=fill;ui.fill()}
 if(stroke){ui.strokeStyle=stroke;ui.lineWidth=w;ui.stroke()}
}
function txt(str,x,y,px,color=white,align='center',mono=false){
 ui.font='700 '+px+'px '+(mono?'"Consolas","Liberation Mono",monospace':'TC,"PingFang TC",sans-serif');
 ui.textAlign=align;ui.textBaseline='middle';ui.fillStyle=color;
 ui.fillText(str,x,y);
}
function glow(x,y,r,c,p=.8){
 if(r<=.1||x+r<0||x-r>W||y+r<0||y-r>H)return;
 let g=ui.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,'rgba(255,251,225,'+p+')');g.addColorStop(.25,c);g.addColorStop(1,'rgba(255,115,43,0)');
 ui.fillStyle=g;ui.fillRect(x-r,y-r,r*2,r*2);
}
function toCamera(p){const v=sub(p,eye);return vec(dot(v,ax.r),dot(v,ax.u),dot(v,ax.f))}
function path3(pts,fill,stroke,w){
 // Clip convex runway sections crossing the near plane.
 let q=pts.map(toCamera),l=q.at(-1),clipped=[];
 for(let p of q){
  if((p.z>=.9)!==(l.z>=.9)){let t=(.9-l.z)/(p.z-l.z);clipped.push(vec(mix(l.x,p.x,t),mix(l.y,p.y,t),.9))}
  if(p.z>=.9)clipped.push(p);l=p
 }
 if(clipped.length>=3)poly(clipped.map(p=>({x:cx+p.x*focal/p.z,y:cy-p.y*focal/p.z})),fill,stroke,w)
}
function runway(s){
 if(abs(s.p.z+9480)>7500||abs(s.p.x)>3500)return;
 const y=16.6;
 function slab(x,w,z,l,c){path3([vec(x,y,z),vec(x+w,y,z),vec(x+w,y,z+l),vec(x,y,z+l)],c)}
 slab(-55,110,-10965,2950,'#62635d');slab(-43,86,-10960,2940,'#34393f');
 for(let i=0;i<56;i++){
  let z=-10950+i*52;
  slab(-43,86,z,51,i%2?'#48494b':'#454649');
  slab(-.7,1.4,z,23,'#f6f4d9');
  for(let k of [-1,1]){
   slab(k*40,1,z,52,'#ecdab4');
   slab(k*7,2,z,52,'#15181c20');
   let q=project(vec(k*42,17.6,z));
   if(q.z>1){glow(q.x,q.y,clamp(focal/q.z*1.3,3,34),'#ffc5677a');arc(q.x,q.y,clamp(focal/q.z*.25,.65,8),'#fff8c1',0,0,tau,true)}
  }
 }
 for(let k of [-1,1]){
  slab(k*47,1.5,-10925,2880,'#d08b30');
  for(let j=0;j<7;j++){slab(k*(9+j*4),2,-10935,42,'#eee8d6');slab(k*(9+j*4),2,-8095,42,'#eee8d6')}
  for(let j=0;j<3;j++){slab(k*24-3,6,-10700+j*122,30,'#dadcd4');slab(k*24-3,6,-8460+j*122,30,'#dadcd4')}
 }
}
function model(e,s,player=false){
 const p=project(e.p);
 if(p.z<8||p.x< -500||p.x>W+500||p.y< -500||p.y>H+500)return;
 const size=player?1:min(3.7,1.1+max(p.z-90,0)*.00152),zoom=focal/p.z*size;
 if(!player&&zoom<.48){arc(p.x,p.y,1.65,'#192736',1,0,tau,true);return}
 const b=basis(e.yaw,e.pitch,e.bank),v=sub(e.p,eye);
 const local=q=>[dot(q,b.r),dot(q,b.u),dot(q,b.f)];
 const sun=unit(s.night?vec(-.55,.51,.8):vec(.285,s.free?.62:.229,.94));
 const gear=player&&s.free?(!s.air?1:clamp(1-(s.time-s.gearTime)*.55,0,1)):0;
 const roll=player?s.surfaceRoll:0,pull=player?s.surfacePitch:0,brake=player?s.surfaceBrake:0;
 const flap=gear*.255+brake*.395,t=clamp(pull*.25,-.26,.26);
 const cam={
  origin:[dot(v,ax.r)/size,dot(v,ax.u)/size,dot(v,ax.f)/size],right:local(ax.r),up:local(ax.u),forward:local(ax.f),
  skyUp:local(vec(0,1,0)),sun:local(sun),lens:focal,cx,cy,
  power:player?s.throttle:.668,night:s.night,free:s.free,gear,enemy:!player,
  angles:[t-.162*roll,-flap-.08*roll,-.378*roll+brake*.4,0,.378*roll+brake*.4,-flap+.08*roll,t+.162*roll],
  time:s.time,lite:renderScale<.61
 };
 if(player&&s.free&&s.agl<28&&s.p.z<-8000){
  const opacity=clamp(1-(s.p.y-19)*.047,0,1);
  if(opacity>0){
   ui.save();ui.globalAlpha=opacity*.57;
   const points=[[-.04,10.85],[-1,7],[-2,3.9],[-7.64,-2.48],[-7.52,-3.75],[-2.81,-5.51],[-4.91,-7.93],[-4.65,-8.78],[-2.46,-9.42],[-1.55,-8.45],[0,-8.49]];
   const polyline=[...points,...points.slice(1,-1).reverse().map(([x,z])=>[-x,z])];
   path3(polyline.map(([x,z])=>{let w=add(add(e.p,b.r,x),b.f,z);return vec(w.x-s.agl*.35,16.65,w.z-s.agl*.62)}),'#0b111c');
   ui.restore()
  }
 }
 AirRenderer.render(ui,cam)
}
function trail(points,color,opacity,thickness){
 if(points.length<2)return;
 ui.save();ui.lineCap='butt';
 let a=null;
 for(let i=0;i<points.length;i++){
  const b=project(points[i].p);
  if(a&&a.z>2&&b.z>2){
   const t=i/points.length;ui.globalAlpha=opacity*t;
   line(a.x,a.y,b.x,b.y,color,clamp(focal*thickness*(1.62-t)/a.z,.75,16))
  }
  a=b
 }
 ui.restore()
}
function worldDetails(s){
 if(s.free||s.p.z<-4800)runway(s);
 for(let e of s.craft){
  if(e.hp<=0||occluded(eye,e.p))continue;
  trail(e.trail,'#fbf6ed',.6,2.4);model(e,s)
 }
 for(let m of s.rockets){
  trail(m.trail,m.hostile?'#ffd8bc':'#f7f7f7',.69,.97);
  let a=project(m.p);if(a.z<2)continue;
  glow(a.x,a.y,clamp(focal*7/a.z,6,77),'#ff8448b8');arc(a.x,a.y,1.7,'#fff5c9',0,0,tau,true)
 }
 for(let b of s.lines){
  let t=b.t/b.ttl,v=sub(b.b,b.a),p=project(add(b.a,v,t)),q=project(add(b.a,v,max(0,t-.076)));
  if(p.z>.1&&q.z>.1){line(p.x,p.y,q.x,q.y,'#fe9c45a9',4);line(p.x,p.y,q.x,q.y,'#fffed4',1.8)}
 }
 for(let b of s.bursts){
  let a=project(b.p);if(a.z<1)continue;
  let r=clamp(focal*b.scale/a.z,.38,8),f=b.t;
  ui.save();ui.globalAlpha=max(0,1-f/1.65);ui.globalCompositeOperation='screen';
  if(f<.45)arc(a.x,a.y,f*192*r,'#ffbf7c66',1.5);
  glow(a.x,a.y,r*(50+72*f),'#ff6a1ecc');
  glow(a.x,a.y,r*55,'#ffd259df');
  ui.restore()
 }
 for(let p of s.puffs){
  const a=project(p.p);if(a.z<1)continue;
  let life=p.life/p.ttl;
  ui.save();ui.globalAlpha=min(1,life*1.5);
  if(p.type==='smoke'){
   let r=clamp(focal*p.size*(3-2*life)/a.z,3,110);
   let g=ui.createRadialGradient(a.x,a.y,0,a.x,a.y,r);
   g.addColorStop(0,life>.8?'#ff8b24cf':'#2e2924b0');g.addColorStop(1,'#44393600');
   rect(a.x-r,a.y-r,r*2,r*2,g)
  }else{
   const b=project(add(p.p,p.v,p.type==='flare'?-.24:-.1));
   if(b.z>0)line(a.x,a.y,b.x,b.y,p.type==='flare'?'#fce5c3bc':'#ffb75a',1.7);
   glow(a.x,a.y,clamp(focal*p.size/a.z,4,29),'#ff861aef');arc(a.x,a.y,1.55,'#fffdd6',0,0,tau,true)
  }
  ui.restore()
 }
 if(s.free){
  for(let k=min(s.gates+1,s.course.length-1);k>=s.gates;k--){
   let p=s.course[k],a=project(p);
   if(a.z<120||occluded(eye,p))continue;
   const r=focal*242/a.z;
   ui.save();ui.globalAlpha=k===s.gates?1:.48;
   arc(a.x,a.y,r,'#012239a0',7);arc(a.x,a.y,r,'#46f8fc',3.3);
   ui.setLineDash([5,6]);arc(a.x,a.y,r*.93,'#fff',1.3);ui.restore()
  }
 }
 if(s.cam){
  for(const a of s.trails)trail(a,'#faefe3',.46,.46);
  model(s,s,true)
 }
}
function marker(p,color,caption,big=false){
 const v=sub(p,eye),a=project(p),sz=clamp(18*factor,12,27);
 const limx=W*.4,limy=H*(small?.213:.255);
 const away=a.z<=0;
 if(away||abs(a.x-cx)>limx||abs(a.y-cy)>limy){
  const x=dot(v,ax.r),y=-dot(v,ax.u),angle=atan2(y+(away?-abs(a.z)*.11:0),x);
  let dx=cos(angle),dy=sin(angle),d=min(limx/max(.00001,abs(dx)),limy/max(.00001,abs(dy)));
  let X=cx+dx*d,Y=cy+dy*d;
  if(portrait&&abs(X-cx)>W*.29&&abs(Y-cy)<62)Y=cy+(Y<cy?-74:74);
  ui.save();ui.translate(X,Y);ui.rotate(angle);
  poly([{x:sz,y:0},{x:-sz*.55,y:-sz*.64},{x:-sz*.23,y:0},{x:-sz*.55,y:sz*.64}],color,'#10131f',1.2);ui.restore();
  txt(caption,clamp(X,53,W-53),Y+(dy>0?-1:1)*(sz+11),small?12:14,color);
  return null
 }
 return a
}
function targets(s){
 ui.save();ui.shadowColor='#021520';ui.shadowBlur=3;
 const size=small?12:14;
 if(s.free&&s.gates<s.course.length){
  const p=s.course[s.gates],a=marker(p,cyan,'光環 '+(s.gates+1));
  if(a){
   let d=(dist(p,s.p)/1000).toFixed(1);
   if(!small||s.tipTime<s.time)txt('0'+(s.gates+1)+'   '+d+' KM',a.x,a.y-min(H*.19,242*focal/a.z+20),size,cyan,'center',true)
  }
 }
 for(const e of s.craft){
  if(e.hp<=0)continue;
  const active=e===s.target,locked=active&&s.lock===1;
  const color=locked?lime:active?amber:danger;
  let d=dist(e.p,s.p),msg=(d/1000).toFixed(2)+' KM',a=marker(e.p,color,msg,active);
  if(!a)continue;
  const m=clamp(focal*13/a.z,small?11:17,47),r=active?m+5:m;
  const blocked=occluded(s.p,e.p);
  ui.save();ui.translate(a.x,a.y);
  ui.strokeStyle=color;ui.lineWidth=active?2:1.5;
  if(!active){ui.rotate(PI/4);ui.strokeRect(-r*.73,-r*.73,r*1.46,r*1.46);ui.restore();continue}
  for(let t=0;t<4;t++){
   ui.rotate(PI*.5);ui.beginPath();ui.moveTo(-r,-r*.4);ui.lineTo(-r,-r);ui.lineTo(-r*.4,-r);ui.stroke()
  }
  if(s.lock>0)arc(0,0,r*.92,color,1.45,-PI*.5,-PI*.5+tau*s.lock);
  const st=blocked?'地形遮蔽':locked?(touch?'已鎖定':'已鎖定  [F]'):s.lock>0?'鎖定中':d>4800?'超出射程':'BANDIT 0'+(e.id+1);
  
  const y=-r-16;
  rect(-47,y-11,94,21,'#0b161bd6');txt(st,0,y,size,color);
  rect(-36,r+4,72,20,'#0b161b91');txt(msg,0,r+14,size,color,'center',true);ui.restore();
  if(d<1650&&!blocked){
   let g=project(add(e.p,e.f,e.v*d/1400));
   if(g.z>0&&hypot(a.x-g.x,a.y-g.y)>9){line(a.x,a.y,g.x,g.y,'#fbfbf773');arc(g.x,g.y,5.2,white,1.5)}
  }
 }
 ui.restore()
}
function attitude(s){
 ui.save();ui.translate(cx,cy);ui.rotate(-s.viewBank);
 const q=clamp(factor,.74,1.35);
 const len=min(W*(portrait?.225:.136),175*q);
 ui.globalAlpha=.83;ui.shadowColor='#004329';ui.shadowBlur=3;
 for(let a=-80;a<=80;a+=10){
  let delta=s.pitch-a*rad;if(abs(delta)>.6)continue;
  let y=focal*Math.tan(delta);if(abs(y)>H*.221)continue;
  let color=a===0?'#c1ffd4db':'#aeffcbbe',off=len*.51;
  for(let sign of [-1,1]){
   let x=off*sign,x2=len*sign;
   if(a<0)ui.setLineDash([4,5]);
   line(x,y,x2,y,color,a===0?1.75:1.25);ui.setLineDash([]);
   line(x2,y,x2,y+(a<0?-6:6)*q,color,1.2);
   if(!small||a!==0)txt(String(a),x2+sign*16*q,y,max(11,12*q),color,'center',true)
  }
 }
 ui.restore();
 if(!s.free){
  const r=focal*Math.tan(.215);
  ui.save();ui.setLineDash([10,8]);arc(cx,cy,r,'#c7ffdb50',1.15);ui.restore()
 }
 ui.save();ui.translate(cx,cy);ui.shadowColor='#14292d';ui.shadowBlur=3;
 arc(0,0,8*q,lime,1.6);arc(0,0,1.8*q,lime,0,0,6.29,true);
 for(let x of [-1,1])line(x*8*q,0,x*28*q,0,lime,2);
 line(0,-8*q,0,-18*q,lime,1.8);
 ui.restore();
}
function compass(s){
 let width=min(395*factor,W*.4),px=width/64;
 let h=wrap(s.yaw)/rad;if(h<0)h+=360;
 let y=small?25:45*factor;
 ui.save();ui.translate(W/2,y);ui.shadowColor='#0b2022';ui.shadowBlur=3;
 for(let k=Math.floor(h/5)*5-30;k<h+32;k+=5){
  const v=(k+360)%360,x=(k-h)*px;
  if(abs(x)<23||abs(x)>width/2)continue;
  line(x,0,x,v%10?4:8,lime,1.4);
  if(v%10===0)txt(({0:'N',90:'E',180:'S',270:'W'})[v]||String(v).padStart(3,'0'),x,-11,small?11:13,lime,'center',true)
 }
 rect(-23,-22,46,26,'#0b212aac');ui.strokeStyle=lime;ui.lineWidth=1.1;ui.strokeRect(-23,-22,46,26);
 txt(String(Math.round(h)%360).padStart(3,'0'),0,-8,small?15:18,lime,'center',true);
 poly([{x:-5,y:11},{x:0,y:6},{x:5,y:11}],lime);
 ui.restore()
}
function tapes(s){
 const f=clamp(factor,.8,1.45),w=75*f,h=34*f,span=min(W*.286,H*.51),y=cy;
 const velocity=s.speed*3.6;
 ui.save();ui.shadowColor='#081b12';ui.shadowBlur=3;
 for(let k of [-1,1]){
  let right=k>0,x=cx+span*k,v=right?s.p.y:velocity,base=right?50:20;
  let clr=(right?s.groundAlert:s.stall)?danger:lime;
  if(portrait)x=right?W-w*.6:w*.6;
  for(let j=Math.floor(v/base)-5;j<Math.ceil(v/base)+5;j++){
   let d=(v/base-j)*14*f;if(abs(d)>H*.126||abs(d)<h*.66||j<0)continue;
   const x1=x-k*w*.49;line(x1,y+d,x1+(j%2?6:14)*k,y+d,clr,1);
   if(!(j%2)&&!small)txt(String(j*base),x+7*k,y+d,12*f,clr,'center',true)
  }
  rect(x-w*.5,y-h*.5,w,h,'#071f23b0');ui.strokeStyle=clr;ui.lineWidth=1.45;ui.strokeRect(x-w*.5,y-h*.5,w,h);
  txt(Math.round(v).toString(),x,y+1,22*f,clr,'center',true);
  txt(right?'ALT  M':'KM/H',x,y-H*.127-14*f,max(12,13*f),clr,'center',true);
  if(!small)txt(right?'AGL '+Math.round(s.agl):'M '+(s.speed/340).toFixed(2),x,y+H*.127+16*f,max(12,13*f),clr,'center',true);
 }
 ui.restore()
}
function radar(s,x,y,r){
 ui.save();ui.translate(x,y);
 arc(0,0,r,'#041817da',1,0,tau,true);arc(0,0,r,'#7eeacc9c',1.25);
 for(let j=1;j<3;j++)arc(0,0,r*j/3,'#7eeacc44');
 for(let j=0;j<4;j++){ui.rotate(PI/2);line(0,0,0,r,'#80f0dd4d');line(0,r*.88,0,r,'#9afeef')}
 ui.beginPath();ui.moveTo(0,0);ui.arc(0,0,r,-2.22,-.92);ui.closePath();ui.fillStyle='#65ebbf22';ui.fill();ui.strokeStyle='#91fdd18c';ui.stroke();
 ui.save();ui.rotate(s.time*1.79);line(0,0,0,r,'#7effc53f');ui.restore();
 const pts=s.free?s.course.slice(s.gates).map(p=>({p,hp:1})):s.craft;
 for(const e of [...pts,...s.rockets.filter(m=>m.hostile&&!m.lost)]){
  if(e.hp<=0)continue;
  const v=sub(e.p,s.p),ang=atan2(v.x,v.z)-s.yaw;
  const rr=clamp(hypot(v.x,v.z)/8000,.11,.89)*r;
  let xx=sin(ang)*rr,yy=-cos(ang)*rr;
  const c=e.hostile?amber:s.free?cyan:danger;
  arc(xx,yy,e.hostile?2.6:3.3,c,0,0,tau,true);if(e===s.target)arc(xx,yy,6.4,amber,1.1)
 }
 poly([{x:0,y:-6},{x:-5,y:5},{x:0,y:2},{x:5,y:5}],lime);ui.restore()
}
function cockpit(s){
 const w=max(W*1.045,H*.98),h=min(w/3,H*(portrait?.248:.45));
 const x=(W-w)/2,y=H-h*(portrait?1.08:.94)-(portrait&&touch?max(0,min(97,H*.109)):0);
 const tint=ui.createLinearGradient(0,0,0,H);
 tint.addColorStop(0,'#0b30431a');tint.addColorStop(.63,'#5986a000');tint.addColorStop(1,'#06182675');
 rect(0,0,W,H,tint);
 if(!portrait){
  const x1=W*.5,hw=min(W*.203,H*.365);
  poly([{x:x1-hw,y:H*.85},{x:x1-hw*.89,y:H*.192},{x:x1-hw*.7,y:H*.128},{x:x1+hw*.7,y:H*.128},{x:x1+hw*.89,y:H*.192},{x:x1+hw,y:H*.85}],'#11524114','#b7fffa4a',1.7);
  line(x1-hw*.69,H*.129,x1+hw*.69,H*.129,'#bef9ee66',2)
 }
 ui.drawImage(images.pit,x,y,w,h);
 if(portrait)rect(0,y+h-1,W,H-(y+h)+2,'#050a11');
 const sw=w*.209,sh=h*.331,sx=cx-sw/2,sy=y+h*.398;
 rect(sx,sy,sw,sh,'#041319');
 if(!portrait&&sh>89&&sw>230){
  radar(s,cx,sy+sh*.5,sh*.454);
  txt('RDR',sx+10,sy+17,14,cyan,'left',true);txt('8 KM',sx+10,sy+36,13,lime,'left',true);
  txt(s.free?'NAV':'A/A',sx+sw-10,sy+17,14,cyan,'right',true);
  txt(Math.round(s.throttle*100)+'%',sx+sw-10,sy+sh-19,15,lime,'right',true);
  txt('THR',sx+sw-10,sy+sh-38,12,cyan,'right',true);
  txt(s.g.toFixed(1)+' G',sx+10,sy+sh-19,14,lime,'left',true)
 }else radar(s,cx,sy+sh*.5,sh*.46)
}
function statusBar(s){
 const q=clamp(factor,.87,1.3),xx=small?15:26*q,yy=small?14:24*q;
 const per=clamp(s.health/100,0,1);
 ui.save();
 let g=ui.createLinearGradient(0,0,0,H*.21);g.addColorStop(0,'#000d1b92');g.addColorStop(1,'#020b1300');
 rect(0,0,W,H*.21,g);
 ui.shadowColor='#040e1a';ui.shadowBlur=4;
 const info=s.free?'光環 '+s.gates+'/5':'擊落 '+s.kills+'/'+s.cfg.count;
 if(portrait){
  txt(s.cfg.name,xx,yy+7,16,white,'left');txt(info,xx,yy+31,13,white,'left');
  rect(xx,yy+48,83,4,'#14303b');rect(xx,yy+48,83*per,4,lime);
  txt('推力 '+Math.round(s.throttle*100)+'%',xx,yy+70,13,lime,'left');
  if(!s.free)txt('彈 '+s.missiles+'  砲 '+s.ammo+'  誘 '+s.flares,W-13,yy+53,13,white,'right')
 }else{
  rect(xx,yy,3,small?21:27*q,'#ff803b');
  txt(s.cfg.name,xx+13,yy+12*q,20*q,white,'left');
  txt(info,xx+118*q,yy+14*q,15*q,white,'left');
  txt(timeText(s.time)+'   /   '+(s.cam?'機外視角':'座艙視角'),xx,yy+42*q,max(12,14*q),'#e9f4ff','left');
  if(!small){
   let off=yy+71*q;
   txt('機體',xx,off,14*q,white,'left');rect(xx+45*q,off-3*q,103*q,6*q,'#182c36ba');
   rect(xx+45*q,off-3*q,103*q*per,6*q,per>.4?lime:danger);txt(s.health+'%',xx+157*q,off,14*q,white,'left',true);
  }else{rect(xx,yy+53,86,4,'#16343c');rect(xx,yy+53,86*per,4,lime)}
  const tx=W-xx;
  if(!s.free){
   const counts=['飛彈   '+String(s.missiles).padStart(2,'0'),'機砲   '+s.ammo,'誘餌   '+String(s.flares).padStart(2,'0')];
   for(let j=0;j<3;j++)txt(counts[j],tx,(small?67:84*q)+j*(small?18:24*q),max(13,15*q),j===0&&s.lock===1?lime:white,'right')
  }
  txt('推力 '+Math.round(s.throttle*100)+'%'+(small?'':'    '+s.g.toFixed(1)+' G'),xx,yy+(small?74:97*q),max(12,14*q),s.throttle>.93?amber:lime,'left');
 }
 if(s.cam&&!touch)radar(s,xx+67*q,H-(small?93:121)*q,(small?46:67)*q);
 if(s.cam&&touch&&portrait)radar(s,W/2,H*.758,min(44,W*.113));
 if(s.cam&&touch&&!portrait)radar(s,W*.318,H-.139*H,min(48,H*.106));
 if(!touch&&!portrait&&H>385){
  let hh=small?32:39;
  let tip=pitchKeys()+'     ← →  轉向     W S  推力     SHIFT  追蹤'+(s.free?'光環     C  視角     ESC  暫停':'     TAB  目標     F  飛彈     空白  機砲     X  誘餌     C  視角');
  if(s.opts.manual)tip=tip.replace('轉向','滾轉');
  rect(0,H-hh,W,hh,'#030c16bd');
  txt(tip,W/2,H-hh/2,min(15*q,W/67),'#deebf4')
 }
 const warning=s.alert;
 let tip=warning||(s.tipTime>s.time?s.tip:s.braking?'減速板開啟':s.follow?'輔助追蹤中':s.opts.manual?'手動滾轉':'');
 const pitch=pitchMapping();
 const raise=touch?pitch.raise:'按 '+pitch.raiseKey;
 if(!s.air){
  tip=s.speed>=72?raise+' 抬頭起飛':s.groundTimer>9?'加大推力，'+raise+' 抬頭起飛':'時速 260 公里後，'+raise+' 抬頭起飛';
 }else if(s.groundAlert&&Math.abs(s.bank)<1.3)tip='地勢過低　'+raise+' 抬頭';
 if(tip){
  let font=small?13:clamp(16*q,14,20),y=portrait?H*.187:H*(small?.195:.165);
  if(s.threat&&warning.includes('飛彈')){const d=dist(s.p,s.threat.p);let w='飛彈來襲  '+(d/1000).toFixed(1)+' KM   '+(d>4100?'準備誘餌':s.flares===0?'誘餌耗盡':touch?'投放誘餌':'投放誘餌  [X]');tipLabel(w,y,font,true)}
  else tipLabel(tip,y,font,!!warning)
 }
 ui.restore();
}
function tipLabel(tip,y,font,warn){
 ui.font='700 '+font+'px TC,sans-serif';
 let length=ui.measureText(tip).width+32;
 rect(cx-length/2,y-font, length,2*font,warn?'#a12a14ea':'#081926bc');
 txt(tip,cx,y,font,warn?'#fff3cf':'#f4f9fc');
}
function draw(s){
 camera(s);factor=clamp(min(W/1280,H/780),.74,1.5);small=H<570||W<790;portrait=W<H;compact=H<450;
 paintSky(s);drawGround(s);ui.clearRect(0,0,W,H);
 worldDetails(s);
 let v=ui.createRadialGradient(cx,cy,H*.25,cx,cy,hypot(W,H)*.59);v.addColorStop(0,'#00000000');v.addColorStop(1,s.hurt>0?'#bc2113af':'#02111f60');rect(0,0,W,H,v);
 if(!s.cam)cockpit(s);
 if(abs(s.load)>.04){
  const over=s.load>0;
  const g=ui.createRadialGradient(cx,cy,0,cx,cy,hypot(H,W)*.6);
  g.addColorStop(0,over?'#00000010':'#8c100010');g.addColorStop(.57,over?'#00000088':'#8c10008b');g.addColorStop(1,over?'#000000ef':'#8c1000eb');
  ui.save();ui.globalAlpha=abs(s.load);rect(0,0,W,H,g);ui.restore()
 }
 attitude(s);tapes(s);statusBar(s);if(!portrait)compass(s);targets(s)
}
