'use strict';
// Continuous, repeating world. Render and simulation use the same height field.
const byId=id=>document.getElementById(id),sea=byId('world'),sky=byId('sky'),hud=byId('hud');
let terrain,atlas,gl,sw,ctx=sky.getContext('2d',{alpha:false}),ui=hud.getContext('2d');
let W=0,H=0,D=1,focal,cx,cy,eye,ax,renderScale=1;
const images={};
function loadImage(key){
 const img=new Image();images[key]=img;img.src='media/'+key+(key==='height'?'.png':'.webp');
 return img.decode();
}
function pixels(im){
 let c=document.createElement('canvas');c.width=im.width;c.height=im.height;let g=c.getContext('2d');g.drawImage(im,0,0);
 return g.getImageData(0,0,c.width,c.height).data;
}
function ground(x,z){
 x=x/32+512;z=z/32+512;
 const i=Math.floor(x),k=Math.floor(z),a=i&1023,b=(i+1)&1023,c=(k&1023)<<10,d=((k+1)&1023)<<10;
 return mix(mix(terrain[a+c],terrain[b+c],x-i),mix(terrain[a+d],terrain[b+d],x-i),z-k)
}
function occluded(a,b){
 const l=dist(a,b),steps=min(75,Math.floor(l/90));
 for(let i=1;i<steps;i++){const t=i/steps;if(ground(mix(a.x,b.x,t),mix(a.z,b.z,t))>mix(a.y,b.y,t))return true}return false
}
let assetsReady;
function loadAssets(){
 return assetsReady||=(async()=>{
  await Promise.all(['height','albedo','sky','pit','aurora'].map(loadImage));
  const v=pixels(images.height);terrain=new Uint16Array(1024*1024);
  for(let i=0;i<terrain.length;i++)terrain[i]=v[i*4]*16;
  initTerrain();
  AirRenderer.prepare();
 })().catch(err=>{assetsReady=null;throw err})
}
function camera(s){
 let r=innerWidth,h=innerHeight,d=min(devicePixelRatio||1,1.65);
 if(r!==W||H!==h||d!==D){
  W=r;H=h;D=d;
  for(const c of [sky,hud]){c.width=W*D;c.height=H*D}
  ctx.setTransform(D,0,0,D,0,0);ui.setTransform(D,0,0,D,0,0);
 }
 let scale=min(D,Math.sqrt((gl?2650000:510000)*renderScale/(W*H)));
 if(sea.width!==Math.floor(W*scale)||sea.height!==Math.floor(H*scale)){
  sea.width=Math.floor(W*scale);sea.height=Math.floor(H*scale);
  if(!gl){sw.img=sw.c.createImageData(sea.width,sea.height);sw.colors=new Uint32Array(sw.img.data.buffer);sw.z=new Float32Array(sw.colors.length)}
 }
 const shake=s.shake*min(7,H*.01);
 focal=min(W*1.18,max(W*.565,H*.96));
 cx=W*.5+shake*(Math.random()-.5);cy=H*(s.cam?(W<H?.411:.382):.446)+shake*(Math.random()-.5);
 let yaw=s.yaw,pitch=s.pitch,bank=s.bank;
 s.viewBank=s.cam?bank-.42*sin(bank):bank;
 ax=basis(yaw,pitch,s.viewBank);
 eye=s.p;
 if(s.cam){
   const ratio=W/H,tilt=sin(bank),offset=ratio<1?8.33:8.163-.656*abs(tilt);
   const distance=focal/min(W*.0375,H*(typeof touch!=="undefined"&&touch&&ratio>1?.0335:.0371));
   eye=add(add(add(s.p,ax.f,-distance),ax.u,offset),ax.r,-1.28*tilt);
   eye.y=max(eye.y,ground(eye.x,eye.z)+2.8);
 }

}
function project(p){
 const v=sub(p,eye),z=dot(v,ax.f),f=focal/max(.1,z);
 return {x:cx+dot(v,ax.r)*f,y:cy-dot(v,ax.u)*f,z};
}
function paintSky(s){
 const n=s.night,free=s.free,im=n?images.aurora:images.sky;
 const m=Math.hypot(W,H)*1.28;
 ctx.save();ctx.translate(cx,cy);ctx.rotate(-s.viewBank);
 let yy=focal*Math.tan(clamp(s.pitch,-1.22,1.22)),haze=n?'#637994':free?'#dae7ef':'#f5ccb0';
 const bright=clamp(.5+cos(s.yaw-.46)*.5,0,1);
 const gradient=ctx.createLinearGradient(0,yy-m*.72,0,yy+m*.48);
 gradient.addColorStop(0,n?'#0a153d':'#194784');gradient.addColorStop(.59,haze);gradient.addColorStop(1,n?'#0a1629':'#355266');
 ctx.fillStyle=gradient;ctx.fillRect(-m,-m,2*m,2*m);
 const stretch=focal*3.35,st=stretch/3;
 const bottom=yy+.066*st;
 let u=(s.yaw/tau+.25)%1;if(u<0)u++;
 for(let k=-2;k<=3;k++){
  const x=(k-u*2)*stretch;
  if(x>m||x+stretch< -m)continue;
  ctx.save();ctx.translate(x+(k%2?stretch:0),bottom);ctx.scale(k%2?-1:1,1);
  ctx.drawImage(im,-1,-st,stretch+2,st);ctx.restore()
 }
 let grad=ctx.createLinearGradient(0,yy-st*.88,0,yy-st*.14);
 grad.addColorStop(0,n?'#061238':'#154682');grad.addColorStop(.22,n?'#04183b44':'#19498822');grad.addColorStop(.95,'#34558800');
 ctx.fillStyle=grad;ctx.fillRect(-m,yy-st*1.2,2*m,st*1.2);
 grad=ctx.createLinearGradient(0,yy-st*.12,0,yy+st*.066);
 grad.addColorStop(0,haze+'00');grad.addColorStop(.8,haze);ctx.fillStyle=grad;ctx.fillRect(-m,yy-st*.12,2*m,st*.29);
 if(!n){
  let a=wrap(.29-s.yaw);
  if(!free){
   let tint=ctx.createLinearGradient(0,yy-st*.6,0,yy);
   tint.addColorStop(0,'#29396929');tint.addColorStop(.73,'#ff90413b');tint.addColorStop(1,'#ffac6873');ctx.fillStyle=tint;ctx.fillRect(-m,-m,m*2,m*2);
  }
  const x=Math.tan(clamp(a,-1.48,1.48))*focal,py=yy-focal*(free?.48:.166);
  if(abs(x)<m&&abs(py)<m){
   let size=focal*(free?.19:.44);
   let g=ctx.createRadialGradient(x,py,0,x,py,size);g.addColorStop(0,'#fffff9');g.addColorStop(.038,'#fffce1');g.addColorStop(.07,free?'#fffae6bb':'#fff2b7ed');g.addColorStop(.28,free?'#fff2e948':'#ffbd668f');g.addColorStop(1,'#ff9e4100');
   ctx.globalCompositeOperation='screen';ctx.fillStyle=g;ctx.fillRect(x-size,py-size,size*2,size*2);ctx.globalCompositeOperation='source-over'
  }
  if(!free&&bright<1){ctx.fillStyle='rgba(26,50,83,'+((1-bright)*.42)+')';ctx.fillRect(-m,-m,m*2,m*2)}
 }
 ctx.restore();
}
// A viewer-centred nested grid keeps detail near the camera and reaches a hazy horizon.
let side,grid,indexData,distances;
function makeMesh(){
 const half=gl?125:62;side=half*2+1;
 grid=new Float32Array(side*side*3);indexData=new Uint16Array((side-1)*(side-1)*6);
 // WebGL 1 element indices cannot exceed 65535.

 let n=0;
 for(let j=0;j<side-1;j++)for(let i=0;i<side-1;i++){
  const k=j*side+i;
  indexData[n++]=k;indexData[n++]=k+side;indexData[n++]=k+1;
  indexData[n++]=k+1;indexData[n++]=k+side;indexData[n++]=k+side+1
 }
 distances=new Float32Array(side);const c=(side-1)/2;
 for(let i=-c;i<=c;i++)distances[i+c]=Math.round((i*(gl?32:63)+19500*Math.pow(i/c,3))/32)*32;
}
let rw,sh,uniforms;
function initTerrain(){
 gl=sea.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 makeMesh();
 if(!gl){sw={c:sea.getContext('2d'),v:new Float32Array(grid.length*2)};atlas=new Uint32Array(pixels(images.albedo).buffer);return}
 let g=gl;
 function compile(type,src){
  let shader=g.createShader(type);g.shaderSource(shader,src);g.compileShader(shader);
  if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader));return shader
 }
 sh=g.createProgram();
 g.attachShader(sh,compile(g.VERTEX_SHADER,`
 attribute vec3 site;
 uniform vec3 eye,side,up,look;
 uniform vec4 lens;
 varying highp vec3 pos;
 void main(){
   vec3 p=site-eye;float z=dot(p,look);
   gl_Position=vec4(dot(p,side)*lens.x+lens.z*z,dot(p,up)*lens.y+lens.w*z,1.00016*z-4.,z);
   pos=site;
 }`));
 g.attachShader(sh,compile(g.FRAGMENT_SHADER,`
 precision highp float;
 varying vec3 pos;
 uniform vec3 eye,fog;
 uniform sampler2D atlas;
 uniform float time,mode;
 void main(){
  vec2 uv=pos.xz/32768.+.50024;
  vec3 view=pos-eye;float d=length(view);vec3 ray=view/d;
  vec3 tex=texture2D(atlas,uv).rgb;
  float height=pos.y;
  float facing=clamp(dot(ray.xz,vec2(.286,.958)),0.,1.);
  float glare=pow(facing,12.);
  if(height<0.2){
    vec2 q=pos.xz;
    float crest=texture2D(atlas,q*vec2(.00035,.0014)+time*.003).r;
    float w=clamp(1.-abs(ray.y),0.,1.);
    vec3 water=mix(tex,vec3(.39,.57,.71),w*w*.5);
    water+=vec3(.09,.11,.11)*(crest-.23);
    float spec=pow(facing,50.)*smoothstep(.1,.5,crest);
    if(mode<.5)water+=vec3(1.,.57,.28)*(spec+.23*glare);
    tex=water;
  }else{
    float det=texture2D(atlas,(pos.xz+height*.37)/1950.).r;
    tex*=.92+.36*det;
  }
  if(mode<.5){tex=tex*vec3(1.15,1.,.94)+vec3(.012,.025,.065)+vec3(.075,.033,.002)*glare;}
  if(mode>.5&&mode<1.5){float c=dot(tex,vec3(.3,.5,.2));tex=vec3(.37,.57,.85)*c+vec3(.008,.038,.115);
    if(height>250.)tex+=vec3(.38,.44,.56)*c*smoothstep(250.,1470.,height);
    if(height<.2)tex+=glare*vec3(.005,.075,.084);
  }
  float amount=1.-exp(-d*d*.000000013-d*.000051);
  vec3 haze=mix(fog,vec3(.31,.46,.61),.52*(1.-glare));
  if(mode>.5&&mode<1.5)haze=fog;
  gl_FragColor=vec4(mix(tex,haze,amount),1.-smoothstep(13400.,19200.,d));
 }`));g.linkProgram(sh);
 if(!g.getProgramParameter(sh,g.LINK_STATUS))throw Error(g.getProgramInfoLog(sh));
 g.useProgram(sh);
 rw=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,rw);g.bufferData(g.ARRAY_BUFFER,grid.byteLength,g.DYNAMIC_DRAW);
 let loc=g.getAttribLocation(sh,'site');g.enableVertexAttribArray(loc);g.vertexAttribPointer(loc,3,g.FLOAT,false,0,0);
 let ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,indexData,g.STATIC_DRAW);
 let tx=g.createTexture();g.bindTexture(g.TEXTURE_2D,tx);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,images.albedo);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.generateMipmap(g.TEXTURE_2D);
 uniforms={};for(let k of ['eye','side','up','look','lens','fog','time','mode'])uniforms[k]=g.getUniformLocation(sh,k);
 g.enable(g.DEPTH_TEST);g.clearColor(0,0,0,0);
}
let lastX=Infinity,lastZ=Infinity;
function drawGround(s){
 const X=Math.round(eye.x/32)*32,Z=Math.round(eye.z/32)*32;
 if(X!==lastX||Z!==lastZ){
  let k=0;
  for(let j=0;j<side;j++){
   const z=Z+distances[j],off=(((z>>5)+512)&1023)*1024;
   for(let i=0;i<side;i++){
    const x=X+distances[i];
    grid[k++]=x;grid[k++]=terrain[off+(((x>>5)+512)&1023)];grid[k++]=z
   }
  }
  if(gl)gl.bufferSubData(gl.ARRAY_BUFFER,0,grid);lastX=X;lastZ=Z
 }
 if(!gl){software(s);return}
 const g=gl,l=uniforms;g.viewport(0,0,sea.width,sea.height);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
 const send=(key,p)=>g.uniform3f(l[key],p.x,p.y,p.z);
 send('eye',eye);send('side',ax.r);send('up',ax.u);send('look',ax.f);
 g.uniform4f(l.lens,2*focal/W,2*focal/H,2*cx/W-1,1-2*cy/H);
 g.uniform3fv(l.fog,s.night?[.29,.394,.555]:s.free?[.76,.858,.942]:[.968,.764,.569]);
 g.uniform1f(l.time,s.time);g.uniform1f(l.mode,s.id);
 g.drawElements(g.TRIANGLES,indexData.length,g.UNSIGNED_SHORT,0);
}
// Perspective-correct triangle rasterizer for browsers where GPU access is disabled.
function software(s){
 const w=sea.width,h=sea.height,sc=w/W,f=focal*sc,m=cx*sc,n=cy*sc,vs=sw.v;
 const col=sw.colors,depth=sw.z;
 depth.fill(0);col.fill(0);
 const r=ax.r,u=ax.u,l=ax.f;
 for(let i=0,j=0;i<grid.length;i+=3,j+=6){
  let x=grid[i]-eye.x,y=grid[i+1]-eye.y,z=grid[i+2]-eye.z,iz=1/max(.1,x*l.x+y*l.y+z*l.z);
  vs[j]=m+f*(x*r.x+y*r.y+z*r.z)*iz;vs[j+1]=n-f*(x*u.x+y*u.y+z*u.z)*iz;vs[j+2]=iz;
  vs[j+3]=(grid[i]/16)*iz;vs[j+4]=(grid[i+2]/16)*iz;vs[j+5]=grid[i+1]*iz;
 }
 const fog=s.night?[71,94,138]:s.free?[178,207,233]:[190,163,145],mode=s.id;
 for(let q=0;q<indexData.length;q+=3){
   const a=indexData[q]*6,b=indexData[q+1]*6,c=indexData[q+2]*6;
   const X=vs[a],Y=vs[a+1],B=vs[b],J=vs[b+1],C=vs[c],K=vs[c+1];
   let lo=max(0,Math.ceil(min(X,B,C))),hi=min(w-1,Math.floor(max(X,B,C)));
   if(lo>hi)continue;
   let bottom=min(h-1,Math.floor(max(Y,J,K))),top=max(0,Math.ceil(min(Y,J,K)));
   if(bottom<top)continue;
   const iz=vs[a+2],jb=vs[b+2],kc=vs[c+2];
   if(min(iz,jb,kc)>=9||max(iz,jb,kc)<1/19000)continue;
   const det=(B-X)*(K-Y)-(C-X)*(J-Y);
   if(det<=.00001)continue;
   const du=(K-Y)/det,dv=(Y-J)/det,eu=(X-C)/det,ev=(B-X)/det;
   let pu=(lo-X)*du+(top-Y)*eu,pv=(lo-X)*dv+(top-Y)*ev;
   const U=vs[a+3],V=vs[a+4],T=vs[a+5],U1=vs[b+3]-U,U2=vs[c+3]-U,V1=vs[b+4]-V,V2=vs[c+4]-V,T1=vs[b+5]-T,T2=vs[c+5]-T;
   for(let y=top;y<=bottom;y++,pu+=eu,pv+=ev){
    let a1=pu,b1=pv;
    for(let x=lo;x<=hi;x++,a1+=du,b1+=dv){
     if(a1<-.00001||b1<-.00001||a1+b1>1.00001)continue;
     let k=y*w+x,d=iz+(jb-iz)*a1+(kc-iz)*b1;if(d<=depth[k]||d>.5)continue;
     const z=1/d;if(z>19000)continue;
     depth[k]=d;
     const tx=((U+U1*a1+U2*b1)*z+1024.5),tz=((V+V1*a1+V2*b1)*z+1024.5);
     const rgb=atlas[(((tz|0)&2047)<<11)+((tx|0)&2047)];
     let red=rgb&255,green=(rgb>>8)&255,blue=(rgb>>16)&255;
     const alt=(T+T1*a1+T2*b1)*z;
     if(mode===0){
      red=red*1.12+4;blue=blue*.94+20;green+=7;
      if(alt<.1){
       const lx=(x-m)/f,ly=(n-y)/f,dir=(l.x+lx*r.x+ly*u.x)*.286+(l.z+lx*r.z+ly*u.z)*.958;
       let glint=max(0,(dir*dir/(1+lx*lx+ly*ly)-.8)*5);
       glint*=dir>0?(((tx+tz*197+s.time*31)|0)&31)*3:0;
       red+=glint;green+=glint*.55;blue+=glint*.32
      }
     }else if(mode===1){
      const lum=(red+green*2+blue)*.25,snow=clamp((alt-200)*.0007,0,1)*lum;
      red=lum*.37+2+snow*.38;green=lum*.57+10+snow*.44;blue=lum*.85+28+snow*.56;
     }
     const fogAmt=min(.99,z*(.000042+z*.000000004));
     const aa=z<13600?255:((19000-z)*.047)|0;
     col[k]=(aa<<24)|(min(255,blue+(fog[2]-blue)*fogAmt)<<16)|(min(255,green+(fog[1]-green)*fogAmt)<<8)|(min(255,red+(fog[0]-red)*fogAmt)|0)
    }
   }
 }
 sw.c.putImageData(sw.img,0,0)
}
