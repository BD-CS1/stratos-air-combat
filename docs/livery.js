'use strict';
// UV atlas in metres, tail islands at the left and right edges.
function paintAirframe(){
 const c=document.createElement('canvas');c.width=c.height=2048;
 const g=c.getContext('2d',{willReadFrequently:true});
 g.translate(1024,1024);g.scale(2048/22,-2048/22);
 g.fillStyle='#838c96';g.fillRect(-11,-11,22,22);
 let seed=127;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const black='#151d24',seam='#131a23ad',light='#d5dde3',orange='#ff7923';
 function plot(pts,col,width=0){
  g.beginPath();pts.forEach(([x,z])=>g.lineTo(x,z));
  if(width){g.strokeStyle=col;g.lineWidth=width;g.stroke()}
  else{g.closePath();g.fillStyle=col;g.fill()}
 }
 function rect(x,z,w,d,c){g.fillStyle=c;g.fillRect(x,z,w,d)}
 function disk(x,z,r,c){g.beginPath();g.arc(x,z,r,0,tau);g.fillStyle=c;g.fill()}
 function path(pts,width=.018,clr=seam,bolts=false){
  plot(pts.map(([x,z])=>[x+.008,z-.018]),'#f9fbff70',width*.84);plot(pts,clr,width);
  if(bolts)for(let i=1;i<pts.length;i++){
   const [x,y]=pts[i-1],u=pts[i][0]-x,v=pts[i][1]-y,d=hypot(u,v);
   for(let t=.08;t<d-.027;t+=.123){
    const a=x+(u*t-.048*v)/d,b=y+(v*t+.048*u)/d;
    disk(a,b-.008,.012,'#e8f1ff92');disk(a,b,.012,'#162537b9')
   }
  }
 }
 const close=(p,...o)=>path([...p,p[0]],...o);
 function hatch(x,z,w,d,tint='#12203617'){
   const a=min(w*.27,d*.27,.043),b=[[x+a,z],[x+w-a,z],[x+w,z+a],[x+w,z+d-a],[x+w-a,z+d],[x+a,z+d],[x,z+d-a],[x,z+a]];
   plot(b,tint);close(b,.016,seam,w+d>1.1);
   if(w>.26&&d>.28)rect(x+w*.4,z+.054,w*.2,.031,black)
 }
 function grille(x,z,w,d,n){
  hatch(x,z,w,d,'#303b43');
  for(let i=0;i<n;i++){
   let y=z+.038+(d-.058)*i/n;
   rect(x+.025,y,w-.05,.048,'#0a121b');rect(x+.025,y+.046,w-.05,.019,'#b1b6bc')
  }
 }
 function stamp(text,x,y,h,ink,flip=false,shrink=.79){
  g.save();g.translate(x,y);g.scale((flip?-1:1)*h/100*shrink,-h/100);g.textAlign='center';g.fillStyle=ink;
  g.font='900 100px Arial, sans-serif';g.fillText(text,0,0);g.restore()
 }
 function insignia(x,z,w,ink){
  g.save();g.translate(x,z);g.scale(w,w);
  plot([[-.224,-.142],[0,.318],[.224,-.142],[0,-.043]],ink);
  plot([[0,-.11],[.135,-.184],[0,-.293],[-.135,-.184]],ink);
  for(let k of [-1,1]){
   plot([[k*.138,.253],[k*.49,.253],[k*.361,.156],[k*.19,.156]],ink);
   plot([[k*.22,.103],[k*.323,.103],[k*.269,.043],[k*.246,.043]],ink)
  }g.restore()
 }
 function ao(x,z,w,d,p=.45){
   g.save();g.translate(x,z);g.scale(w,d);let a=g.createRadialGradient(0,0,0,0,0,1);
   a.addColorStop(0,'rgba(9,15,22,'+p+')');a.addColorStop(.61,'rgba(14,19,28,'+p*.54+')');a.addColorStop(1,'rgba(11,14,19,0)');
   g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore()
 }
 for(const k of [-1,1]){
  g.save();g.scale(k,1);
  plot([[0,6.33],[2.12,3.77],[4.02,.66],[3.38,.92],[4.15,-1.42],[2.99,-2.73],[3.72,-4.06],[2.75,-6.07],[1.28,-7.01],[0,-6.44]],'#737c88');
  plot([[2.092,2.4],[3.25,1.115],[2.92,.17],[4.42,-1.51],[4.05,-1.2],[4.25,-2.1],[3.04,-2.58],[2.26,-1.56]],'#8a959e');
  plot([[4.98,.3],[7.8,-2.726],[7.83,-4.78],[6.116,-4.7],[5.28,-2.94],[4.235,-2.562],[5.757,-2.1]],'#65717f');
  plot([[2.1,-6.34],[2.86,-6.12],[4.09,-8.66],[3.22,-8.86],[2.27,-8.68]],'#68747e');
  plot([[0,7.586],[.73,7.39],[1.03,7.615],[1.4,11],[0,11]],'#a8afb5');
  path([[0,7.586],[.73,7.39],[1.03,7.615]],.037,black,true);
  for(let z of [6.903,6.14,5.633,4.341])path([[.442,z],[.94,z-.235],[1.45,z+.195]],.017,seam,true);
  hatch(.797,5.95,.152,.439);
  plot([[.795,5.356],[1.006,5.356],[.907,5.03]],'#df5624');plot([[.853,5.315],[.951,5.315],[.906,5.166]],'#3e474e');
  g.save();g.translate(.969,4.788);g.rotate(-PI/2);stamp('027',0,0,.24,'#d7dddadd',k>0);g.restore();
  path([[.09,1.857],[.586,2.519],[.811,3.885],[.736,5.965],[.334,7.299],[.062,7.61]],.049,black,true);
  // Erosion strips, panel joints, flaperons.
  const lead=x=>3.86-(x-1.84)*1.092,edge=x=>-5.71+(x-2.45)*.374;
  const hinge=x=>edge(x)+1.25-(x-2.4)*.114;
  plot([[1.13,5.276],[7.88,-2.05],[7.78,-3.041],[1.12,4.33]],'#b6bcc1');
  path([[1.22,4.37],[7.78,-2.867]],.024);path([[1.603,3.64],[7.465,-2.831]],.016,seam,true);
  plot([[2.2,edge(2.2)-.07],[7.7,edge(7.7)-.07],[7.66,edge(7.66)+.184],[2.2,edge(2.2)+.318]],'#9da7b0');
  path([[2.25,edge(2.25)+.32],[7.64,edge(7.64)+.18]],.017,seam,true);
  path([[2.29,hinge(2.29)],[7.652,hinge(7.652)]],.071,black,true);
  for(const x of [2.58,2.845,3.97,4.84,5.491,6.93,7.25]){
   const v=x>7?.126:.265;
   path([[x,lead(x)],[x-v,lead(x)-.339],[x-v,lead(x)-.793]],.018,seam,true);
   if(x<7)path([[x-.255,lead(x)-.79],[x-.094,lead(x)-1.107],[x-.094,hinge(x)+.41],[x,hinge(x)+.308],[x,edge(x)-.07]],x===4.84?.029:.014);
   rect(x-.088,hinge(x)-.108,.148,.201,'#4b5662');rect(x-.082,hinge(x)+.005,.14,.017,light)
  }
  for(const x of [2.82,4.02,5.148,6.654])hatch(x,hinge(x)+.185,.414,.235);
  path([[2.14,2.24],[2.91,1.4],[2.91,-1.113],[4.224,-2.447],[7.159,-3.259]]);
  path([[2.228,-1.53],[3.602,-3.256],[4.383,-3.02],[4.769,-2.632]]);
  path([[4.05,-.048],[4.705,-.773],[4.705,-1.438],[5.49,-2.313],[5.49,-3.524]]);
  plot([[7.294,-2.037],[7.788,-2.321],[7.788,-3.99],[7.151,-4.24],[7.15,-2.79]],'#34414d');
  rect(7.409,-3.654,.064,.809,'#fb8630');rect(7.298,-3.64,.044,.56,'#d5d5c2');
  insignia(5.69,-2.377,1.392,'#cad0d2bf');
  path([[2.235,1.85],[2.487,1.41],[2.487,-2.15],[3.515,-3.57],[3.015,-3.76]],.033,'#c6cacaad');
  for(const [x,y] of [[3.32,-.28],[3.44,-2.35],[5.856,-3.977]]){disk(x,y,.132,'#394853');disk(x,y,.108,'#8d979e');disk(x,y,.024,'#47545b')}
  for(const z of [3.25,2.046,1.463,.197,-1.444,-1.882,-3.644,-4.863,-5.983,-6.199]){
   path([[0,z],[.516,z-.166],[.684,z],[1.59,z],[1.698,z-.106],[2.41,z-.106]],.019,seam,true);
   if(z<0)rect(.64,z-.063,.863,.08,'#c8d1d52b')
  }
  for(const x of [.595,.718,1.302,1.463])path([[x*.9,3.34],[x,1.037],[x,-1.51],[x+.135,-2.45],[x+.135,-3.656],[x,-4.868],[x,-6.502]],.016,seam,x===.718||x===1.463);
  hatch(1.215,2.24,.502,.621);hatch(.815,.777,.347,.642);
  grille(1.54,1.164,.51,.907,8);grille(.826,-1.492,.684,.793,7);
  hatch(1.62,-.902,.391,.518);hatch(.766,-3.344,.858,.987);
  for(const p of [[.91,-4.23],[1.387,-4.23],[.908,-5.233],[1.33,-5.233]]){
   disk(...p,.135,'#34414b');disk(...p,.109,'#97a0aa');disk(...p,.081,'#5c6870')
  }
  grille(.662,-5.875,.738,.362,4);grille(1.918,-2.063,.28,.693,7);
  rect(1.589,-5.027,.044,1.025,'#d5d2ae');
  path([[1.825,-4.631],[5.222,-8.17],[4.66,-9.09],[2.19,-9.804],[1.684,-9.081]],.682,'#aab3bb');
  path([[1.699,-5.027],[4.736,-8.172],[4.534,-8.55],[2.575,-9.154],[1.774,-8.49]],.022,seam,true);
  path([[2.119,-5.65],[2.158,-7.665],[2.796,-8.346],[4.661,-8.661]]);
  path([[1.788,-8.391],[3.754,-7.854],[4.115,-7.456]],.022,seam,true);hatch(2.355,-7.682,.511,.342);
  ao(1.924,-4.743,.67,2.987,.9);ao(1.718,-7.33,.946,2.23,.59);ao(.085,-4.883,.824,4.43,.56);ao(.814,4.2,.354,2.84,.49);
  // Twin canted fins carry the STRATOS crest and aircraft number.
  g.translate(8.027,0);g.scale(.843,1);
  rect(-.08,-7.6,3.55,5.38,'#4b5664');
  plot([[.09,-3.15],[2.992,-6.082],[2.993,-6.703],[.339,-6.494]],'#35414e');
  path([[.05,-2.513],[3.356,-5.859]],.225,'#9ca7b2');
  path([[.21,-3.127],[2.844,-5.829],[2.844,-6.589],[.403,-6.124],[.21,-5.876],[.21,-3.127]],.021,'#18232b',true);
  path([[.231,-6.116],[3.287,-6.756]],.042,black,true);path([[.098,-3.21],[.098,-6.767]],.1,black);
  rect(2.742,-7.588,.51,2.631,'#242c36');rect(2.829,-7.588,.225,2.198,orange);rect(2.74,-7.589,.036,2.404,light);
  g.rotate(-PI/2);insignia(5.765,1.803,1.006,'#d4d8dc');
  stamp('027',5.114,1.06,.656,'#dee2e3',k<0,.869);stamp('STRATOS',5.076,.79,.21,'#c8cdd3',k<0,.88);
  rect(6.452,.571,.112,1.264,'#beba94');g.restore()
 }
 hatch(-.365,.356,.73,.893);hatch(-.356,-.935,.712,.877);
 close([[-.375,-1.853],[.375,-1.853],[.476,-2.066],[.476,-2.94],[0,-3.425],[-.476,-2.94],[-.476,-2.066]],.031,black,true);
 path([[-.216,-2.796],[0,-3.035],[.216,-2.796]],.071,'#ebcf90');grille(-.238,-4.809,.476,.67,6);
 const tub=[[0,7.55],[.375,7.06],[.597,6.262],[.722,5.296],[.704,4.176],[.533,3.243],[.304,2.376],[0,1.941]];
 const edge=tub.concat(tub.slice(1,-1).reverse().map(([x,z])=>[-x,z]));
 plot(edge,'#101821');close(edge,.061,'#30393b');
 for(let i=0;i<17000;i++)rect(random()*20-10,random()*19-9,.004+random()*.017,random()*.27,random()>.5?'#ffffff0f':'#151a230f');
 const pixels=g.getImageData(0,0,2048,2048).data;
 for(let i=0;i<pixels.length;i+=4){
  let j=(random()+random()-1)*13;
  pixels[i]+=j;pixels[i+1]+=j;pixels[i+2]+=j
 }
 return new Uint32Array(pixels.buffer)
}
