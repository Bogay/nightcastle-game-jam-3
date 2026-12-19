const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const visuals=new Set()
const ctx=new Proxy({},{get:(_,key)=>key==='drawImage'?image=>visuals.add(image):()=>ctx}),node={getContext:()=>ctx}
const env={Path2D:class {},console,visuals,document:{createElement:()=>node,getElementById:()=>node,querySelector:()=>node},
 localStorage:{},window:{RIFT_BOUNDS:JSON.parse(read('bounds.json').trim())},assert}

// Exercise the same controls, physics and draw calls as play, without starting the browser loop.
const source=read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]
vm.runInNewContext(source+'\n;('+testGame.toString()+')()\n})()',env)

function testGame(){
 for(const k in bounds)im[k]={src:k}
 bgCache=[im.space,im.cake]
 const dt=1/120,drawBat=bat,originalQueen=drawQueen
 let lastBat,lastQueen
 bat=(...args)=>{lastBat=args;drawBat(...args)}
 drawQueen=(...args)=>{lastQueen=args;originalQueen(...args)}
 function draw(){
  lastBat=lastQueen=undefined
  visuals.clear()
  game()
  const cake=hero==='fox'||hero==='cat'
  assert(visuals.has(cake?im.cake:im.space),'wrong sky for '+hero)
  assert(visuals.has(cake?im.cakeBridge:im.spaceBridge),'wrong rail for '+hero)
  assert(!visuals.has(cake?im.spaceBridge:im.cakeBridge),'mixed rail sets for '+hero)
  if(screen==='play')hud()
  if(screen==='play'&&s.phase==='throw'){
   assert(!document.querySelector('.jump').hidden,'jump control hidden during projectile attack')
   assert(lastQueen&&lastQueen[1]>800,'the queen moved along with her projectile')
   assert.equal(lastQueen[0],s.bolt.tier)
   assert(battleText().includes(['','','冰晶','火球','蝙蝠'][activeQueen()]))
  }
  return lastBat
 }
 function until(label,done,seconds,act){
  let ticks=0
  while(!done()&&screen==='play'&&ticks<seconds*120){
   if(act)act()
   const distance=s.d,inBattle=!!s.phase
   step(dt)
   if(inBattle)assert.equal(s.d,distance,'distance changed in combat')
   if(ticks++%(s.phase?12:100)===0)draw()
  }
  assert(done(),`level ${level}, expected ${label}, got ${screen} / ${s.phase||'road'} at ${s.d/s.target}`)
  return ticks*dt
 }
 const toPhase=(name,seconds,act)=>until(name||'road',()=>s.phase===name,seconds,act)
 function runRoad(){
  if(!s.power&&!s.landing&&s.on>=0&&s.roads[s.on].end-s.d<32)jump()
 }
 function loseHeart(){
  const {phase,d,score,lives,dodges,last,escape}=s
  until('lost heart',()=>s.lives!==lives,7)
  assert.equal(screen,'play')
  assert.equal(s.death,0)
  assert.equal(s.lives,lives===1?3:lives-1)
  assert.equal(s.d,d)
  assert.equal(s.last,last)
  assert.equal(s.duelSpot.at,d)
  assert.equal(s.duelSpot.index,last)
  assert.equal(s.on,last)
  assert.equal(s.score,score)
  assert.equal(s.dodges,dodges)
  if(lives===1){
   assert.equal(s.guard,4.5)
   assert.equal(phase,'pull');assert.equal(s.phase,'cross')
  }else{
   assert(s.inv>0)
   assert.equal(s.phase,phase==='pull'?'pull':'ready')
   assert.equal(s.escape,escape)
   if(phase==='pull')assert.equal(s.swallow,.06)
  }
  assert.equal(s.jumps,0)
  assert(!s.buffer)
 }
 function countdown(buffer){
  if(buffer){
   jump()
   assert(s.buffer)
  }
  // The three projectile casters get an extended second warning.
  const change=level>=3&&s.dodges===1 ? .75 : 0
  const jumpAt=change+.81/s.threat,attackAt=change+.95/s.threat
  const elapsed=toPhase(level<3?'rush':'throw',attackAt+2*dt,()=>{
   if(s.timer<jumpAt-1e-7){
    if(buffer&&level===1)jump()
    assert.equal(s.jumps,0,'jump launched before the warning window')
    assert(s.vy>=0,'unexpected upward motion before the warning window')
   }else if(buffer&&s.timer>jumpAt+1e-7)assert.equal(s.jumps,1,'buffered jump was delayed')
  })
  assert(elapsed>=attackAt-1e-7&&elapsed<=attackAt+dt+1e-7,'wrong warning duration on level '+level)
  assert.equal(s.jumps,buffer?1:0,'unexpected jump count at the start of the attack')
  return elapsed
 }
 function duel(index,miss=false){
  assert.equal(s.phase,'')
  assert(!s.won)
  const {at,index:plannedRoad}=s.events[index],ratio=index ? .8 : .55
  assert(Math.abs(at/s.target-ratio)<1e-9)
  let previous=s.d,boostAtMarker=false
  until('encounter '+ratio,()=>!!s.phase,100,()=>{
   assert(s.d>=previous,'the runner moved backwards on the road')
   previous=s.d
   if((s.power>0||s.landing)&&s.d+2*s.speed*dt>=at)boostAtMarker=true
   runRoad()
  })
  assert.equal(s.phase,index?'ready':'debut')
  assert(!s.power&&!s.landing&&!s.carry,'battle interrupted an automatic dash or landing')
  assert(s.d>=previous&&s.d>=at,'encounter started early or pulled the runner back')
  assert.equal(s.events[index].at,at)
  assert.equal(s.events[index].index,plannedRoad)
  assert.equal(s.duelSpot.at,s.d)
  assert.equal(s.duelSpot.index,s.last)
  if(s.d===at)assert.equal(s.last,plannedRoad)
  else assert(boostAtMarker,'encounter delayed without a dash')
  const floor=s.roads[s.last]
  assert(s.d>=floor.x&&s.d<=floor.end,'encounter outside the landing platform')
  assert.equal(s.floor,floor.y)
  assert.equal(s.dodges,index)
  let wait=0
  if(!index){
   wait=toPhase('ready',3,()=>{
    jump()
    assert.equal(s.jumps,0)
    assert.equal(s.vy,0)
    assert(!s.buffer,'a tap during the entrance was queued')
   })
   assert.equal(s.y,s.floor)
  }
  // Cover an early tap on level 1 and direct jumps over later charges and projectiles.
  const stayLow=activeQueen()===4&&!index
  wait+=countdown(level===1&&!index&&!miss)
  if(!index)assert(wait>=3&&wait<=4,'first warning lasted '+wait+' s')
  if(miss){
   if(stayLow)jump()
   loseHeart()
   countdown(!stayLow)
  }
  let passed=false
  const bossX=s.bossX
  toPhase('stun',1,()=>{
   if(level>=3){
    assert.equal(s.bossX,bossX)
    if(s.bx<X)passed=true
   }
   if(!stayLow&&s.bx<(level>=3?740:850)&&s.on>=0)jump()
  })
  if(level>=3)assert(passed,'projectile never passed the player')
  assert.equal(s.dodges,index+1)
  toPhase(index?'summon':'',2)
 }
 function blackHole(){
  toPhase('pulse',1)
  toPhase('pull',1.6)
  assert.equal(s.escape,0)
  assert(!s.won)
  draw()
 }
 function beatBat(){
  const score=s.score
  if(s.phase==='pull'){
   for(let i=s.escape+1;i<=3;i++){
    jump()
    assert.equal(s.escape,i)
    assert.equal(s.phase,'pull')
   }
   jump()
  }
  assert.equal(s.phase,'cross')
  toPhase('slap',1.2)
  assert.equal(s.score,score+500)
  const r=s.ricochet
  let hits=0
  toPhase('down',4,()=>{
   assert(!s.won)
   if(r.hits!==hits){
    assert.equal(r.hits,hits+1)
    assert.equal(r.path[hits].side,hits%2?-1:1)
    assert(draw(),'bat vanished on a rebound')
    hits++
   }
  })
  assert(hits===3||hits===4)
  assert.equal(r.frame,r.path.at(-1).end)
  assert.equal(r.path.at(-1).side,0)
  const down=draw()
  assert.equal(down[5],'down')
  const rest=toPhase('fall',2,()=>assert(!s.won))
  assert(rest>=1,'bat did not stay stunned')
  until('falling',()=>s.phase==='fall'&&s.timer>=.6,1,()=>assert(!s.won))
  const falling=draw()
  assert(falling[1]>s.floor&&falling[2]<down[2],'bat must fall and recede')
  toPhase('',1,()=>assert(!s.won))
  assert(s.won)
  assert.equal(draw(),undefined,'bat still visible on the road')
  assert.equal(s.score,score+500)
 }
 function finish(){
  let before
  until('finish line',()=>!!s.arrived,45,()=>{before=s.score;runRoad()})
  assert.equal(s.d,s.target)
  assert.equal(s.score,before+1000)
  until('end',()=>screen==='end',3,()=>{
   jump()
   assert.equal(s.d,s.target)
   assert.equal(s.score,before+1000,'finish reward repeated')
  })
  assert.equal(s.score,before+1000)
 }

 show('home');room(0);action('cat');assert.equal(world,1);action('dream')
 for(let i=0;i<730&&screen==='intro';i++)movieFrame(1/60)
 assert.equal(screen,'play');assert.equal(s.d,0);assert.equal(s.y,471)
 action('home');action('dream');action('skip');action('pause');action('play')
 s.bats=[]
 until('fall into the first gap',()=>s.lives===2,8)
 assert.equal(screen,'play');assert.equal(s.death,0);assert(s.inv>0&&s.landing?.rescue)
 const fallAt=s.d
 until('land on solid rails',()=>!s.landing,4,()=>assert(s.d>=fallAt))
 assert(s.on>0&&s.d>fallAt);assert.equal(s.y,s.roads[s.on].y)
 assert.equal(s.lives,2);assert.equal(s.dodges,0)
 draw()

 for(level of [1,2,3,4,5,6,7,9,18,30]){
  hero=people[level%4];start();s.bats=[]
  assert.equal(world,['blue','red'].includes(hero)?0:1)
  assert.equal(s.events.length,2)
  duel(0);duel(1);blackHole();beatBat();finish()
  assert.equal(s.lives,3);assert(s.transforms>0);assert(s.won);assert.equal(s.dodges,2)
  console.log('level',level,screen,'transforms',s.transforms,'gaps',s.cleared)
 }

 // Lose both encounters and the black hole once for each kind of attack.
 for(const lostLevel of [1,2,3,4,5,6,7,30]){
  level=lostLevel;start();s.bats=[]
  duel(0,true);duel(1,true);blackHole()
  assert.equal(s.lives,1)
  loseHeart()
  assert.equal(level,lostLevel);assert.equal(s.dodges,2)
  beatBat();finish()
  start();until('new road',()=>s.d>0,1);action('pause');action('retry')
  assert.equal(level,lostLevel);assert.equal(screen,'play')
  assert.equal(s.lives,3);assert.equal(s.score,0);assert.equal(s.d,0)
  assert.equal(s.dodges,0);assert(!s.won&&!s.seen)
 }

 // Three taps survive a missed escape. One last tap completes it without replaying the summon.
 s.bats=[]
 duel(0);duel(1);blackHole()
 jump();jump();jump()
 assert.equal(s.escape,3)
 loseHeart()
 assert.equal(s.escape,3)
 beatBat();finish()
 assert.equal(s.lives,2)
 console.log('PASS: automatic gap rescue, rush and projectile retries, three-heart shield and preserved escape taps')
}
