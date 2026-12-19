const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
const ctx=new Proxy({},{get:()=>()=>ctx}),el={getContext:()=>ctx}
const env={console,document:{createElement:()=>el,getElementById:()=>el,querySelector:()=>el},localStorage:{},window:{RIFT_BOUNDS:JSON.parse(read('bounds.json'))},Path2D:class {},assert}
vm.runInNewContext(read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]+`
for(let k in bounds)im[k]={src:k}
let seed=271,deferred=0,onTime=0,low=1000,maxTime=0,minTime=9
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
for(let run=0;run<1800;run++){
 const n=1+run%32,chosen=people[(run+Math.floor(run/32))%4]
 const map=['blue','red'].includes(chosen)?0:1
 level=n;hero=chosen;world=1-map;start()
 assert.equal(hero,chosen);assert.equal(world,map,'start must correct a stale destination')
 const expected=n<=2?n-1:2+(n-3)%3
 assert.equal(queenTier(n),expected)
 const {roads,events,target}=s
 assert.equal(events.length,2)
 for(const [i,e] of events.entries()){
  assert(Math.abs(e.at/target-[.55,.80][i])<1e-9)
  const a=roads[e.index]
  assert(e.at>=a.x+200)
  assert(a.end-e.at>=325)
  low=Math.min(low,a.end-e.at)
 }
 for(let i=1;i<roads.length;i++){
  assert(roads[i].w>=485)
  const gap=roads[i].x-roads[i-1].end
  assert(gap>=135.9999&&gap<=243.00001)
 }
 if(run>=96)continue
 // This replay only taps for gaps and boss attacks.
 s.bats=[]
 const markers=events.map(e=>e.at),plannedRoads=events.map(e=>e.index)
 let entry=0,charges=0,slaps=0,points=0,asked=0,last='',unlocked=-1
 let battleAt=0,encounters=0,crossedInDash=false
 for(let i=0;i<23000&&screen==='play';i++){
  if(s.phase)assert.equal(activeQueen(),expected,'changed boss during stage '+n+' / '+s.phase)
  if(s.phase!==last){
   const z=last=s.phase
   if(z==='debut'){entry++;unlocked=i}
   if(z==='rush'||z==='throw'){
    assert.equal(z,n<3?'rush':'throw','unexpected attack on stage '+n)
    charges++
    if(charges===1){
     const time=(i-unlocked)/120
     maxTime=Math.max(maxTime,time);minTime=Math.min(minTime,time)
     assert(time>=3&&time<=4)
    }
   }
   if(z==='ready')assert(!s.carry,'the dash must not resume after a fight')
   if(z==='pull')asked++
   if(z==='slap')slaps++
  }
  if(s.phase==='throw'){
   assert(s.bossX>800&&s.bossX<1100,'the caster must stay on the right')
   if(!(expected===4&&!s.dodges)&&s.bx<740&&s.on>=0)jump()
  }
  if(s.phase==='rush'&&s.bx<850&&s.on>=0)jump()
  if(s.phase==='pull'&&s.timer>=.23+.3*s.escape)jump()
  if(!s.phase&&!s.arrived&&!s.power&&!s.landing&&s.on>=0&&s.roads[s.on].end-s.d<32)jump()
  const before=s.arrived,d=s.d,inBattle=!!s.phase,automatic=s.power>0||!!s.landing
  if(inBattle){
   assert(!automatic,'boss interrupted a dash or safe descent')
   assert.equal(s.d,battleAt)
  }
  step(1/120)
  assert(s.d>=d,'progress reversed on level '+n)
  if(inBattle)assert.equal(s.d,d,'distance changed during the encounter')
  if(!inBattle&&encounters<2&&automatic&&d<=markers[encounters]&&s.d>=markers[encounters])crossedInDash=true
  if(crossedInDash&&!s.power&&!s.landing)assert(s.phase,'missed the deferred encounter on landing')
  if(!inBattle&&s.phase){
   const marker=markers[encounters]
   assert.equal(s.phase,encounters?'ready':'debut')
   assert.equal(s.dodges,encounters)
   assert(s.d>=marker,'encounter started before the marker')
   assert.equal(events[encounters].at,marker)
   assert.equal(events[encounters].index,plannedRoads[encounters])
   assert.equal(s.duelSpot.at,s.d)
   assert.equal(s.duelSpot.index,s.last)
   if(s.d>marker){
    assert(crossedInDash,'only a dash or safe landing can defer a boss')
    assert(roads[s.last].end-s.d>=.90*s.speed-1e-6,'not enough track left after the automatic landing')
    deferred++
   }else{
    assert.equal(s.last,plannedRoads[encounters])
    onTime++
   }
   const a=roads[s.last]
   assert(a.x<=s.d&&s.d<=a.end&&a.y===s.floor,'unsafe encounter position')
   battleAt=s.d;encounters++;crossedInDash=false
  }
  if(s.arrived&&!before){assert.equal(s.score-points,1000);assert(s.won)}
  points=s.score
 }
 assert.equal(screen,'end','trial '+run+' '+screen+' '+s.reason)
 assert.equal(encounters,2);assert.equal(entry,1);assert.equal(charges,2);assert.equal(asked,1);assert.equal(slaps,1)
 assert.equal(s.lives,3);assert.equal(s.cleared,roads.length-1)
 assert.equal(s.d,target);assert(!s.power&&!s.landing)
 assert.equal(goalBadge(.54,s.y,s.y).h,0)
 assert.equal(world,map);assert.equal(hero,chosen)
 assert(ui.innerHTML.includes('data-key="next"'))
 action('next')
 assert.equal(screen,'play');assert.equal(level,n+1)
 assert.equal(world,map);assert.equal(hero,chosen)
 assert.equal(s.d,0);assert.equal(s.lives,3)
}
assert(onTime>0&&deferred>0)
assert.equal(onTime+deferred,192)
console.log('PASS: 1800 layouts, 96 complete runs. First dash or projectile after '+minTime.toFixed(2)+'–'+maxTime.toFixed(2)+' s. Shortest planned safe section '+low.toFixed(1)+'. Encounters on time: '+onTime+', deferred until landing: '+deferred+'.')
})()`,env)
