'use strict';
// Per-aircraft depth buffer with a native WebGL path and a software fallback.
const AirRenderer=(()=>{
 let gpu,high,low,screen,cached,playerBuffer,otherBuffer;
 const levels=[],stride=13,vstride=10;
 function prepare(){
  if(high)return;
  high=buildAirframe();low=buildAirframe(true);
  screen=new Float32Array(high.vertices.length/stride*vstride);
  const paint=paintAirframe();levels.push(paint);
  for(let i=1;i<=5;i++){
   const a=levels[i-1],w=2048>>i,b=new Uint32Array(w*w);
   for(let j=0;j<w;j++)for(let k=0;k<w;k++){
    const q=4*j*w+2*k,l=2*w+q;
    b[j*w+k]=((a[q]&0xfcfcfc)+(a[q+1]&0xfcfcfc)+(a[l]&0xfcfcfc)+(a[l+1]&0xfcfcfc))>>>2
   }
   levels.push(b)
  }
  try{gpu=graphics(paint)}catch(e){console.warn('Airframe using software renderer',e)}
  playerBuffer={canvas:document.createElement('canvas')};
  otherBuffer={canvas:document.createElement('canvas')}
 }
 function graphics(paint){
  if(typeof WebGLRenderingContext==='undefined')return null;
  const canvas=document.createElement('canvas');
  const g=canvas.getContext('webgl',{antialias:false,alpha:true,premultipliedAlpha:true});
  if(!g)return null;
  function compile(kind,source){
   const shader=g.createShader(kind);g.shaderSource(shader,source);g.compileShader(shader);
   if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(shader));
   return shader
  }
  const program=g.createProgram();
  g.attachShader(program,compile(g.VERTEX_SHADER,`
    attribute vec3 p,tint;
    attribute vec4 info;
    uniform vec4 lens;
    varying highp vec2 uv;
    varying mediump vec4 tintRGBA;
    varying lowp float usesMap;
    void main(){
     if(p.z==0.0){ gl_Position=vec4(0.,0.,2.,1.);return; }
     float w=1.0/p.z;
     gl_Position=vec4((p.xy*lens.xy+lens.zw)*w,w-1.0,w);
     uv=info.xy*w;
     usesMap=(info.z==0.0||info.z==5.0)?1.0:0.0;
     tintRGBA=vec4(tint*mix(1.0/255.0,1.0,usesMap),info.w);
    }`));
  g.attachShader(program,compile(g.FRAGMENT_SHADER,`
    precision highp float;
    varying highp vec2 uv;
    varying mediump vec4 tintRGBA;
    varying lowp float usesMap;
    uniform sampler2D paint;
    void main(){
     vec3 finish=mix(vec3(1.0),texture2D(paint,uv).rgb,usesMap);
     gl_FragColor=vec4(finish*tintRGBA.rgb,tintRGBA.a);
    }`));
  g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(program));
  g.useProgram(program);
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,screen.byteLength,g.DYNAMIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,high.indices,g.STATIC_DRAW);
  for(let [name,n,offset] of [['p',3,0],['tint',3,3],['info',4,6]]){
   const a=g.getAttribLocation(program,name);g.enableVertexAttribArray(a);g.vertexAttribPointer(a,n,g.FLOAT,false,vstride*4,offset*4)
  }
  const lens=g.getUniformLocation(program,'lens');
  g.bindTexture(g.TEXTURE_2D,g.createTexture());
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,2048,2048,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(paint.buffer));
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.generateMipmap(g.TEXTURE_2D);
  const aniso=g.getExtension('EXT_texture_filter_anisotropic');
  if(aniso)g.texParameterf(g.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,min(4,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  g.enable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();gpu=null});
  return function(w,h,left,top,scale){
   if(canvas.width<w)canvas.width=(w+127)&~127;
   if(canvas.height<h)canvas.height=(h+127)&~127;
   g.viewport(0,canvas.height-h,w,h);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
   const x=2*scale/w,y=-2*scale/h;
   g.uniform4f(lens,x,y,-1-left*x,1-top*y);g.bufferSubData(g.ARRAY_BUFFER,0,screen);
   g.drawElements(g.TRIANGLES,high.indices.length,g.UNSIGNED_SHORT,0);
   return canvas
  }
 }
 // Camera, sun and sky are provided in body space. Both paths use identical
 // articulated geometry, lighting and atmospheric reflections.
 function transform(mesh,cam){
  const {forward:f,right:r,up:u,sun,skyUp:sky,origin:o,lens,gear,night,free,power,enemy,show}=cam;
  const vx=mesh.vertices,vs=screen,cold=night?.59:1,glow=power*power*(night?1.5:1);
  let left=1e5,top=1e5,right=-1e5,bottom=-1e5;
  const angles=cam.angles||[0,0,0,0,0,0,0],sine=angles.map(a=>sin(a)),cosine=angles.map(a=>cos(a));
  for(let i=0,j=0;i<vx.length;i+=stride,j+=vstride){
   let x=vx[i],y=vx[i+1],z=vx[i+2],nx=vx[i+3],ny=vx[i+4],nz=vx[i+5];
   const m=vx[i+11],bone=vx[i+12];
   if(bone===5){
    if(!gear){vs[j+2]=0;continue}
    y+=(1-gear)*1.756;z-=1.08*(1-gear)
   }else if(bone){
    let k=bone+3,t=sine[k],c=cosine[k],p=abs(bone)===3?-7.082:-4.46+(abs(x)-2.4)*.26;
    let dz=z-p,dy=y+.082,n0=ny;
    y=dy*c-dz*t-.082;z=p+dz*c+dy*t;ny=n0*c-nz*t;nz=nz*c+n0*t
   }
   let X=x*r[0]+y*r[1]+z*r[2]+o[0],Y=x*u[0]+y*u[1]+z*u[2]+o[1],Z=x*f[0]+y*f[1]+z*f[2]+o[2];
   if(Z<.55){vs[j+2]=0;continue}
   const iz=1/Z,px=X*lens*iz,py=-Y*lens*iz;
   left=min(left,px);right=max(right,px);top=min(top,py);bottom=max(bottom,py);
   vs[j]=px;vs[j+1]=py;vs[j+2]=iz;
   const iv=-1/sqrt(X*X+Y*Y+Z*Z),ex=(r[0]*X+u[0]*Y+f[0]*Z)*iv,
     ey=(r[1]*X+u[1]*Y+f[1]*Z)*iv,ez=(r[2]*X+u[2]*Y+f[2]*Z)*iv;
   let nv=ex*nx+ey*ny+ez*nz;
   if(nv<0){nv=-nv;nx=-nx;ny=-ny;nz=-nz}
   const ns=nx*sun[0]+ny*sun[1]+nz*sun[2],a=nx*sky[0]+ny*sky[1]+nz*sky[2];
   const reflected=2*nv*a-(ex*sky[0]+ey*sky[1]+ez*sky[2]),horizon=1/(1+54*reflected*reflected);
   const glint=max(0,min(1,2*nv*ns-(ex*sun[0]+ey*sun[1]+ez*sun[2])));
   let gl=glint*glint;gl*=gl;gl*=gl;const tight=gl*gl*gl*gl;
   const rim=(1-nv)*(1-nv),dx=abs(x);
   let cr,cg,cb,alpha=1;
   if(m===2||m===3){
    const t=(m===2?vx[i+6]:vx[i+6]*1.047)*(power*.46+power*power*.936+.007);
    cr=13+317*t;cg=10+166*t*t;cb=13+65*t*t*t;
    if(m===2&&vx[i+6]<.1){cr=99;cg=73;cb=62}
   }else if(m===6){
    cr=288*vx[i+6];cg=298*vx[i+7];cb=303*vx[i+8]
   }else if(m===4){
    const sunSpot=tight*tight,band=clamp(3.5*reflected+.21,0,1);
    const gold=(.4+.6*band)*(.37+.59*gl+.63*horizon+.72*rim);
    cr=(23+194*gold+138*sunSpot+43*horizon)*(night?.56:1);
    cg=(28+130*gold+183*sunSpot+47*horizon)*(night?.75:1);
    cb=29+49*gold+156*sunSpot+72*horizon+(free||night?22:4);
    alpha=clamp(.389+.47*rim+.566*gl+.193*horizon,.34,.992)
   }else{
    const metallic=m===1,coat=m===0||m===5;
    const spec=metallic?.65:coat?.269:m===8?.202:.067;
    const lobe=spec*(.51*gl+.84*tight+1.31*tight*tight*tight);
    const key=max(0,ns),skyLight=clamp(.48+.52*a,0,1);
    const skySpec=spec*(.55*rim+.38*horizon+.294*max(0,reflected));
    const twilight=!(night||free),amb=(.21+.43*skyLight+skySpec)*cold;
    const warm=(key*(show?.85:.672)+lobe)*(night?.77:1);
    const az=min(1,max(0,(-z-5.63)*.365))*max(0,1-abs(dx-1.006)*.76);
    const bounce=glow*az*az*(.48+max(0,-nz)),k=metallic?129:coat?151:147;
    cr=(k*(amb*.872+warm*(night?.57:1.14))+138*bounce)*vx[i+6];
    cg=(k*(amb+warm*(night?1.21:twilight?.8:1.075))+49*bounce)*vx[i+7];
    cb=(k*(amb*(night?1.72:1.16)+warm*(night?1.5:twilight?.498:.965))+16*bounce)*vx[i+8];
    if(coat){
     const occ=1-.2*(m===5?max(0,1-y*.77):max(0,1-abs(dx-1.946)*1.83)*clamp((-z-2)*.5,0,1));
     const factor=occ*(enemy?.74:1)/133;
     cr*=factor;cg*=factor;cb*=factor
    }
   }
   vs[j+3]=cr;vs[j+4]=cg;vs[j+5]=cb;
   vs[j+6]=vx[i+9]*iz;vs[j+7]=vx[i+10]*iz;vs[j+8]=m;vs[j+9]=alpha
  }
  return [Math.floor(left)-1,Math.floor(top)-1,Math.ceil(right)+1,Math.ceil(bottom)+1]
 }
 function raster(store,mesh,w,h,left,top,samples,lod){
  const canvas=store.canvas,ctx=canvas.getContext('2d');
  if(!store.image||canvas.width<w||canvas.height<h){
   canvas.width=max((w+127)&~127,canvas.width);canvas.height=max((h+63)&~63,canvas.height);
   store.image=ctx.createImageData(canvas.width,canvas.height);
   store.buf=new Uint32Array(store.image.data.buffer);store.depths=new Float32Array(store.buf.length)
  }
  const {buf,depths}=store,pitch=canvas.width,v=screen,idx=mesh.indices;
  const base=levels[lod],baseSize=2048>>lod,mask=baseSize-1;
  depths.fill(0,0,pitch*h);buf.fill(0,0,pitch*(h+1));
  for(let i=0;i<mesh.vertices.length/stride*vstride;i+=vstride){
   v[i]=(v[i]-left)*samples-.5;v[i+1]=(v[i+1]-top)*samples-.5
  }
  for(let q=0;q<idx.length;q+=3){
   const a=idx[q]*vstride,b=idx[q+1]*vstride,c=idx[q+2]*vstride;
   const z0=v[a+2],z1=v[b+2]-z0,z2=v[c+2]-z0;
   if(z0===0||v[b+2]===0||v[c+2]===0)continue;
   let X=v[a],Y=v[a+1],B=v[b],J=v[b+1],C=v[c],K=v[c+1];
   let lo=max(0,Math.ceil(min(X,B,C))),hi=min(w-1,Math.floor(max(X,B,C)));
   if(lo>hi)continue;
   let y0=max(0,Math.ceil(min(Y,J,K))),y1=min(h-1,Math.floor(max(Y,J,K)));
   if(y0>y1)continue;
   const det=(B-X)*(K-Y)-(C-X)*(J-Y);
   if(abs(det)<.0002)continue;
   const du=(K-Y)/det,dv=(Y-J)/det,eu=(X-C)/det,ev=(B-X)/det;
   let pu=(lo-X)*du+(y0-Y)*eu,pv=(lo-X)*dv+(y0-Y)*ev;
   const r=v[a+3],g=v[a+4],bl=v[a+5],r1=v[b+3]-r,r2=v[c+3]-r,
    g1=v[b+4]-g,g2=v[c+4]-g,b1=v[b+5]-bl,b2=v[c+5]-bl;
   const U=v[a+6],V=v[a+7],U1=v[b+6]-U,U2=v[c+6]-U,V1=v[b+7]-V,V2=v[c+7]-V;
   const m=v[a+8],skin=m===0||m===5;
   const idu=1/du,idv=1/dv,idw=1/(du+dv),eps=.000006;
   for(let y=y0;y<=y1;y++,pu+=eu,pv+=ev){
    let start=0,stop=hi-lo;
    if(du>0)start=max(start,(-pu-eps)*idu);else if(du<0)stop=min(stop,(-pu-eps)*idu);else if(pu<0)continue;
    if(dv>0)start=max(start,(-pv-eps)*idv);else if(dv<0)stop=min(stop,(-pv-eps)*idv);else if(pv<0)continue;
    if(du+dv>0)stop=min(stop,(1+eps-pu-pv)*idw);else if(du+dv<0)start=max(start,(1+eps-pu-pv)*idw);else if(pu+pv>1)continue;
    start=Math.ceil(start);stop=Math.floor(stop);
    let aa=pu+du*start,bb=pv+dv*start;
    for(let x=lo+start;x<=lo+stop;x++,aa+=du,bb+=dv){
     const key=y*pitch+x,d=z0+z1*aa+z2*bb;
     if(d<=depths[key])continue;
     depths[key]=d;
     let red=r+r1*aa+r2*bb,green=g+g1*aa+g2*bb,blue=bl+b1*aa+b2*bb;
     if(skin){
      const f=baseSize/d,x0=(U+U1*aa+U2*bb)*f-.5,y2=(V+V1*aa+V2*bb)*f-.5;
      let ix=x0|0,iy=y2|0;
      const fx=(x0-ix)*256|0,fy=(y2-iy)*256|0;
      const p=(iy&mask)*baseSize+(ix&mask),t=base[p],u=base[p+1],j=base[p+baseSize],k=base[p+baseSize+1];
      const wr=(t&0xff00ff)*(256-fx)+(u&0xff00ff)*fx,wb=(j&0xff00ff)*(256-fx)+(k&0xff00ff)*fx;
      red*=((wr&65535)*(256-fy)+(wb&65535)*fy)/65536;
      blue*=((wr>>>16)*(256-fy)+(wb>>>16)*fy)/65536;
      green*=((((t>>8)&255)*(256-fx)+((u>>8)&255)*fx)*(256-fy)+(((j>>8)&255)*(256-fx)+((k>>8)&255)*fx)*fy)/65536
     }else if(m===4){
      const old=buf[key],o=v[a+9],opacity=old?o+(v[b+9]-o)*aa+(v[c+9]-o)*bb:1;
      red=red*opacity+(old&255)*(1-opacity);
      green=green*opacity+((old>>8)&255)*(1-opacity);
      blue=blue*opacity+((old>>16)&255)*(1-opacity)
     }
     buf[key]=0xff000000|(min(255,blue)<<16)|(min(255,green)<<8)|min(255,red)
    }
   }
  }
  ctx.putImageData(store.image,0,0,0,0,w+1,h+1);return canvas
 }
 function point(cam,x,y,z){
  const project=q=>x*q[0]+y*q[1]+z*q[2],depth=project(cam.forward)+cam.origin[2],factor=cam.lens/max(.1,depth);
  return {x:cam.cx+factor*(project(cam.right)+cam.origin[0]),y:cam.cy-factor*(project(cam.up)+cam.origin[1]),z:depth,factor}
 }
 function light(g,x,y,r,color,intensity){
  if(r<.05)return;
  const t=g.createRadialGradient(x,y,0,x,y,r);
  t.addColorStop(0,'rgba('+color+','+intensity+')');t.addColorStop(.26,'rgba('+color+','+intensity*.545+')');t.addColorStop(1,'rgba('+color+',0)');
  g.fillStyle=t;g.fillRect(x-r,y-r,2*r,2*r)
 }
 function effects(g,cam){
  const power=cam.power,heat=clamp((power-.66)/.322,0,1),age=cam.time;
  g.save();g.globalCompositeOperation='lighter';
  for(const k of [-1,1]){
   const root=point(cam,k*1.005,-.079,-8.545),scale=root.factor*.685;
   const facing=cam.forward[2]-8.42/cam.origin[2];
   if(root.z>.9&&facing>-.078&&power>.06){
    const tail=point(cam,k*1.005,-.079,-8.545-(.47+4.56*heat)*(.967+.028*sin(age*42+k)+.013*sin(age*79)));
    const length=hypot(tail.x-root.x,tail.y-root.y);
    const thru=clamp(facing*2+.1,0,1),bloom=power**2;
    if(heat>0&&length>.18*scale&&tail.z>.5){
     g.save();g.translate(root.x,root.y);g.rotate(atan2(tail.y-root.y,tail.x-root.x));g.scale(length,scale);
     for(let l=0;l<7;l++){
      const alpha=heat*(.05+.018*l);
      let gradient=g.createLinearGradient(-.12,0,1,0);
      gradient.addColorStop(0,'rgba(255,178,54,'+alpha+')');gradient.addColorStop(.22,'rgba(255,108,33,'+alpha*.92+')');
      gradient.addColorStop(.54,'rgba(236,73,42,'+alpha*.53+')');gradient.addColorStop(.91,'rgba(86,115,255,'+alpha*.12+')');gradient.addColorStop(1,'rgba(57,89,255,0)');
      let a=1.117-l*.128;
      g.fillStyle=gradient;g.beginPath();g.moveTo(-.036,-a);
      for(let i=1;i<=29;i++){let t=i/29;g.lineTo(t,-a*(1-.65*t+.064*sin(t*21-age*6+k)+.044*sin(t*63+age*32)))}
      for(let i=29;i>=0;i--){let t=i/29;g.lineTo(t,a*(1-.65*t+.056*sin(t*21-age*6+k)+.037*sin(t*56+age*39)))}
      g.closePath();g.fill()
     }
     if(heat>.25)for(let j=0;j<4;j++){
       g.save();g.translate(.161+j*.193,0);g.scale(.149,.69);light(g,0,0,1,'255,149,67',(.31-j*.064)*heat);g.restore()
     }
     g.restore()
    }
    if(power>.32){
     const lens=point(cam,k*1.005,-.079,-8.184);
     light(g,lens.x,lens.y,scale*1.18,'255,91,16',min(.96,bloom*thru*.98));
     light(g,lens.x,lens.y,scale*.9,'254,200,78',min(.93,(heat*.636+.58*bloom)*thru))
    }
    light(g,root.x,root.y,scale*(2.92+heat*.91),'254,89,24',(.18+.335*heat)*bloom*thru);
    light(g,root.x,root.y,scale*1.06,'255,187,62',(.24+heat*.35)*power*thru)
   }
   const tip=point(cam,k*7.61,-.072,-3.08),color=k<0?'255,31,8':'0,255,155';
   if(tip.z>.5&&cam.lens/cam.origin[2]>3&&(!cam.show||k*cam.forward[0]<.913)){
    const f=clamp(tip.factor,8,82);
    light(g,tip.x,tip.y,.254*f,color,cam.night?.93:.6);light(g,tip.x,tip.y,.084*f,'235,255,255',.9);
    if(!cam.show&&age%1.54<.081)light(g,tip.x,tip.y,.48*f,'200,227,255',.85)
   }
  }
  g.restore()
 }
 function render(target,cam){
  prepare();
  const size=cam.lens/cam.origin[2],mesh=(cam.enemy&&size<7)?low:high;
  const cacheable=!gpu&&!cam.enemy&&!cam.show;
  let key;
  if(cacheable){
   key=[cam.lens,cam.power,+cam.night,+cam.free,cam.gear,...cam.sun,...cam.skyUp,...cam.origin,...cam.right,...cam.up,...cam.angles].map(n=>Math.round(n*650)).join('/');
   if(cached?.key===key){
    const {left,top,w,h,samples}=cached;
    target.drawImage(playerBuffer.canvas,0,0,w,h,cam.cx+left,cam.cy+top,w/samples,h/samples);
    effects(target,cam);return
   }
  }
  const [left,top,right,bottom]=transform(mesh,cam);
  if(left>=right||top>=bottom)return;
  const area=(right-left)*(bottom-top),hardware=gpu&&mesh===high;
  const budget=cam.show?(cam.moving?560000:2240000):cam.enemy?102000:hardware?(cam.lite?370000:630000):(cam.lite?132000:314000);
  const samples=min(cam.show?max(1.58,cam.pixelRatio||1):cam.lite?1.45:2.12,sqrt(budget/area),3328/(right-left),2448/(bottom-top));
  const w=Math.ceil((right-left)*samples),h=Math.ceil((bottom-top)*samples);
  if(w<=0||h<=0)return;
  const lod=clamp(Math.floor(Math.log2(97/(samples*size))+.54),0,5);
  const surface=hardware?gpu(w,h,left,top,samples):raster(cacheable?playerBuffer:otherBuffer,mesh,w,h,left,top,samples,lod);
  if(cacheable)cached={key,w,h,left,top,samples};
  target.drawImage(surface,0,0,w,h,cam.cx+left,cam.cy+top,w/samples,h/samples);
  effects(target,cam)
 }
 return {prepare,render,point}
})();
