'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8')
const ctx=new Proxy({},{get:()=>()=>ctx}),node={style:{},getContext:()=>ctx}
const video={play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}}
const env={assert,console,video,Path2D:class {},localStorage:{},window:{HTMLVideoElement:function(){},RIFT_BOUNDS:JSON.parse(read('bounds.json'))},
 document:{createElement:()=>node,getElementById:id=>id==='queenFilm'?video:node,querySelector:()=>node}}
const src=read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]
vm.runInNewContext(src+'\n;('+check.toString()+')()\n})()',env)
function check(){
 for(const k in bounds)im[k]={src:k}
 const schedule=[0,1,2,3,4,2,3,4,2,3,4,2,3,4,2,3]
 for(const supported of [false,true]){
  if(supported)window.HTMLVideoElement=function(){}
  else delete window.HTMLVideoElement
  for(const [character,map] of [['blue',0],['red',0],['fox',1],['cat',1]]){
   level=1;world=1-map;hero=character;start()
   for(let old=1;old<schedule.length;old++){
    assert.equal(world,map);assert.equal(level,old)
    s.won=true;s.dodges=2;s.score=800;crossLine();celebrate(2)
    assert.equal(screen,'end');assert.equal(s.score,1800)
    assert(ui.innerHTML.includes('data-key="next"'))
    assert(!/data-key="(watchNext|arena|trial4|trial5)"/.test(ui.innerHTML))
    action('watchNext');assert.equal(screen,'end');assert.equal(level,old)
    action('next')
    assert.equal(screen,'play','film between stages '+old+' and '+(old+1))
    assert.equal(video.src,undefined)
    assert.equal(level,old+1);assert.equal(world,map);assert.equal(hero,character)
    assert.equal(s.lives,3);assert(!s.practice&&!s.won&&!s.dodges)
    assert.equal(s.d,0);assert.equal(s.score,0);assert.equal(s.phase,'')
    action('leaveFilm');action('next');assert.equal(level,old+1)
    assert.equal(activeQueen(),0,'a boss must not be visible at the start of a stage')
    beginDuel(s.events[0]);assert.equal(activeQueen(),schedule[old])
    if(!supported){
     s.stall=0;s.dodges=2;beginDuel(s.events[1])
     for(let i=0;i<400&&screen==='play'&&s.phase!=='pull';i++)step(1/120)
     assert.equal(s.phase,'pull');assert.equal(activeQueen(),schedule[old])
    }
    // Return to the road so the next iteration can use the normal finish flow.
    resumeRoad()
   }
  }
 }
 console.log('PASS: no film on stage advance, no skip buttons, no-video fallback and both maps across 16 stages')
}

