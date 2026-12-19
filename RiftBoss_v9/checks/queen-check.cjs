'use strict'
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
const bounds=JSON.parse(read('bounds.json')),keys=['bat','violet','frost','inferno','abyss']
const painted=new Set()
const ctx=new Proxy({drawImage(image){if(keys.includes(image?.src))painted.add(image.src)}},
 {get:(obj,key)=>obj[key]??(()=>ctx)})
const node={style:{},getContext:()=>ctx}
const env={assert,console,keys,painted,Path2D:class {},localStorage:{},window:{RIFT_BOUNDS:bounds},
 document:{createElement:()=>node,getElementById:()=>node,querySelector:()=>node}}
// Check each form's real source dimensions against its crop before simulating play.
const images=[]
for(const key of keys.slice(1)){
 const box=bounds[key]
 assert(box,'missing bounds for '+key)
 const png=fs.readFileSync(path.join(__dirname,'..','assets',key+'.'+(box.ext||'png')))
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a',key+' is not a PNG')
 const {x,y,w,h}=box
 assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=png.readUInt32BE(16)&&y+h<=png.readUInt32BE(20),'invalid crop for '+key)
 assert(!images.some(other=>other.equals(png)),'duplicate queen art for '+key)
 images.push(png)
}
const source=read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]
vm.runInNewContext(source+'\n;('+checkQueens.toString()+')()\n})()',env)

function checkQueens(){
 assert.equal(typeof queenTier,'function','run.js must define queenTier(level)')
 assert.equal(typeof activeQueen,'function','run.js must define activeQueen()')
 for(const k in bounds)im[k]={src:k}
 const dt=1/120,tier=n=>n<=2?n-1:[2,3,4][(n-3)%3]
 const near=(actual,want)=>assert(Math.abs(actual-want)<1e-7,'level '+level+': '+actual+' != '+want)
 // Both attacks, the power-up, the black hole and the rebound use the same boss.
 function checkLook(){
  const want=tier(level)
  assert.equal(activeQueen(),want,'level '+level+' / '+s.phase+' at '+s.timer.toFixed(6)+' s')
  return want
 }
 function checkArt(draw){
  const want=checkLook()
  painted.clear()
  draw()
  for(const asset of painted)assert.equal(asset,keys[want],'another boss leaked into '+s.phase+' on level '+level)
  assert(painted.has(keys[want]),'missing '+keys[want]+' on '+s.phase+' at '+s.timer+' s, drew '+[...painted])
 }
 function checkTime(elapsed,expected,label){
  assert(elapsed>=expected-1e-7&&elapsed<=expected+dt+1e-7,
   'level '+level+' '+label+': '+elapsed+' s, expected '+expected+' s')
 }

 // Later bosses alternate, without resetting to the bat. Roll extreme values to
 // catch accidental stacking of randomized obstacles on top of boss difficulty.
 for(let n=1;n<=100;n++)assert.equal(queenTier(n),tier(n),'queen schedule at level '+n)
 for(level of [2,3,4,5,6,7,8,9,10,14,15,22,99,100]){
  const round=Math.floor((level-1)/2)
  for(const roll of [.02,.5,.995]){
   Math.random=()=>roll
   start()
   near(s.speed,260*Math.min(1.55,1+.1*Math.ceil(round/2)))
   near(s.threat,Math.min(1.55,1+.12*Math.floor(round/2)))
   for(let i=1;i<s.roads.length;i++){
    const gap=s.roads[i].x-s.roads[i-1].end
    assert(gap<=Math.min(243,.64*s.speed)+1e-7,'extra gap difficulty on level '+level)
   }
  }
 }
 for(level of [1,2,3,4]){
  start()
  assert.equal(s.threat,1)
  assert.equal(queenTier(level),level-1)
 }
 console.log('PASS: bat, sorceress and individual queen progression through level 100, base difficulty ramp')

 let seed=461
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function playLevel(){
  s.bats=[]
  const attack=level<3?'rush':'throw'
  const shot=['','','冰晶','火球','蝙蝠'][tier(level)]
  const order=['debut','ready',attack,'stun','ready',attack,'stun','summon','pulse','pull','cross','slap','down','fall']
  assert.equal(s.lives,3);assert.equal(s.score,0)
  assert.equal(s.events.length,2)
  near(s.events[0].at/s.target,.55);near(s.events[1].at/s.target,.8)
  const seen=[]
  let last='',hits=0,finishScore,warningTick,shotX,crossed
  let battleAt,boostAtMarker=false
  for(let i=0;i<24000&&screen==='play';i++){
   const z=s.phase
   if(z){
    checkLook()
    assert(!s.power&&!s.landing&&!s.carry,'dash overlapped a fight')
    if(!last){
     const trigger=s.target*(s.dodges===0 ? .55 : .8)
     if(!boostAtMarker)near(s.d,trigger)
     else assert(s.d>=trigger-1e-7,'fight began before the planned marker')
     battleAt=s.d;boostAtMarker=false
    }
    near(s.d,battleAt)
    if(z!==last){
     seen.push(z)
     if(z==='ready'){
      warningTick=i
      if(tier(level)>1&&s.dodges===1){
       const timer=s.timer
       for(const t of [.39,.75]){s.timer=t;checkArt(battleDraw)}
       s.timer=timer
      }
     }
     if(z===attack){
      const extra=tier(level)>1&&s.dodges===1 ? .75 : 0
      checkTime((i-warningTick)*dt,extra+.95/s.threat,'ready duration')
      if(shot){
       assert(battleText().includes(shot),'wrong projectile warning')
       near(s.bolt.x,s.throwStart.x);near(s.bolt.y,s.throwStart.y)
       assert(s.bolt.x>X&&s.bolt.x<s.bossX,'launch must be in front of the queen')
       shotX=Infinity;crossed=false
      }else assert(!s.bolt)
     }
     if(shot&&z==='stun'){
      assert(crossed&&!s.bolt&&!s.throwStart,'projectile should pass the hero and clear before stun')
     }
     if(z==='pulse'){
      const timer=s.timer
      for(const t of [.539999,.54,.540001]){
       s.timer=t;checkArt(battleDraw)
      }
      s.timer=timer
     }
     checkArt(game)
    }
    if(z==='throw'){
     const b=s.bolt
    const highBat=b.tier===4&&s.dodges===0
    if(b.tier===4)assert.equal(battleText(),highBat?'蝙蝠飛高，別跳！':'蝙蝠飛低，跳起來！')
     assert.equal(b.tier,tier(level));near(s.bx,b.x)
     assert(b.x<shotX,'projectile stalled or reversed')
     if(shotX>X&&b.x<=X){
      crossed=true
      if(highBat){
       assert(s.on>=0&&b.y<s.floor-240,'first bat must fly overhead while the player stays on the rail')
      }else assert(b.y<s.floor&&b.y>s.floor-85&&s.y<b.y,'the jump must clear the projectile')
      assert(s.bossX>s.throwStart.x,'queen charged the player during a throw')
     }
     shotX=b.x
    }
    if(z===attack&&!(tier(level)===4&&!s.dodges)&&s.bx<850&&s.on>=0)jump()
    if(z==='pull'&&s.timer>=.23+.30*s.escape){
     const tap=s.escape+1
     jump()
     assert.equal(s.escape,tap)
     assert.equal(s.phase,tap===4?'cross':'pull')
    }
    if(z==='slap'&&s.ricochet.hits!==hits){
     assert.equal(s.ricochet.hits,++hits)
     checkArt(battleDraw)
    }
   }else if(!s.arrived&&!s.power&&!s.landing&&s.on>=0&&s.roads[s.on].end-s.d<32)jump()
   last=z
   const score=s.score,arrived=s.arrived,distance=s.d,automatic=s.power>0||!!s.landing
   step(dt)
   assert(s.d>=distance,'distance reversed after a dash')
   if(!z&&automatic&&!s.won&&s.d>=s.target*(s.dodges===0 ? .55 : .8)-1e-7)boostAtMarker=true
   if(z){
    const reward=z===attack&&s.phase==='stun'?150:z==='cross'&&s.phase==='slap'?500:0
    assert.equal(s.score,score+reward,'unexpected reward on '+z)
   }
   if(!arrived&&s.arrived)finishScore=score+1000
   if(s.arrived)assert.equal(s.score,finishScore,'finish reward must be awarded once')
  }
  assert.equal(screen,'end','level '+level+' stopped on '+screen+' / '+s.phase)
  assert.deepEqual(seen,order)
  assert(hits===3||hits===4)
  assert(s.won);assert.equal(s.lives,3);assert.equal(s.dodges,2);assert.equal(s.escape,4)
  assert.equal(s.d,s.target);assert.equal(s.score,finishScore)
 }
 for(const [character,map] of [['blue',0],['red',0],['fox',1],['cat',1]]){
  // Deliberately seed the wrong map to catch a stale selection on startup.
  world=1-map;level=1;hero=character;start()
  for(let n=1;n<=10;n++){
   if(n>1)action('next')
   assert.equal(level,n);assert.equal(world,map);assert.equal(hero,character)
   assert(!s.practice)
   playLevel()
   assert.equal(world,map)
   assert(ui.innerHTML.includes('data-key="next"'))
   assert(!/data-key="(arena|trial4|trial5|watchNext|songTrial)"/.test(ui.innerHTML))
  }
 }
 console.log('PASS: 40 full runs, all 4 characters retain their map, rush and throw attacks, same boss at both markers or after landing and through the 0.54 s pulse, four taps, rebounds and scores')

 // A missed second attack still has the extra warning before the buffered jump.
 for(level of [1,2,3,4,5,6,7,8,9,10,15]){
  start();s.seen=true;s.dodges=1;beginDuel(s.events[1])
  for(let i=0;i<600&&screen==='play'&&s.lives===3;i++)step(dt)
  assert.equal(screen,'play');assert.equal(s.lives,2);assert(s.inv>0&&!s.death)
  assert.equal(s.phase,'ready');assert.equal(s.dodges,1);near(s.d,s.events[1].at)
  const extra=level>=3 ? .75 : 0,release=extra+.81/s.threat
  let ticks=0,launch
  jump();assert(s.buffer)
  while(s.phase==='ready'&&ticks<240){
   checkLook()
   if(s.timer<release){
    if(s.timer>=extra)jump()
    assert.equal(s.jumps,0,'jump escaped the second warning early')
   }
   step(dt);ticks++
   if(s.jumps&&!launch)launch=ticks*dt
  }
  const attack=level<3?'rush':'throw'
  assert.equal(s.phase,attack);checkArt(battleDraw)
  checkTime(launch,release,'buffer release')
  checkTime(ticks*dt,extra+.95/s.threat,'retry ready duration')
  for(let i=0;i<180&&s.phase===attack;i++)step(dt)
  assert.equal(s.phase,'stun');assert.equal(s.dodges,2);checkArt(battleDraw)
 }
 console.log('PASS: every boss retry, delayed warning, jump buffer and second stun')

 // Keep the same boss and taps after a miss. The last heart triggers a shield and counter.
 for(level of [1,2,3,4,5,6,7,8,9,10]){
  const expected=level
  start();s.dodges=2;beginDuel(s.events[1])
  let tapped=false,summoned=false
  for(let lives=3;lives>0;lives--){
   for(let i=0;i<1600&&screen==='play'&&s.lives===lives;i++){
    if(s.phase)checkLook()
    if(tapped)assert.equal(s.phase,'pull','replayed an attack after a missed escape')
    if(s.phase==='summon'&&!summoned){summoned=true;checkArt(battleDraw)}
    if(s.phase==='pull'&&!tapped){
     assert.equal(s.escape,0)
     jump();jump();tapped=true
    }
    step(dt)
   }
   assert(summoned&&tapped);assert.equal(s.lives,lives===1?3:lives-1);assert.equal(s.score,0)
   assert.equal(screen,'play');assert.equal(s.death,0)
   near(s.d,s.events[1].at);assert.equal(s.dodges,2);checkLook()
   if(lives>1){
    assert.equal(s.phase,'pull');assert.equal(s.escape,2)
    assert.equal(s.swallow,.06);assert(s.inv>0)
   }else{
    assert.equal(s.guard,4.5);assert.equal(s.phase,'cross')
   }
  }
  action('pause');action('retry')
  assert.equal(level,expected);assert.equal(s.lives,3);assert.equal(s.dodges,0);assert.equal(s.score,0)
 }
 console.log('PASS: escape taps survive misses, final heart triggers counter and manual restart restores three hearts')
}
