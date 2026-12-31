// Exercise the real meshes, projection, UVs and non-WebGL depth renderer.
const {readFileSync}=require('node:fs'),assert=require('node:assert/strict');
const base=require('node:fs').existsSync('dist/index.html')?'dist/':'docs/';
const src=['flight','airframe','air-render'].map(n=>readFileSync(base+n+'.js','utf8')).join('\n');
let rasterCalls=0;
const canvas=()=>({width:300,height:150,getContext(){return{
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
 putImageData:(image)=>{rasterCalls++;this.bytes=image.data}
}}});
const {build,render}=new Function('document','paintAirframe',src+
 '\n return {build:buildAirframe,render:AirRenderer.render}')({createElement:canvas},()=>new Uint32Array(2048**2).fill(0x9b928c));
for(const coarse of [false,true]){
 const {vertices:v,indices:t}=build(coarse);
 const joints=new Set(),mats=new Set(),lo=[10,10,10],hi=[-10,-10,-10];
 assert(v.length%13===0&&t.length%3===0&&v.length/13<=65535);
 assert(t.every(i=>i<v.length/13)&&v.every(Number.isFinite));
 for(let i=0;i<v.length;i+=13){
  for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[i+j]);hi[j]=Math.max(hi[j],v[i+j])}
  assert(v[i+9]>=0&&v[i+9]<=1&&v[i+10]>=0&&v[i+10]<=1);
  mats.add(v[i+11]);joints.add(v[i+12])
 }
 assert(hi[2]>10&&lo[2]<-9&&hi[1]>3);
 assert(Math.abs(hi[0]+lo[0])<.001);
 for(const b of [-3,-2,-1,0,1,2,3])assert(joints.has(b));
 if(!coarse){assert(joints.has(5)&&lo[1]<-2.39);for(const m of [0,1,2,3,4,5,6,7,8])assert(mats.has(m))}
 console.log(coarse?'Distance':'Close-up',v.length/13,'vertices',t.length/3,'triangles')
}
const c={origin:[0,-8.12,26],right:[1,0,0],up:[0,1,0],forward:[0,0,1],lens:365,
 gear:0,night:false,free:false,power:.69,enemy:false,show:false,sun:[.3,.22,.92],skyUp:[0,1,0],
 angles:[0,0,0,0,0,0,0],cx:460,cy:245,time:3};
let checksum;
const noop=()=>{};
const target=new Proxy({
 drawImage(a,l,t,w,h,...args){
  assert(a.bytes&&w>0&&h>0&&w<=a.width&&h<=a.height&&args.every(Number.isFinite));
  const pixels=new Uint32Array(a.bytes.buffer);
  let count=0,total=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const v=pixels[y*a.width+x];
   if(v>>>24){count++;total+=v&255}
  }
  assert(count>w*h*.05&&count<w*h*.95&&total>0);checksum=total
 },
 createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
},{get:(o,k)=>o[k]||noop});
const image=props=>{render(target,{...c,...props});return checksum};
const initial=image({});assert.equal(image({time:4}),initial);assert.equal(rasterCalls,1);
assert.notEqual(image({power:1}),initial);
assert.notEqual(image({night:true}),initial);
// The wings and nacelles obscure the wheels from the chase camera.
const below={right:[1,0,0],up:[0,0,-1],forward:[0,1,0],origin:[0,0,36],lens:446,show:true,power:0};
assert.notEqual(image({...below,gear:1}),image(below));
assert.notEqual(image({angles:[-.2,-.2,.4,0,-.4,.2,.2]}),initial);
image({enemy:true,origin:[0,0,150]});assert.equal(image({}),initial);
for(let yaw of [0,.58,Math.PI/2,2.4,Math.PI]){
 const a=Math.cos(yaw),b=Math.sin(yaw);
 image({right:[a,0,-b],forward:[b,0,a],origin:[0,0,36],lens:446,show:true,power:0});
}
image({right:[1,0,0],up:[0,0,1],forward:[0,-1,0],origin:[0,0,36],lens:446,show:true,power:0});
console.log('Passed geometry, articulation, depth rendering, views, lighting and cache checks.');

