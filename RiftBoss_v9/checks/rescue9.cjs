'use strict'
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const bounds=JSON.parse(read('bounds.json'))
const c=new Proxy({globalAlpha:1,canvas:{}},{get:(t,k)=>t[k]??(()=>c)})
const el={style:{},getContext:()=>c}
const env={assert,console,window:{RIFT_BOUNDS:bounds},localStorage:{},Path2D:class {},
 document:{hidden:false,createElement:()=>el,getElementById:()=>el,querySelector:()=>el}}
const src=['throw-arm.js','projectile.js','vortex.js','run.js'].map(read).join('\n;\n').split('boot().catch')[0]
vm.runInNewContext(src+'\n;('+test.toString()+')()\n})()',env)
function test(){
 for(const k of Object.keys(bounds))im[k]={src:k}
 let seed=5678,walks=0,revivals=0,bats=0,landings=0
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const dt=1/120
 for(const lv of [1,2,3,4,5,6,8,10,20,50,100]){
  level=lv
  for(let i=0;i<20;i++){
   start()
   assert(s.bats.length>=2,'insufficient bat variety in level '+lv)
   assert(!s.bats[0].hover&&s.bats[1].hover)
   for(const b of s.bats){
    const r=s.roads[b.road]
    assert(b.x-r.x>=s.speed*.82&&r.end-b.x>=s.speed*.82)
    assert(s.events.every(e=>e.index!==b.road&&Math.abs(b.x-e.at)>=s.speed*2.25))
    const y1=batHeight(b)
    s.age+=.4
    if(!b.hover)assert.equal(y1,batHeight(b))
    else assert.notEqual(y1,batHeight(b))
    bats++
   }
  }
 }
 for(const mode of ['run','jump','dash','shield'])for(const n of [0,1]){
  level=2;start()
  const b=s.bats[n]
  s.d=b.x;s.on=b.road;s.last=b.road;s.y=s.roads[b.road].y
  if(mode==='jump'){s.on=-1;s.y-=158}
  if(mode==='dash')s.power=2
  if(mode==='shield')s.guard=2
  checkBats();assert.equal(b.gone,mode!=='jump');assert.equal(s.lives,mode==='run'?2:3)
  s.inv=0;checkBats();assert.equal(s.lives,mode==='run'?2:3,'repeat contact')
 }
 level=1;start()
 s.lives=1;s.score=777;s.d=50
 hurt('hit')
 assert.equal(s.lives,3);assert.equal(s.guard,4.5);assert.equal(s.revivals,1)
 assert.equal(s.score,777);assert.equal(s.d,50);assert.equal(screen,'play')
 s.inv=0;hurt('shield');assert.equal(s.lives,3)
 for(const id of ['blue','cat']){
  hero=id
  for(const lv of [1,2,3,4,5,8,20,100]){
   level=lv;start();let wasLanding=false
   assert.equal(world,id==='cat'?1:0)
   for(let i=0;i<120*240&&screen==='play';i++){
    const d=s.d,score=s.score
    step(dt)
    assert(s.d>=d,'lost distance on '+lv)
    assert(s.score>=score,'lost score on '+lv)
    assert(s.lives>0&&s.lives<=3&&!s.death,'death interrupt')
    if(!wasLanding&&s.landing?.rescue)landings++
    wasLanding=!!s.landing
   }
   assert(s.won&&s.arrived&&s.dodges===2&&screen!=='play','no-input soft lock '+JSON.stringify([level,screen,s.phase,s.d,s.target,s.dodges]))
   assert(s.revivals>0)
   revivals+=s.revivals;walks++
  }
 }
 console.log('PASS: '+bats+' bat positions, both bat contacts, immunity, '+walks+' full no-input runs, '+landings+' rescues and '+revivals+' revivals without rewinding')
}

