const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
// Track canvas transforms in logical pixels. Drawing operations can be no-ops.
const identity=[1,0,0,1,0,0],stack=[],motion={matches:false}
let matrix=identity
const ctx=new Proxy({
 save(){stack.push(matrix)},
 restore(){assert(stack.length);matrix=stack.pop()},
 transform(a,b,c,d,e,f){
  const [u,v,w,z,x,y]=matrix
  matrix=[u*a+w*b,v*a+z*b,u*c+w*d,v*c+z*d,u*e+w*f+x,v*e+z*f+y]
 },
 translate(x,y){this.transform(1,0,0,1,x,y)},
 rotate(t){const a=Math.cos(t),b=Math.sin(t);this.transform(a,b,-b,a,0,0)},
 scale(x,y){this.transform(x,0,0,y,0,0)},
 point(x,y){const [a,b,c,d,e,f]=matrix;return [a*x+c*y+e,b*x+d*y+f]},
 matrix(){return matrix}
},{get:(o,k)=>o[k]??(()=>ctx)}),node={style:{},getContext:()=>ctx}
const window={RIFT_BOUNDS:JSON.parse(read('bounds.json')),matchMedia(q){assert.equal(q,'(prefers-reduced-motion: reduce)');return motion}}
const env={console,assert,identity,motion,document:{createElement:()=>node,getElementById:()=>node,querySelector:()=>node},localStorage:{},window,Path2D:class {}}
vm.runInNewContext(read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]+`
for(let k in bounds)im[k]={src:k}
start()
let sample,mark
const palms={blue:[1427,747],red:[1421,753],cat:[1439,733],fox:[1453,732]}
pose=(k,i,x,y,h)=>{
 if(k!==hero+'Run')return
 const [a,b,w,l]=poses[k][i],[px,py]=palms[hero]
 sample={i,x,y,h,touch:c.point(x+(px-a-w/2)*h/l,y+(py-b-l)*h/l)}
}
const drawMark=printPalm
printPalm=g=>{
 // Read the local origin after printPalm has applied its own translation and rotation.
 g.ellipse=()=>{mark??=g.point(0,0)}
 drawMark(g)
 delete g.ellipse
}
function palmError(){
 assert(mark,hero+' handprint missing')
 assert.equal(sample.i,5)
 const dx=sample.touch[0]-mark[0],dy=sample.touch[1]-mark[1]
 return {dx,dy,error:Math.hypot(dx,dy)}
}
for(hero of people){
 Object.assign(s,{phase:'cross',age:3,floor:409,y:409,swallow:0,depart:0})
 let minTop=999
 for(let j=0;j<=125;j++){
  s.timer=Math.min(j/120,1.04);battleDraw()
  minTop=Math.min(minTop,sample.y-sample.h)
 }
 const old=sample
 mark=sample=null
 battle(0);assert.equal(s.phase,'slap');battleDraw()
 const delta=Math.hypot(sample.x-old.x,sample.y-old.y)
 const {dx,dy,error}=palmError()
 const cheek=[945-149*234/945,s.floor-136+61.5*234/945]
 assert(Math.hypot(mark[0]-cheek[0],mark[1]-cheek[1])<1e-6,'mark moved off the bat cheek')
 assert(delta<1e-6,hero+' shifted between cross and slap')
 assert(error<2,hero+' palm missed by '+error+' px')
 mark=sample=null
 game()
 const zoomError=palmError().error
 assert(zoomError<2,hero+' close-up palm missed by '+zoomError+' px')
 console.log(hero,{minTop:minTop.toFixed(2),crossToSlapDelta:delta,dx:dx.toFixed(2),dy:dy.toFixed(2),error:error.toFixed(2),zoomError:zoomError.toFixed(2)})
}

// Map each viewport corner back into the scene, including the pulse rotation.
for(const reduced of [false,true]){
 motion.matches=reduced
 assert.equal(quakeMode(),2,'the default camera impulse should be strong')
 for(let n=0;n<=14300;n++){
  const t=n/10000
  c.save();applyPulseCamera(t)
  const m=c.matrix()
  if(t<=0||t>=1.43)assert.deepEqual(m,identity)
  else{
   const [a,b,d,e,x,y]=m,det=a*e-b*d
   if(t===.54)assert(det>1,'pulse did not zoom in')
   for(const i of [0,1200])for(const j of [0,675]){
    const u=((i-x)*e-(j-y)*d)/det,v=((j-y)*a-(i-x)*b)/det
    assert(u>=-1e-7&&u<=1200.0000001&&v>=-1e-7&&v<=675.0000001,'uncovered edge at '+t)
   }
  }
  c.restore()
 }
 Object.assign(s,{phase:'pulse',timer:.54,on:-1})
 game()
 assert.deepEqual(c.matrix(),identity,'unbalanced camera matrix')
 assert(ui.style.transform)
 s.timer=1.43;game();assert(!ui.style.transform)
}
motion.matches=false
for(const hz of [20,24,30,60,90,120,144]){
 for(let offset=0;offset<10;offset++){
  let lo=0,hi=0,top=0,bottom=0
  for(let j=0;j<1.43*hz;j++){
   const q=quakeAt((j+offset/10)/hz)
   if(!q)continue
   lo=Math.min(q.x,lo);hi=Math.max(q.x,hi);top=Math.min(q.y,top);bottom=Math.max(q.y,bottom)
  }
  assert((hi-lo)*808/1200>25);assert((bottom-top)*808/1200>22)
 }
}
const actual=JSON.stringify(s),baseLevel=level
for(const strength of [0,1,2]){
 show('pause');action('quake'+strength);assert.equal(quakeMode(),strength)
 assert.equal(localStorage.riftQuake,String(strength),'manual shake choice not saved')
 action('tryQuake');assert.equal(screen,'quakeDemo')
 demoFrame(.54);assert.equal(!!ui.style.transform,!!strength)
 if(strength)assert(Math.abs(quakeAt(.54).x-(strength===1?-10.08:-28))<1e-6)
 demoFrame(1.1);assert(!ui.style.transform)
 demoFrame(.72);assert.equal(screen,'pause');assert.equal(JSON.stringify(s),actual)
 assert.equal(level,baseLevel);assert(!ui.style.transform)
}
action('tryQuake');demoFrame(.62)
window.onkeydown({code:'Escape'})
assert.equal(screen,'pause');assert(!ui.style.transform);assert.equal(JSON.stringify(s),actual)
action('play');assert.equal(screen,'play')
console.log('PASS: preview is isolated. 3 strengths, escape, resumption, motion at 20-144 fps.')
console.log('PASS: 14,301 pulse camera samples per motion setting, full coverage and HUD restore')

// Record the actual one-shot buffer and the two tone layers at each wall hit.
let clips=[],notes=[]
audio={
 sampleRate:44100,currentTime:0,state:'running',destination:{},
 createBuffer(ch,len,sr){
  assert.equal(ch,1);assert.equal(sr,this.sampleRate)
  const pcm=new Float32Array(len)
  return {getChannelData(){return pcm}}
 },
 createBufferSource(){return {
  connect(dest){assert.equal(dest,audio.destination)},
  start(t){
   assert.equal(t,audio.currentTime)
   const samples=this.buffer.getChannelData(0)
   assert.equal(samples.length,Math.ceil(.78*44100));const peak=Math.max(...samples.map(Math.abs))
   assert(peak>.09&&peak<=.180001,'pulse amplitude')
   clips.push(s.timer)
  }
 }}
}
tone=(freq,d,delay=0)=>notes.push({freq,delay,frame:s.ricochet?.frame})
for(const fps of [30,60,90,120,144,240]){
 const dt=1/fps
 clips=[];notes=[];phase('pulse')
 for(let n=0;n<2*fps&&s.phase==='pulse';n++){audio.currentTime+=dt;battle(dt)}
 assert.equal(s.phase,'pull')
 assert.equal(clips.length,1)
 assert(clips[0]>=.54&&clips[0]<.54+dt+1e-9)
 assert.deepEqual(notes.map(n=>n.freq),[125])
 for(const walls of [3,4]){
  const rand=Math.random
  Math.random=()=>walls===3?.25:.75
  notes=[];phase('cross');s.timer=1.04;battle(0)
  Math.random=rand
  assert.deepEqual(notes.map(n=>n.freq),[132,970])
  const path=s.ricochet.path
  assert.equal(path.length,walls+1)
  notes=[]
  for(let n=0;n<6*fps&&s.phase==='slap';n++)battle(dt)
  assert.equal(s.phase,'down')
  assert.equal(notes.length,2*walls+1)
  for(let i=0;i<walls;i++){
   const first=notes[2*i],second=notes[2*i+1]
   assert.equal(first.frame,path[i].end)
   assert.equal(second.frame,path[i].end)
   assert.equal(first.delay,0)
   assert.equal(second.delay,.016)
   assert.equal(second.freq,first.freq/2)
  }
  assert.deepEqual(notes.at(-1),{freq:104,delay:0,frame:path.at(-1).end})
 }
}
sound=false;clips=[];pulseSound();assert.equal(clips.length,0)
console.log('PASS: one pulse, one slap, one tone pair per wall, one landing, 3/4 hits at six rates and muted pulse')
})()`,env)
