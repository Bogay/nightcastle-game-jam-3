'use strict'
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
const ctx=new Proxy({},{get:()=>()=>ctx})
const node=()=>({style:{},getContext:()=>ctx}),elements=new Map()
function element(id){
 if(!elements.has(id))elements.set(id,node())
 return elements.get(id)
}
const writes=[]
const localStorage=new Proxy({riftBest:'37'},{set(obj,key,value){
 if(key==='riftBest')writes.push(value)
 obj[key]=value
 return true
}})
const env={assert,console,Path2D:class {},localStorage,writes,window:{RIFT_BOUNDS:JSON.parse(read('bounds.json'))},
 document:{createElement:node,getElementById:element,querySelector:element}}
const source=read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]
vm.runInNewContext(source+'\n;('+checkJourney.toString()+')()\n})()',env)

function checkJourney(){
 for(const k in bounds)im[k]={src:k}
 let seed=421
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const dt=1/120
 function choose(key,destination){
  assert(ui.innerHTML.includes('data-key="'+key+'"'),'missing '+key+' button on '+screen)
  action(key)
  assert.equal(screen,destination,key+' opened the wrong screen')
 }
 function atHome(){
  assert.equal(screen,'home')
  assert(!/魔王挑戰|data-key="(arena|trial4|trial5|film|songTrial|watchNext)"/.test(ui.innerHTML))
  const current=level
  for(const removed of ['arena','trial4','trial5','songTrial','watchNext','film']){
   action(removed);assert.equal(screen,'home');assert.equal(level,current)
  }
 }
 function fresh(n){
  assert.equal(screen,'play');assert.equal(level,n);assert(!s.practice)
  assert.equal(s.phase,'');assert.equal(s.lives,3);assert.equal(s.score,0)
  assert.equal(s.d,0);assert.equal(s.dodges,0);assert.equal(s.escape,0);assert(!s.won&&!s.arrived)
  assert.equal(activeQueen(),0)
  game();hud()
 }
 function until(label,done,seconds=5){
  for(let tick=0;screen==='play'&&!done()&&tick<seconds*120;tick++){
   if(tick%30===0){game();hud()}
   step(dt)
  }
  assert(done(),'level '+level+': expected '+label+', got '+screen+' / '+(s.phase||'road'))
 }
 const reach=name=>until(name,()=>screen==='play'&&s.phase===name)
 function approach(index){
  // Seek to a safe section immediately before the encounter. The next tick
  // uses the production road trigger and leaves the ordinary track intact.
  const e=s.events[index]
  assert.equal(screen,'play');assert(!s.phase&&!s.arrived&&!s.won)
  assert(s.d<e.at);assert.equal(s.dodges,index)
  s.d=e.at-.5*s.speed*dt;s.y=s.roads[e.index].y;s.on=s.last=e.index;s.stall=0
  step(dt)
  assert.equal(s.phase,index?'ready':'debut')
  assert.equal(s.d,e.at);assert.equal(s.floor,s.roads[e.index].y)
  assert.equal(s.last,e.index)
 }
 const attack=()=>level<3?'rush':'throw'
 function challenge(i){
  reach('ready')
  assert.equal(s.d,s.events[i].at);assert.equal(s.dodges,i)
  reach(attack())
 }
 function dodge(){
  until('incoming '+attack(),()=>s.bx<850,1)
  assert.equal(s.phase,attack())
  if(!(activeQueen()===4&&!s.dodges))action('jump')
  reach('stun')
 }
 function road(){
  reach('')
  assert(!s.arrived)
  const d=s.d
  until('runner back on the track',()=>s.d>d,1)
  assert.equal(s.phase,'')
 }
 function toPull(){
  approach(0);challenge(0);dodge();road()
  assert(!s.won&&s.d<s.events[1].at)
  approach(1);challenge(1);dodge()
  assert.equal(s.dodges,2)
  reach('summon');reach('pulse');reach('pull')
  assert.equal(s.d,s.events[1].at);assert.equal(s.escape,0)
 }
 function loseHeart(){
  const {lives,score,dodges,d,escape,phase}=s
  if(phase==='throw'&&activeQueen()===4&&!dodges)action('jump')
  until('loss of one heart',()=>s.lives!==lives,7)
  assert.equal(screen,'play');assert(!s.death)
  assert.equal(s.lives,lives>1?lives-1:3);assert.equal(s.score,score)
  assert.equal(s.dodges,dodges);assert.equal(s.d,d)
  assert.equal(high,+localStorage.riftBest)
  if(lives===1){
   assert.equal(s.guard,4.5);assert.equal(s.phase,'cross')
  }else{
   assert(s.inv>0);assert.equal(s.phase,phase==='pull'?'pull':'ready')
   assert.equal(s.escape,escape)
   if(phase==='pull')assert(Math.abs(s.swallow-.06)<1e-7)
  }
 }
 function threeTaps(){
  for(let i=1;i<=3;i++){
   action('jump')
   assert.equal(s.phase,'pull');assert.equal(s.escape,i)
  }
 }
 function win(){
  const before=s.score
  if(s.phase==='pull'){
   assert.equal(s.escape,3)
   action('jump')
  }
  assert.equal(s.phase,'cross')
  reach('slap');reach('down');reach('fall')
  reach('');assert(s.won);assert.equal(s.score,before+500)
  assert(s.d<s.target);assert(!s.arrived)
  assert.equal(s.dodges,2)
  road()
 }
 function finish(){
  const bestBefore=high
  const last=s.roads.length-1
  s.d=s.target-.2;s.on=s.last=s.cleared=last;s.y=s.roads[last].y
  s.stars.forEach(star=>star.got=true)
  const scoreBefore=s.score
  step(dt)
  assert(s.arrived);assert.equal(s.score,scoreBefore+1000)
  until('finish',()=>screen==='end',3)
  assert.equal(high,Math.max(bestBefore,s.score));assert.equal(+localStorage.riftBest,high)
  assert(writes.length>0)
  assert(ui.innerHTML.includes('data-key="next"'))
  assert(!/練習|data-key="(arena|trial4|trial5|watchNext)"/.test(ui.innerHTML))
 }
 show('home')
 for(const [k,map,n] of [['blue',0,1],['blue',0,2],['cat',1,3],['red',0,4],['fox',1,5],['red',0,6],['fox',1,7]]){
  atHome()
  choose(k,'home');choose('dream','intro');choose('skip','play')
  fresh(1);assert.equal(world,map)
  level=n;start()
  // Miss both attacks, retry them, then lose the final heart in the black hole.
  fresh(n)
  for(let i=0;i<2;i++){
   if(i)road()
   approach(i);challenge(i);loseHeart()
   challenge(i);dodge()
  }
  reach('pull');threeTaps();loseHeart()
  win()
  // The player may still choose to restart through the pause menu.
  choose('pause','pause');choose('retry','play');fresh(n)
  assert.equal(world,map);assert.equal(hero,k)
  toPull();threeTaps();loseHeart()
  reach('pull')
  assert.equal(s.d,s.events[1].at);assert.equal(s.lives,2);assert.equal(s.escape,3)
  win();finish()
  const bestBefore=high
  choose('next','play');fresh(n+1)
  assert.equal(world,map);assert.equal(hero,k)
  choose('pause','pause');choose('home','home')
  assert.equal(high,bestBefore)
 }
 console.log('PASS: story-only duels, road sections before, between and after attacks, retries, highscores and map continuity')
}
