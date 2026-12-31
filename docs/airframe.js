'use strict';
// SF-27A. Aircraft-local axes: right, up, nose. Shared by flight and inspection.
const buildAirframe=(coarse=false)=>{
 const vertices=[],indices=[],sides=[-1,1];
 const PAINT=0,ALLOY=1,LINER=2,FIRE=3,GLASS=4,FIN=5,LAMP=6,MATTE=7,TRIM=8;
 let joint=0;
 const plus=(p,q,k=1)=>p.map((v,i)=>v+k*q[i]);
 const diff=(p,q)=>plus(p,q,-1);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const dir=a=>{let d=hypot(...a)||1;return a.map(v=>v/d)};
 const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
 function vert(p,n,type,color=1,uv=p){
  const rgb=typeof color==='number'?[color,color,color]:color;
  vertices.push(...p,...n,...rgb,(11+uv[0])/22,(11-uv.at(-1))/22,type,joint);
  return vertices.length/13-1
 }
 // Loft sections with smooth normals. Separate patches preserve the sharp edges.
 function sheet(rows,type,color=1,uv=null,loop=false){
  let prev;
  for(let i=0;i<rows.length;i++){
   let row=rows[i],now=[];
   for(let j=0;j<row.length;j++){
    let p=row[j],a=rows[max(0,i-1)][j],b=rows[min(rows.length-1,i+1)][j],
        c=row[j-1]||(loop?row.at(-2):p),d=row[j+1]||(loop?row[1]:p);
    const n=dir(cross(plus(dir(diff(p,a)),dir(diff(b,p))),plus(dir(diff(p,c)),dir(diff(d,p)))));
    now.push(vert(p,n,type,typeof color==='function'?color(i,j,p):color,uv?uv(i,j,p):p));
    if(i&&j)indices.push(prev[j-1],now[j-1],now[j],now[j],prev[j],prev[j-1])
   }
   prev=now
  }
 }
 function face(ps,type,color){
  const n=dir(cross(diff(ps[1],ps[0]),diff(ps[2],ps[0]))),o=vertices.length/13;
  ps.forEach(p=>vert(p,n,type,color));
  for(let i=2;i<ps.length;i++)indices.push(o,o+i-1,o+i)
 }
 function tube(a,b,r,s,col,type=ALLOY,N=8){
  const d=dir(diff(b,a)),u=dir(cross(d,abs(d[1])>.85?[1,0,0]:[0,1,0])),v=cross(u,d);
  const ring=(p,w)=>seq(N,t=>plus(plus(p,u,w*cos(t*tau)),v,w*sin(t*tau)));
  const l=ring(a,r),q=ring(b,s);sheet([l,q],type,col,null,true);face(l.slice(0,N),type,col);face(q.slice(0,N),type,col)
 }
 function sph(p,r,col,type=MATTE,N=14){
  sheet(seq(N/2,t=>{const b=(t-.5)*3.132;return seq(N,u=>plus(p,[cos(tau*u)*r[0]*cos(b),r[1]*sin(b),sin(tau*u)*r[2]*cos(b)]))}),type,col,null,true)
 }
 // Centreline spine from the tip of the radome to the engine trough.
 const frames=[
 [10.85,.012,-.215,.01,.01],[10.43,.192,-.14,.12,.138],[9.85,.39,-.058,.249,.257],
 [8.9,.654,.039,.38,.43],[8.05,.843,.108,.474,.562],[7.26,.963,.149,.543,.69],
 [6.36,1.074,.18,.59,.778],[5.1,1.205,.211,.671,.891],
 [4.06,1.38,.23,.807,1.08],[3.15,1.54,.237,.936,1.206],
 [1.9,1.696,.22,1.02,1.23],[.66,1.76,.203,.992,1.17],
 [-.55,1.7,.167,.885,1.033],[-1.6,1.601,.128,.78,.997],[-2.66,1.5,.1,.647,.87],
 [-3.95,1.358,.063,.59,.84],[-5.28,1.12,.02,.527,.74],[-6.73,.704,-.013,.48,.603],
 [-7.35,.434,-.026,.335,.46],[-8.23,.208,-.08,.186,.287],[-8.57,.123,-.095,.09,.117]
 ];
 const loft=coarse?frames.filter((v,i)=>!(i%2)):frames;
 for(const h of sides){
  const rows=loft.map(([z,w,y,t,d])=>seq(coarse?8:24,f=>{
   let a=PI*(f-.5);
   return [w*sin(a),y+h*(h>0?t:d)*Math.pow(max(0,cos(a)),1.44),z]
  }));
  sheet(rows,PAINT,(i,j,p)=>{
   const z=p[2],x=abs(p[0]);
   return (z>7.27?.78:1)*(1-.48*clamp((-1-z)/4,0,1)*(1-clamp((x-.17)/.36,0,1)))*(h>0?1:.78)
  })
 }
 const foils=coarse?[0,.25,.8,1]:[0,.022,.091,.21,.34,.54,.74,.9,.977,1];
 function wing(k,stations,factor=1){
  const layers=[];
  for(const sign of sides){
   const rows=stations.map(([x,z0,z1,level,deep])=>foils.map(t=>{
    const skin=.011+deep*Math.pow(max(0,sin(PI*t)),.7)*(1.24-.52*t);
    return [k*x,level+.08*deep*sin(PI*t)+sign*skin,mix(z0,z1,t)]
   }));
   sheet(rows,PAINT,i=>factor*(sign>0?1:.79)*(i===0?.74:1));layers.push(rows)
  }
  for(let i of [0,stations.length-1])sheet(layers.map(a=>a[i]),TRIM,.54);
  for(let i of [0,foils.length-1])sheet(layers.map(a=>a.map(r=>r[i])),TRIM,i?.36:.9)
 }
 for(const k of sides){
  wing(k,[[.74,7.45,-5.47,.15,.63],[1.15,5.77,-6.37,.185,.56],[1.62,4.69,-6.7,.17,.42],[2.09,3.88,-6.23,.149,.284],[2.53,3.21,-5.61,.111,.152],[2.88,2.72,-4.9,.09,.1]]);
  const front=x=>3.86-(x-1.84)*1.092,back=x=>-5.71+(x-2.45)*.374;
  const trailing=x=>back(x)+1.25-(x-2.4)*.114,cam=x=>.12-(x-2)*.037;
  wing(k,[1.8,2.42,2.98,3.64,4.52,5.43,6.94,7.29,7.64].map(x=>[x,front(x),trailing(x),cam(x),.205-(x-2)*.0275]));
  for(const [a,b] of [[2.415,4.84],[4.861,7.64]]){
   joint=a<3?k*2:k;
   wing(k,[a,a+.12,b-.18,b].map(x=>[x,trailing(x)-.01,x>7.5?back(x)+.32:back(x),cam(x)-.006,.052-(x-2)*.0045]),.94)
  }
  joint=0;
  if(!coarse){
   tube([k*7.60,-.08,-2.46],[k*7.60,-.09,-3.39],.047,.058,.36,TRIM);
   sph([k*7.611,-.057,-3.073],[.062,.05,.235],k>0?[.13,1,.64]:[1,.06,.015],LAMP,8)
  }
  joint=3*k;
  wing(k,[[1.78,-4.98,-8.151,-.075,.092],[1.969,-4.94,-8.955,-.093,.148],[2.46,-5.346,-9.42,-.114,.13],[4.65,-7.646,-8.785,-.23,.064],[4.916,-7.93,-8.43,-.25,.04]],.94);
  joint=0
 }
 // Raked intake tunnels and round nacelles.
 const inlet=[[1.02,.392,4.34],[1.47,.396,4.17],[2.008,.3,3.99],[2.19,.19,3.84],
  [2.118,-.12,3.64],[1.96,-.473,3.46],[1.792,-.872,3.22],[1.52,-.928,3.21],
  [1.24,-.936,3.23],[.916,-.924,3.28],[.789,-.82,3.4],[.753,-.61,3.62],
  [.73,-.38,3.9],[.771,-.124,4.1],[.82,.116,4.2],[.88,.285,4.25]];
 const circle=(k,a,r,z)=>[k*(1.005+sin(a)*r),-.079+cos(a)*r,z];
 for(const k of sides){
  const ring=(r,z,N=coarse?12:36)=>seq(N,t=>circle(k,t*tau,r,z));
  const opening=(w,d)=>seq(16,(t,i)=>{
   let [x,y,z]=inlet[i%16];return [k*mix(1.39,x,w),mix(-.275,y,w),z+d]
  });
  const bore=opening(1,0);
  sheet([bore,opening(.927,.015)],ALLOY,.91,null,true);
  sheet([opening(.927,.015),opening(.82,-.328),opening(.56,-1.18)],MATTE,i=>[.27,.045,.011][i],null,true);
  face(opening(.56,-1.18).slice(0,16),MATTE,.015);
  const bay=[[.96,3.02,.105],[.99,2.45,.27],[1.09,1.22,.56],[1.135,.07,.73],[1.118,-1.24,.805],[1.087,-2.48,.86],[1.027,-3.96,.935],[.976,-5.12,.98],[.883,-6.32,1],[.87,-6.64,1]];
  sheet([bore,...bay.map(([r,z,t])=>seq(16,(f,i)=>{
    const p=circle(k,f*tau,r,z),q=bore[i];
    return [mix(q[0]+k*(4-z)*.055,p[0],t),mix(q[1]+(q[1]>.15?.12:0),p[1],t),min(z,q[2]-.06)]
  }))],PAINT,(i,j,p)=>(i===0?.77:1)*(.57+.43*clamp((abs(p[0])-.12)/.64,0,1))*(p[1]<-.05?.69:1),null,true);
  // Twin canted fins. Assign lettering independently to each side.
  const finAt=(h,t,side)=>[k*(1.819+1.482*h+side),.256+3.254*h,mix(mix(-2.41,-5.738,h),mix(-6.875,-7.346,h),t)];
  const rows=[];
  for(const sign of sides){
   const r=[0,.056,.143,.32,.555,.81,.968,1].map(h=>foils.map(t=>finAt(h,t,sign*(.014+(.139-.103*h)*sin(t**.79*PI)))));
   sheet(r,FIN,i=>i===0?.34:i===1?.74:1,(i,j,p)=>[-sign*k*(8.027+(p[1]-.256)*.843),p[2]]);
   rows.push(r)
  }
  sheet(rows.map(a=>a.at(-1)),TRIM,.54);
  for(let j of [0,foils.length-1])sheet(rows.map(a=>a.map(r=>r[j])),ALLOY,j?.53:1.29);
  if(coarse){
   sheet([ring(.886,-6.6),ring(.738,-8.446)],ALLOY,.5,null,true);
   face(ring(.716,-8.45).slice(0,12),FIRE,1);continue
  }
  const base=[[-1.94,.044,.121],[-3.25,.21,.521],[-4.29,.25,.65],[-5.98,.22,.55],[-6.71,.18,.395],[-7.29,.025,.11]];
  sheet(base.map(([z,w,y])=>seq(10,t=>[k*(1.91+w*cos(PI*t)),.064+y*sin(PI*t),z])),PAINT,(i,j)=>.7+.25*sin(j*PI/10));
  tube([k*1.92,.13,-6.99],[k*1.92,.13,-7.49],.106,.051,.53);
  tube([k*1.92,.13,-7.49],[k*1.92,.13,-7.58],.05,.044,[.85,.89,.96],LAMP);
  for(let [z0,z1,r0,r1,c] of [
    [-6.37,-6.486,.907,.911,.42],[-6.486,-6.58,.911,.883,1.18],[-6.58,-6.73,.883,.894,.36],
    [-6.73,-6.798,.895,.895,1.24],[-6.798,-7.342,.887,.827,.38],[-7.31,-7.43,.866,.88,1],
    [-7.43,-7.53,.883,.875,.36],[-7.53,-8.446,.841,.713,.22],[-8.446,-8.465,.713,.662,.83]
  ])sheet([ring(r0,z0),ring(r1,z1)],ALLOY,c,null,true);
  for(let i=0;i<18;i++){
   const a=tau*i/18,step=tau/18;
   const band=(z,r,f,shade)=>[[-f,0],[-f*.78,.014],[f*.78,.014],[f,0]].map(([v,d])=>circle(k,a+step*v,r+d,z+(abs(v)<f?shade:0)));
   const variation=.75+.15*sin(i*17.372);
   sheet([band(-6.795,.889,.42,0),band(-7.25,.873,.37,-.066),band(-7.309,.866,.23,0)],ALLOY,(l,j)=>j===0||j===3?.35:variation);
   sheet([band(-7.469,.881,.45,0),band(-7.64,.892,.483,0),band(-8.335,.765,.436,-.013),band(-8.499,.752,.344,-.064)],ALLOY,(l,j)=>{
    let t=(j===0||j===3?.63:1)*variation;
    return [[.38*t,.42*t,.5*t],[1.03*t,1.016*t,1.06*t],[.85*t,.7*t,.598*t],[1.64*t,1.56*t,1.47*t]][l]
   });
   const wall=(z,r)=>[circle(k,a-.499*step,r,z),circle(k,a+.499*step,r,z)];
   sheet([wall(-8.55,.734),wall(-8.435,.653),wall(-8.13,.63),wall(-7.82,.588),wall(-7.408,.556)],LINER,i=>[.026,.095,.177,.624,.964][i]);
   sheet([wall(-8.13,.628),wall(-8.084,.619)],LINER,.7);
   tube(circle(k,a,.139,-7.678),circle(k,a+.16,.582,-7.699),.009,.013,.612,LINER,4)
  }
  for(const [z,r,v] of [[-7.55,.556,.729],[-7.625,.441,.964],[-7.66,.333,.813],[-7.715,.225,.99],[-7.748,.141,.876]])face(ring(r,z).slice(0,36),FIRE,v)
 }
 // Canopy and cockpit.
 const hood=[[7.55,.022,.565,.008],[7.16,.293,.607,.189],[6.72,.467,.637,.424],[6.35,.545,.647,.625],
  [5.955,.611,.678,.788],[5.51,.651,.699,.921],[5.09,.655,.71,1.005],
  [4.605,.644,.75,1.043],[4.135,.623,.805,1.009],[3.753,.596,.881,.904],
  [3.231,.52,.98,.733],[2.78,.396,1.045,.531],[2.32,.272,1.113,.305],[1.995,.064,1.201,.089]];
 const hoodRows=hood.map(([z,w,y,h])=>seq(coarse?8:26,t=>[w*sin(PI*(t-.5)),y+h*Math.pow(max(0,sin(PI*t)),.77),z]));
 if(!coarse){
  const well=hood.map(([z,w,y,h])=>seq(20,t=>[w*1.016*sin((t-.5)*PI),y+.023+min(h*.79+.032,.313+clamp(4.25-z,0,1)*.059)*sin(t*PI),z]));
  sheet(well,MATTE,(i,j)=>i===12?.23:j<3||j>17?.15:.046);
  for(const k of sides){
   sheet(hood.map(([z,w,y,h])=>[[k*w,y,z],[k*(w+.047),y-.016,z],[k*(w+.131),y-.18,z]]),TRIM,(i,j)=>[.23,.93,.4][j]);
   for(let j=1;j<hood.length;j++){
    const rail=([z,w,y,h])=>[k*w,y+.013,z];
    tube(rail(hood[j-1]),rail(hood[j]),.03,.03,.174,TRIM,5)
   }
   tube([k*.29,.79,4.045],[k*.29,1.47,3.863],.057,.055,.23,TRIM);
   sph([k*.308,1.12,4.67],[.153,.22,.3],[.19,.227,.159],MATTE,10);
   tube([k*.135,1.06,5.956],[k*.182,1.312,5.78],.015,.019,.31,TRIM);
   tube([.183*k,1.401,4.698],[.258*k,1.411,4.732],.094,.09,.273,TRIM,12);
   tube([k*.14,1.246,4.705],[k*.21,1.065,4.997],.045,.052,[.641,.58,.39],MATTE,6);
   face([[.061*k,1.13,.989],[.008*k,1.456,.647],[.008*k,1.451,.498],[.06*k,1.15,.532]],TRIM,.68)
  }
  for(let j=0;j<26;j++)tube(hoodRows[3][j],hoodRows[3][j+1],.018,.018,.17,TRIM,5);
  face([[-.18,1.056,5.949],[.18,1.056,5.949],[.184,1.33,5.765],[-.184,1.33,5.765]],MATTE,[.1,.59,.51]);
  sph([0,1.028,5.77],[.502,.162,.529],.137);sph([0,1.102,5.594],[.362,.108,.319],.068);
  sph([0,1.17,4.086],[.411,.402,.294],.125);sph([0,1.423,4.105],[.344,.214,.17],.071);
  sph([0,1.066,4.704],[.372,.346,.34],[.188,.216,.177]);
  sph([0,1.428,4.71],[.25,.265,.267],[.985,1,1.058],TRIM,20);
  sph([0,1.458,4.873],[.228,.125,.157],[.056,.091,.122],ALLOY);
  sph([0,1.319,4.965],[.137,.131,.083],[.117,.143,.154],MATTE);
  joint=5;
  for(const [x,z,r] of [[-1.47,-1.59,.415],[1.47,-1.59,.415],[0,5.26,.304]]){
   const y=r-2.407,k=x<0?-1:1,j=x-.175*k;
   tube([j*.7,-.55,z+.515],[j,y,z],.112,.073,1.03);
   tube([j*.68,-.7,z-.38],[j*.96,y+.238,z+.075],.069,.05,.81);
   tube([j,y,z],[x+.124*k,y,z],.107,.095,.85);
   const wheel=(dx,t)=>seq(18,a=>[x+dx*k,y+r*t*sin(a*tau),z+r*t*cos(a*tau)]);
   sheet([wheel(-.145,.57),wheel(-.132,.9),wheel(-.1,1),wheel(.1,1),wheel(.132,.906),wheel(.145,.57)],MATTE,.107,null,true);
   tube([x-.154,y,z],[x+.154,y,z],r*.587,r*.587,.82,ALLOY,18);
   tube([x-.163,y,z],[x+.163,y,z],r*.32,r*.32,.31,ALLOY,12)
  }
  joint=0
 }
 sheet(hoodRows,GLASS,1);
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
};
