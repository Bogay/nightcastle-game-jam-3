'use strict'
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
for(const [key,seconds] of [['opening',6],['violet',4],['frost',4],['inferno',4],['abyss',4]]){
 const file=fs.readFileSync(path.join(__dirname,'..','assets',key+'.mp4'))
 const p=file.indexOf('mvhd')
 assert.equal(file.toString('ascii',4,8),'ftyp')
 assert.ok(p>0,'missing movie header for '+key)
 const long=file[p+4]===1
 const scale=file.readUInt32BE(p+(long?24:16))
 const duration=long?Number(file.readBigUInt64BE(p+28)):file.readUInt32BE(p+20)
 assert(Math.abs(duration/scale-seconds)<.051,'incorrect duration for '+key)
}

const code=read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]
async function run(skip,hz){
 const ctx=new Proxy({},{get:()=>()=>ctx})
 const makeNode=()=>({style:{},getContext:()=>ctx})
 const nodes={ui:makeNode()},history=[]
 function HTMLVideoElement(){
  this.paused=true
  this.play=()=>{this.paused=false;return Promise.resolve()}
  this.pause=()=>{this.paused=true}
  this.removeAttribute=k=>{delete this[k]}
  this.load=()=>{}
 }
 // A new DOM insertion must get a new video identity. A late callback belongs to its own video.
 let html=''
 Object.defineProperty(nodes.ui,'innerHTML',{set(v){
  html=v
  nodes.queenFilm=null
  if(v.includes('id="queenFilm"')){
   nodes.queenFilm=new HTMLVideoElement()
   history.push(nodes.queenFilm)
  }
 },get:()=>html})
 const env={console,assert,hz,skip,history,Path2D:class{},Image:class{async decode(){}},localStorage:{},HTMLVideoElement,
  window:{RIFT_BOUNDS:JSON.parse(read('bounds.json')),HTMLVideoElement},
  document:{hidden:false,getElementById:id=>id==='queenFilm'?nodes[id]:nodes[id]??=makeNode(),
   createElement:makeNode,querySelector:makeNode},requestAnimationFrame:()=>{}}
 const src=code+'\nwindow.checked=('+check.toString()+')()\n})()'
 vm.runInNewContext(src,env)
 await env.window.checked
}

async function check(){
 let impacts=0
 pulseSound=()=>{impacts++}
 function space(repeat=false){
  let prevented=false
  window.onkeydown({code:'Space',key:' ',repeat,preventDefault(){prevented=true}})
  assert(prevented)
 }
 if(skip){
  space()
  await boot()
  assert.equal(screen,'home','space while assets load must skip the film')
  assert.equal(history.length,0)
  action('splash')
 }else{
  await boot()
  const intro=$('queenFilm'),lateEnd=intro.onended
  space()
  assert.equal(screen,'home','opening video should go straight to the room')
  assert(intro.paused&&!intro.src)
  lateEnd()
  assert.equal(screen,'home')
  assert.equal(history.length,1)
  assert.equal(history.shift(),intro) // Count the replay and subsequent boss films from here.
  action('splash')
 }
 let ms=prev
 function tick(n=1){for(let j=0;j<n;j++)frame(ms+=1000/hz)}
 function until(label,done,seconds=5){
  for(let i=0;i<seconds*hz&&!done();i++)tick()
  assert(done(),label+' instead got '+screen+' / '+s?.phase)
 }
 function film(key,oldEnd){
  assert.equal(screen,'film')
  assert(ui.innerHTML.includes('data-key="leaveFilm"'))
  const video=$('queenFilm'),end=video.onended
  assert.equal(video.src,'assets/'+key+'.mp4')
  assert.equal(typeof end,'function')
  assert(!video.paused)
  oldEnd?.()
  assert.equal(screen,'film','old callback ended a newer movie')
  const frozen=JSON.stringify(s)
  action('jump');action('retry');action('pause')
  document.hidden=true;document.onvisibilitychange()
  assert(video.paused);tick(8)
  document.hidden=false;document.onvisibilitychange()
  assert(!video.paused);tick(4)
  assert.equal(screen,'film')
  assert.equal(JSON.stringify(s),frozen,'simulation advanced while showing a movie')
  if(skip)action('leaveFilm');else end()
  assert(video.paused)
  const destination=screen
  assert.notEqual(destination,'film')
  end();action('leaveFilm')
  assert.equal(screen,destination,'duplicate completion changed destination')
  return end
 }
 const stale=film('opening')
 assert.equal(screen,'splash')
 space()
 assert.equal(screen,'home','no shrink or second keypress on title')
 assert.equal(roomWait,6)
 space(true)
 assert.equal(screen,'home')
 show('splash');action('enter');assert.equal(screen,'shrink')
 space();assert.equal(screen,'home')
 space();assert.equal(screen,'intro')
 show('splash')
 action('enter')
 until('selection screen',()=>screen==='home',1.1)
 action('hold');action('cat');action('dream');action('skip')
 assert.equal(level,1);assert.equal(world,1);assert.equal(screen,'play')
 function approach(i){
  const e=s.events[i]
  assert(!s.phase&&!s.won)
  assert(s.d<e.at);assert.equal(s.dodges,i)
  s.d=e.at-.05;s.on=s.last=e.index;s.y=s.roads[e.index].y;s.stall=0
  tick()
  assert.equal(s.phase,i?'ready':'debut')
 }
 function dodge(i){
  approach(i)
  const attack=level<3?'rush':'throw'
  until(attack,()=>s.phase===attack&&s.bx<850)
  action('jump')
  until('stun',()=>s.phase==='stun')
  if(i===0)until('road after first attack',()=>!s.phase)
 }
 level=3;start();dodge(0);dodge(1)
 until('pulse',()=>s.phase==='pulse')
 assert.equal(activeQueen(),2);assert.equal(impacts,0)
 assert.equal(history.length,1)
 function waitForFilm(){
  until('power-up film',()=>screen==='film',3)
  assert.equal(s.phase,'pulse')
  assert(s.timer>=.54&&s.timer<.54+1/120+1e-6,'wrong transition instant '+s.timer)
 }
 waitForFilm()
 assert.equal(history.length,2)
 const freeze=s.d,points=s.score
 const previous=film('frost',stale)
 assert.equal(screen,'play');assert.equal(level,3)
 assert.equal(s.d,freeze);assert.equal(s.score,points)
 assert.equal(s.phase,'pulse');assert.equal(activeQueen(),2)
 tick()
 assert(ui.style.transform,'expected a visible camera response after the movie')
 action('pause')
 const timer=s.timer
 tick(3)
 assert.equal(screen,'pause');assert.equal(s.timer,timer)
 action('play')
 until('pull',()=>s.phase==='pull',2)
 assert.equal(s.lives,3);assert.equal(s.escape,0)
 assert.equal(history.length,2);assert.equal(impacts,1)
 for(let i=0;i<4;i++)action('jump')
 assert.equal(s.phase,'cross')
 until('victory',()=>s.won&&s.phase==='',10)
 assert.equal(s.score,points+500);assert.equal(history.length,2)
 assert.equal(screen,'play');assert(!s.arrived&&s.d<s.target)
 action('pause');action('retry')
 assert.equal(level,3);assert.equal(s.lives,3);assert.equal(s.dodges,0)
 assert.equal(s.phase,'');assert.equal(s.d,0)
 dodge(0);dodge(1)
 until('pulse',()=>s.phase==='pulse');waitForFilm()
 assert.equal(history.length,3)
 let lastEnd=film('frost',previous)
 until('retry pull',()=>s.phase==='pull',2)
 assert.equal(impacts,2)
 // Losing a heart resets suction in place, without a fresh summon or pulse.
 const location=s.d
 until('lost heart',()=>s.lives<3,7)
 assert.equal(s.lives,2);assert(s.inv>0&&!s.death)
 assert.equal(screen,'play');assert.equal(s.phase,'pull')
 assert.equal(s.d,location);assert(s.swallow<.09)
 assert.equal(history.length,3);assert.equal(impacts,2);assert.equal(s.escape,0)
 const schedule=['violet','frost','inferno','abyss','frost','inferno','abyss','frost','inferno','abyss']
 const forms={violet:1,frost:2,inferno:3,abyss:4}
 for(const [i,key] of schedule.entries()){
  const n=i+2
  level=n;start();s.stall=0;s.dodges=2;s.score=765;beginDuel(s.events[1])
  assert.equal(activeQueen(),forms[key])
  waitForFilm()
  assert.equal(activeQueen(),forms[key]);assert.equal(impacts,2+i)
  lastEnd=film(key,lastEnd)
  assert.equal(activeQueen(),forms[key])
  until('next boss pull',()=>s.phase==='pull',2)
  assert.equal(level,n);assert.equal(s.score,765);assert.equal(s.lives,3)
  assert.equal(activeQueen(),forms[key]);assert.equal(world,1)
  assert.equal(impacts,3+i);assert.equal(history.length,4+i)
 }
 level=1;start();s.stall=0;s.dodges=2;beginDuel(s.events[1])
 until('bat pull',()=>s.phase==='pull',3)
 assert.equal(history.length,3+schedule.length,'unexpected cutscene on stage 1')
 function exitToRoom(){
  window.onkeydown({code:'Escape'})
  assert.equal(screen,'home');assert.equal(roomWait,0)
  tick(hz*7);assert.equal(screen,'home','room count restarted after escape')
 }
 exitToRoom()
 space();assert.equal(screen,'intro');exitToRoom()
 start();s.lives=1;s.score=1300;s.d=250;s.stall=0
 hurt('hit');assert.equal(screen,'play');assert.equal(s.d,250)
 assert.equal(s.guard,4.5);assert.equal(s.lives,3);assert.equal(s.score,1300)
 tick(2);assert(s.d>250);assert(s.guard>4)
 action('pause');const guard=s.guard;tick(hz);assert.equal(guard,s.guard)
 space();assert.equal(screen,'play');exitToRoom()
 start();s.dodges=2;s.won=true;crossLine();celebrate(2);space()
 assert.equal(level,2);assert.equal(screen,'play')
 action('pause');exitToRoom()
 level=5;start();s.stall=0;s.dodges=2;beginDuel(s.events[1])
 waitForFilm()
 const v=$('queenFilm'),finished=v.onended
 exitToRoom();assert(v.paused&&!v.src);finished();assert.equal(screen,'home')
 console.log('PASS: one Space for immediate selection, automatic revival, pause freezes shield, keyboard continuation and ESC returns to idle room')
 console.log('PASS:',hz+' fps',skip?'skip':'natural end','opening, 4 separate boss films, impact, pause, retries and stale callbacks')
}
;(async()=>{await run(false,30);await run(true,60)})().catch(e=>{console.error(e);process.exitCode=1})
