// Run with node checks/stride-check.cjs. Logical canvas pixels, without sticker outlines.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const src=fs.readFileSync(path.join(__dirname,'..','run.js'),'utf8').split('boot().catch')[0]
const canvas=new Proxy({},{get:()=>()=>canvas})
const node={getContext:()=>canvas}
const assets=JSON.parse(fs.readFileSync(path.join(__dirname,'..','bounds.json'),'utf8'))
const env={assert,console,document:{getElementById:()=>node,querySelector:()=>node,createElement:()=>({getContext:()=>canvas})},window:{RIFT_BOUNDS:assets},localStorage:{},Path2D:class{}}
vm.runInNewContext(src+`
for(const name of Object.keys(bounds))im[name]={src:name}
for(const k of people){
 show('home');action(k)
 assert.equal(hero,k);assert.equal(world,['fox','cat'].includes(k)?1:0)
 const r=rig[k],ankle=[],hips=[],planted=[],knee=[]
 let pointList=[]
 const savedLimb=limb
 limb=(g,a,b,...args)=>{pointList.push([a,b]);savedLimb(g,a,b,...args)}
 let nativeMax=0
 for(let n=0;n<steps;n++){
   const p=n/steps
   const [offset,lift,rotation]=shoePath(p)
   assert([offset,lift,rotation].every(Number.isFinite))
   assert(lift>=0)
   const h=r.clearance+10*Math.cos(2*TAU*(p+.06))
   const h2=r.clearance+10*Math.cos(2*TAU*(p+.56))
   assert(Math.abs(h-h2)<1e-6)
   hips.push(h*r.scale)
   ankle.push([offset*r.scale,-lift*r.scale])
   if(p<=.225)planted.push(offset*r.scale+160*p)
   for(const far of [false,true]){
     pointList=[];legs(c,k,p,h,far)
     const [[root,joint]]=pointList
     if(!far)knee.push(joint.map(num=>num*r.scale))
     const dist=Math.hypot(joint[0]-root[0],joint[1]-root[1])
     nativeMax=Math.max(nativeMax,dist)
   }
   const d=(n+.01)*160/steps
   runPose(k,d)
   assert.equal(gaitFrames.size,n+1)
 }
 limb=savedLimb
 const max=(arr)=>Math.max(...arr)
 const range=(arr)=>max(arr)-Math.min(...arr)
 const maxDelta=(arr)=>max(arr.map(([x,y],i)=>Math.hypot(x-arr[(i+1)%steps][0],y-arr[(i+1)%steps][1])))
 const drift=range(planted)
 const rise=range(hips)
 const cycleDelta=maxDelta(ankle)
 assert(drift<2,'foot slide while planted')
 assert(cycleDelta<11,'discontinuity at an ankle or cycle boundary')
 assert(rise<10,'torso bob too high')
 const bytes=[...gaitFrames.values()].reduce((a,t)=>a+t.width*t.height*4,0)
 assert(bytes<18*1048576,'excessive stride cache')
 assert(nativeMax<=({blue:68,red:75.5,fox:73,cat:71.5}[k])+.01,'overextended thigh')
 console.log(k,{plantedDriftPx:+drift.toFixed(2),maxAnkleStepPx:+cycleDelta.toFixed(2),maxKneeStepPx:+maxDelta(knee).toFixed(2),hipBobPx:+rise.toFixed(2),peakThighSheetPx:+nativeMax.toFixed(2),cachedMiB:+(bytes/1048576).toFixed(1)})
 for(const fps of [30,60,120]){
   start();s.stall=0;s.won=true
   for(let i=0;i<fps;i++){
     for(let sub=0;sub<120/fps;sub++)step(1/120)
     assert.equal(s.y,471)
     assert.equal(s.on,0)
     runPose(k,s.d)
   }
   assert(Math.abs(s.d-260)<1e-5)
   assert.equal(gaitFrames.size,steps)
   jump()
   assert(s.vy<0&&s.on<0)
   for(let i=0;i<120;i++)step(1/120)
   assert.equal(s.y,471)
   assert.equal(s.on,0)
 }
}
console.log('PASS: 4 runners, 40 phases, 3 frame rates, grounded and jump checks')
})()`,env)
