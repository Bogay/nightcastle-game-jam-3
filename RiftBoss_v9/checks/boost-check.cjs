'use strict'
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const c=new Proxy({},{get:()=>()=>c}),controls=new Map()
function element(id){
 if(!controls.has(id))controls.set(id,{style:{},getContext:()=>c})
 return controls.get(id)
}
const env={assert,console,requestAnimationFrame(){},Path2D:class {},localStorage:{},
 window:{RIFT_BOUNDS:JSON.parse(read('bounds.json'))},
 document:{hidden:false,createElement:()=>element('scratch'),getElementById:element,querySelector:element}}
const src=read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]
vm.runInNewContext(src+'\n;('+boostTests.toString()+')()\n})()',env,{filename:'boost-play.js'})

function boostTests(){
 let seed=4071,checks=0,gates=0,finishes=0,minRunway=Infinity
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(const k of Object.keys(bounds))im[k]={src:k}
 bgCache=[im.space,im.cake]
 const dt=1/120,seconds=4.5,rate=2,close=(a,b,label)=>assert(Math.abs(a-b)<1e-6,label+' '+a+' vs '+b)
 function reset(player,stage){
  hero=player;level=stage;start();s.stall=0;s.stars=[];s.bats=[]
  assert.equal(world,player==='fox'||player==='cat'?1:0)
  assert(!s.power&&!s.landing&&!s.charge)
 }
 function collect(){
  const star={x:s.d+s.speed*dt,y:s.y-70,got:false},points=s.score
  s.stars.push(star);step(dt)
  assert(star.got,'missed nearby star')
  assert(s.score>=points+25,'missing star score')
 }
 function launch(){
  for(let i=1;i<6;i++){
   collect()
   assert.equal(s.charge,i)
   assert.equal(s.power,0,'early dash')
   assert.equal(s.transforms,0)
  }
  collect()
  assert.equal(s.charge,0)
  assert.equal(s.transforms,1)
  close(s.power,seconds,'initial duration');hud();assert(document.querySelector('.jump').hidden)
 }
 function checkPause(){
  const before=JSON.stringify(s)
  action('pause');assert.equal(screen,'pause')
  frame(1100);action('jump');frame(1830);frame(6120)
  assert.equal(JSON.stringify(s),before,'pause consumed dash time or changed physics')
  action('play');assert.equal(screen,'play')
 }
 function dash(mash,pause=false){
  const altitude=s.y,origin=s.d,speed=s.speed
  for(let j=1;j<=540;j++){
   const before=s.d
   if(mash){
    if(j%3===0)action('jump')
    else if(j%3===1)window.onkeydown({code:'Space',preventDefault(){}})
    else canvas.onpointerdown()
   }
   if(pause&&j===201)checkPause()
   if(j===217)hurt('test hazard')
   if(j%30===5){collect();assert(s.starPops.some(p=>p.when===s.age),'missing bonus star feedback')}
   else step(dt)
   assert.equal(screen,'play')
   assert.equal(s.lives,3)
   assert(!s.death&&!s.phase,'dash interrupted')
   assert.equal(s.charge,0,'boost stars banked a second boost')
   assert.equal(s.transforms,1)
   close(s.power,seconds-j*dt,'timer at step '+j)
   close(s.d-before,speed*rate*dt,'speed at step '+j)
   if(j<540){
    close(s.y,altitude,'horizontal flight')
    const rail=s.roads.find(r=>s.d>=r.x&&s.d<=r.end)
    if(rail)assert(s.y<rail.y,'player intersects the rail while boosted')
   }
  }
  close(s.d-origin,speed*seconds*rate,'total dash travel')
  assert.equal(s.power,0)
 }
 function settle(){
  let ticks=0
  while(s.landing&&++ticks<=480){
   if(ticks===1)hurt('landing protection')
   const last=s.d
   if(ticks===2)collect()
   else step(dt)
   assert(s.d>=last-1e-6,'slid backwards')
   assert.equal(s.lives,3);assert.equal(s.power,0)
   if(s.landing)assert.equal(s.charge,0)
  }
  assert(ticks<=480,'stuck landing')
  assert(!s.death&&!s.landing)
  if(!s.phase){hud();assert(!document.querySelector('.jump').hidden)
   assert(s.on>=0,'returned control in midair')
   const r=s.roads[s.on]
   assert(s.d>=r.x&&s.d<=r.end)
   close(s.y,r.y,'landing height')
   const runway=(r.end-s.d)/s.speed
   minRunway=Math.min(runway,minRunway)
   assert(runway>=.35,'unsafe landing close to the next gap: '+runway+' seconds')
  }
 }
 function road(x,end,y){return {x,y,end,w:end-x}}
 // Place the exact expiry point in different parts of two ascending/descending spans.
 for(const player of people)for(const stage of [1,2,3,4,5,20])for(const offset of [-118,7,480])for(const mash of [false,true]){
  reset(player,stage)
  const lip=s.speed*(6*dt+seconds*rate)+offset
  s.roads=[road(-240,500,471),road(700,lip,409),road(lip+200,lip+1270,492),...s.roads.filter(r=>r.x>lip+1450)]
  launch();dash(mash,checks===0)
  if(offset<=7)assert(s.landing,'no safe transition above a gap or edge')
  settle()
  if(offset<=7)assert.equal(s.on,2,'must land on next rail')
  for(let i=0;i<36;i++)step(dt)
  assert.equal(s.on,s.last);assert(s.on>=0);assert.equal(s.lives,3)
  action('jump');assert(s.on<0&&s.vy<0,'jump control did not return after landing')
  checks++
 }
 // Use the actual render-loop clock as well as the fixed-timestep simulations above.
 for(const fps of [30,60,120]){
  reset(fps===60?'cat':'blue',3)
  launch()
  const height=s.y,origin=s.d
  prev=1000
  for(let n=1;n<=seconds*fps;n++){
   frame(1000+n*1000/fps)
   close(s.power,seconds-n/fps,'duration at '+fps+' fps')
   if(n<seconds*fps)close(s.y,height,'altitude at '+fps+' fps')
  }
  close(s.d-origin,s.speed*rate*seconds,'distance at '+fps+' fps')
  assert.equal(s.lives,3)
 }
 // Start on an actual encounter rail. Both gate types must wait without stealing any dash time.
 for(const player of people)for(const stage of [1,2,3,4,5,20])for(const index of [0,1]){
  reset(player,stage)
  const e=s.events[index]
  s.d=e.at-66;s.last=s.on=s.cleared=e.index;s.y=s.roads[e.index].y
  s.dodges=index;s.seen=!!index
  launch();dash(false)
  assert(s.d>e.at)
  settle()
  for(let j=0;!s.phase&&j<120;j++){
   const d=s.d
   step(dt)
   assert(s.d>=d-1e-6,'delayed gate rewound travel')
  }
  assert.equal(s.phase,index?'ready':'debut','missed or reordered delayed encounter')
  assert.equal(s.dodges,index)
  assert.equal(s.power,0);assert.equal(s.lives,3)
  assert.equal(activeQueen(),stage<=2?stage-1:2+(stage-3)%3)
  const checkpoint=s.d,platform=s.last,floor=s.floor,score=s.score
  assert(checkpoint>e.at+500,'did not reach a delayed encounter')
  assert(checkpoint>=s.roads[platform].x&&checkpoint<=s.roads[platform].end)
  const highBat=activeQueen()===4&&index===0
  for(let j=0;j<1200&&screen==='play'&&s.lives===3;j++){
   if(highBat&&s.phase==='throw'&&s.on>=0)action('jump')
   step(dt)
  }
  assert.equal(screen,'play','missing a delayed attack interrupted the game')
  assert(!s.death&&s.inv>0)
  assert.equal(s.lives,2);assert.equal(s.score,score)
  close(s.d,checkpoint,'damage restored stale encounter position')
  assert.equal(s.last,platform);assert.equal(s.on,platform)
  close(s.y,floor,'wrong rail after damage')
  assert.equal(s.phase,'ready');assert.equal(s.on,platform)
  assert.equal(s.last,platform);assert.equal(s.floor,floor);assert.equal(s.dodges,index)
  assert(!s.power&&!s.landing)
  const expected=stage<=2?'rush':'throw'
  for(let j=0;s.phase==='ready'&&j<360;j++)step(dt)
  assert.equal(s.phase,expected)
  if(!highBat)action('jump')
  for(let j=0;s.phase===expected&&j<240;j++)step(dt)
  assert.equal(s.phase,'stun');assert.equal(s.dodges,index+1)
  assert.equal(s.lives,2);assert.equal(s.score,score+150)
  close(s.d,checkpoint,'position drift after a successful retry')
  gates++
 }
 for(const player of people){
  reset(player,5)
  s.won=true;s.seen=true;s.dodges=2
  s.d=s.target-100;s.last=s.on=s.cleared=s.roads.length-1;s.y=s.roads.at(-1).y
  launch()
  const score=s.score
  for(let j=0;!s.arrived&&j<120;j++)step(dt)
  assert(s.arrived&&!s.power&&!s.landing)
  assert.equal(s.d,s.target);assert.equal(s.score-score,1000)
  assert.equal(s.lives,3)
  finishes++
 }
 console.log('PASS:',checks,'six-star dashes, 4.5 s at 2x, score, pause, taps and safe landings. Min runway',minRunway.toFixed(3),'s.',gates,'deferred battles with uninterrupted damage/retry and',finishes,'finishes')
}


