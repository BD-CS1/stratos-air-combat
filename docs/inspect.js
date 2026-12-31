'use strict';
// No flight inputs or saved preferences are modified by the 3D viewer.
(()=>{
 const canvas=$('turntable'),g=canvas.getContext('2d'),room=$('aircraft'),preset={
  front:[2.32,.359],side:[PI*.5,.063],aft:[.596,.395],top:[0,PI*.4995]
 };
 let angle,pitch,zoom,heat,view,redraw=0,stopTimer,moving=false;
 const pointers=new Map(),coords=p=>[p.x,p.y,p.z];
 function show(){
  redraw=0;if(mode!=='inspect')return;
  const w=innerWidth,h=innerHeight,d=min(devicePixelRatio||1,2,sqrt(4100000/(w*h)));
  if(canvas.width!==Math.floor(w*d)||canvas.height!==Math.floor(h*d)){canvas.width=w*d;canvas.height=h*d}
  g.setTransform(d,0,0,d,0,0);
  const b=basis(angle,-pitch,0),portrait=w<h;
  const horizon=h*(.47-.28*sin(pitch));
  let grad=g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'#050d16');grad.addColorStop(horizon/h*.78,'#192c3c');
  grad.addColorStop(horizon/h,'#334554');grad.addColorStop(horizon/h+.09,'#354352');
  grad.addColorStop(.85,'#101a26');grad.addColorStop(1,'#050e18');
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  function pool(x,y,a,b,color){
   g.save();g.translate(x,y);g.scale(a,b);
   const G=g.createRadialGradient(0,0,0,0,0,1);
   G.addColorStop(0,color);G.addColorStop(1,'#08122000');
   g.fillStyle=G;g.fillRect(-1,-1,2,2);g.restore()
  }
  pool(w*.62,horizon,w*.58,h*.57,'#aed6f8a6');pool(.14*w,horizon,w*.57,h*.55,'#78493465');
  const sun=unit(add(add(add(vec(),b.r,-.48),b.u,.69),b.f,.462));
  const cam={right:coords(b.r),up:coords(b.u),forward:coords(b.f),origin:[0,0,37],
   skyUp:[0,1,0],sun:coords(sun),show:true,moving,time:performance.now()/1000,lens:37,cx:0,cy:0,
   gear:0,night:false,free:!heat,power:heat?1:0,enemy:false,pixelRatio:d};
  const extrema=[[0,-.22,10.85],[0,1.81,4.48],[0,-1,-1.5],[0,-.1,-8.65]];
  for(let k of [-1,1]){
   for(let [x,y,z] of [[7.64,-.09,-2.47],[7.49,-.1,-3.83],[4.9,-.25,-8.4],[2.46,-.144,-9.42],
    [3.3,3.51,-5.73],[3.3,3.51,-7.35],[2.12,.14,3.823],[1.06,-.822,-8.44],[1.58,-.95,3.41]])extrema.push([k*x,y,z])
  }
  const bounds=extrema.map(p=>AirRenderer.point(cam,...p)),xs=bounds.map(p=>p.x),ys=bounds.map(p=>p.y);
  const l=min(...xs),r=max(...xs),top=min(...ys),back=max(...ys),depth=clamp((h-176)/h,.51,.689);
  const magnify=zoom*min((w*(w<780&&portrait?.906:.766))/(r-l),h*depth/(back-top),min(w,h*1.72)*.054);
  cam.cx=w*(w<780&&portrait?.5:.49)-(l+r)*.5*magnify;
  cam.cy=h*(portrait?.494:.505)-(top+back)*.5*magnify;cam.lens*=magnify;
  const floor=AirRenderer.point(cam,0,-1.88,0);
  const shadow=(x,y,wid,hei,alpha)=>pool(x,y,wid,hei,'rgba(0,4,11,'+alpha+')');
  const base=max(horizon+h*.06,floor.y),proj=(r-l)*magnify;
  shadow(floor.x,base,proj*.667,magnify*(1.63+6*abs(sin(pitch))),.63);
  shadow(floor.x,base,proj*.507,magnify*(.76+4*abs(sin(pitch))),.82);
  if(pitch>-.04)for(let i of [-1,0,1]){
   const foot=AirRenderer.point(cam,i*4,-1.89,i?-2.8:0);
   shadow(foot.x,max(foot.y,horizon+h*.02),magnify*(i?3.95:6),magnify*(.65+(i?2:3.6)*abs(sin(pitch))),.69)
  }
  if(heat){
   const tip=AirRenderer.point(cam,0,-.2,-9.6);
   pool(tip.x,tip.y,magnify*6,magnify*4,'#fe752953')
  }
  const vignette=g.createRadialGradient(w*.485,h*.49,min(w,h)*.214,w*.5,h*.5,hypot(w,h)*.559);
  vignette.addColorStop(0,'#030a1000');vignette.addColorStop(.87,'#030a1063');vignette.addColorStop(1,'#040911ca');
  g.fillStyle=vignette;g.fillRect(0,0,w,h);
  AirRenderer.render(g,cam)
 }
 function request(fast=false){
  if(fast){moving=true;clearTimeout(stopTimer);stopTimer=setTimeout(()=>{moving=false;request()},135)}
  if(!redraw&&mode==='inspect')redraw=requestAnimationFrame(show);
  all('[data-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===view)));
  $('burner').setAttribute('aria-pressed',String(heat));
  $('jetZoomIn').disabled=zoom>=1.88;$('jetZoomOut').disabled=zoom<=.66
 }
 function setView(name){
  view=name;[angle,pitch]=preset[name];zoom=1;
  if(name==='front'||name==='side')heat=false;
  request()
 }
 function leave(){
  if(mode!=='inspect')return;
  clearTimeout(stopTimer);cancelAnimationFrame(redraw);redraw=0;pointers.clear();
  room.hidden=true;$('hangar').hidden=false;mode='home';$('viewAir').focus({preventScroll:true});fx('tap')
 }
 function scaleBy(f){zoom=clamp(zoom*f,.66,1.88);request(true)}
 function orbit(dx,dy){angle=wrap(angle+dx);pitch=clamp(pitch+dy,-1.56,1.57);view='';request(true)}
 $('viewAir').onclick=()=>{
  if(mode!=='home'||page||loading)return;
  AirRenderer.prepare();fx('tap');mode='inspect';$('hangar').hidden=true;room.hidden=false;
  moving=false;heat=false;setView('front');canvas.focus({preventScroll:true})
 };
 $('leaveAir').onclick=leave;
 $('jetZoomIn').onclick=()=>scaleBy(1.2);$('jetZoomOut').onclick=()=>scaleBy(1/1.2);
 $('jetReset').onclick=()=>setView('front');
 all('[data-view]').forEach(el=>el.onclick=()=>setView(el.dataset.view));
 $('burner').onclick=()=>{heat=!heat;if(heat&&cos(angle)<.42)setView('aft');else request()};
 canvas.onwheel=e=>{e.preventDefault();scaleBy(Math.exp(-clamp(e.deltaY,-175,175)*.00158))};
 canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])};
 canvas.onpointermove=e=>{
  const last=pointers.get(e.pointerId);if(!last)return;
  const f=[e.clientX,e.clientY],other=[...pointers.entries()].find(([k])=>k!==e.pointerId);
  if(other){
   const p=other[1],distance=v=>max(16,hypot(v[0]-p[0],v[1]-p[1]));
   scaleBy(distance(f)/distance(last))
  }else{
   const speed=4.96/max(380,min(innerWidth,innerHeight*1.5));
   orbit((f[0]-last[0])*speed,(f[1]-last[1])*speed)
  }
  pointers.set(e.pointerId,f)
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
 window.addEventListener('resize',()=>{if(mode==='inspect')request()});
 document.addEventListener('keydown',e=>{
  if(mode!=='inspect'||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='Escape'){e.preventDefault();leave();return}
  if(e.code==='Tab'){
   const list=[canvas,...all('#aircraft button').filter(b=>!b.disabled)];
   if(e.shiftKey&&list[0]===document.activeElement){e.preventDefault();list.at(-1).focus()}
   else if(!e.shiftKey&&list.at(-1)===document.activeElement){e.preventDefault();list[0].focus()}
   return
  }
  if(e.code.startsWith('Arrow')){
   e.preventDefault();orbit(e.code==='ArrowLeft'?-.09:e.code==='ArrowRight'?.09:0,e.code==='ArrowUp'?.075:e.code==='ArrowDown'?-.075:0)
  }else if(['Equal','Minus','NumpadAdd','NumpadSubtract'].includes(e.code)){
   e.preventDefault();scaleBy(e.code==='Equal'||e.code==='NumpadAdd'?1.1:1/1.1)
  }
 })
})();
