'use strict'
const fs=require('node:fs'),path=require('node:path')
const check=async script=>{
 const urls=[],active=[],input={click(){}}
 const globals={RIFT_SONGS:[]}
 const doc={createElement:()=>input}
 let n=0
 const assert=(condition,msg)=>{n++;if(!condition)throw new Error(msg)}
 const network=async url=>{urls.push(url);return {arrayBuffer:async()=>url}}
 const context={currentTime:0,state:'running',decodeAudioData:(u,ok,fail)=>{if(u==='bad')fail();else if(typeof u==='object')ok(u);else ok({duration:u==='change.mp3'?90:100,url:u})},createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}},connect(){},disconnect(){}}},createBufferSource(){const self={connect(x){return x},disconnect(){self.disconnected=true},start(at,t){self.t=t;active.push(self)},stop(when=0){self.stopAt=when}};return self}}
 Function('window','document','fetch',script)(globals,doc,network)
 const api=globals.RiftMusic
 let session={d:0,target:100,dodges:0,won:false},level=3
 const tick=(active=0,enabled=true)=>{
  const tier=level<3?level-1:2+(level-3)%3
  if(active&&active!==tier)throw Error('wrong cue for stage '+level)
  session.phase=active?'ready':''
  return api.tick(context,enabled,session,level,tier,x=>x)
 }
 const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()}
 const current=()=>active[active.length-1]
 assert(!tick(),'no audio')
 assert(urls.length===0,'no stray requests')
 globals.RIFT_SONGS.push('stage3a.mp3','stage3b.mp3','change.mp3')
 assert(!tick(),'async')
 await flush()
 assert(tick(),'A')
 assert(current().buffer.url==='stage3a.mp3'&&current().loopEnd===100,'A src')
 context.currentTime=16
 session.d=45
 tick()
 await flush()
 assert(urls.length===2,'B prefetch')
 session.d=55
 tick()
 assert(current().buffer.url==='stage3b.mp3'&&active[0].stopAt===16.38,'A->B fade')
 context.currentTime=19
 assert(!tick(0,false),'pause')
 assert(active.every(x=>x.disconnected),'No audio during cutscene')
 context.currentTime=25
 tick()
 assert(current().t===3,'unpause offset')
 session={...session,d:0}
 tick()
 assert(current().t===0&&current().buffer.url==='stage3a.mp3','restart')
 session.d=51;tick()
 await flush()
 assert(tick()&&current().buffer.url==='stage3a.mp3','stage 3 before the first duel')
 session.d=55
 assert(tick(2)&&current().loopStart===0&&current().loopEnd===30,'frost')
 session.dodges=1
 assert(tick(0)&&current().buffer.url==='stage3b.mp3','stage 3 second track on road after frost')
 session.d=80
 assert(tick(2)&&current().loopEnd===30,'same frost music for second duel')
 session.won=true
 assert(tick(0)&&current().buffer.url==='stage3b.mp3','third stage road after boss')
 level=4;session={...session,won:false,dodges:0}
 assert(tick(3)&&current().t===30&&current().loopEnd===60,'inferno')
 session.dodges=1;assert(tick()&&current().loopStart===30,'same inferno music after throw')
 level=5;session={...session,won:false,dodges:0}
 assert(tick(4)&&current().t===60&&current().loopEnd===90,'abyss')
 session.dodges=1;assert(tick()&&current().loopStart===60,'same abyss music after throw')
 context.currentTime=58
 tick(4,false)
 context.currentTime=102
 assert(tick(4)&&current().t===63,'resume exact within loop')
 session.won=true
 assert(!tick(0)&&active.every(x=>x.disconnected),'victory')
 globals.RIFT_CUES=[.2,12,20]
 level=2
 session={...session}
 assert(!tick(),"no queen cue for sorceress")
 level=3
 session={...session,won:false}
 tick()
 await flush()
 session={...session,won:false}
 tick(2)
 assert(current().t===.2&&current().loopEnd===12,'custom1')
 level=4;session={...session,won:false,dodges:0}
 tick(3)
 assert(current().t===12&&current().loopEnd===20,'custom2')
 level=5;session={...session,won:false,dodges:0}
 tick(4)
 assert(current().t===20&&current().loopEnd===90,'custom3')
 tick(4,false)
 let picked
 api.pick('change.mp3',(file,name)=>{picked=name})
 input.files=[{name:'new.mp3',arrayBuffer:async()=>'new.mp3'}]
 input.onchange()
 assert(picked==='new.mp3'&&api.name('change.mp3')===picked,'file selection')
 tick(4)
 tick(4,false)
 await flush()
 assert(active.every(x=>x.disconnected),'cleared despite delayed decode')
 assert(tick(4)&&current().buffer.url==='new.mp3'&&current().t===20,'new file')
 tick(4,false)
 api.pick('change.mp3')
 input.files=[{name:'bad.mp3',arrayBuffer:async()=>'bad'}]
 input.onchange()
 tick(4)
 await flush()
 assert(!tick(4),'bad track synth')
 delete globals.RIFT_CUES
 const sampleRate=8000,pcm=new Float32Array(90*sampleRate)
 for(let i=0;i<pcm.length;i++){
  const t=i/sampleRate
  pcm[i]=Math.sin(Math.PI*2*t*220)*(t<26.5?.08:t<64.5?.6:.17)
 }
 const fakeSong={duration:90,sampleRate,getChannelData:()=>pcm}
 api.pick('change.mp3')
 input.files=[{name:'phrases.mp3',arrayBuffer:async()=>fakeSong}]
 input.onchange()
 tick(4)
 await flush()
 assert(tick(4),'movie final phase')
 const points=api.cues()
 assert(Math.abs(points[1]-26.5)<.1&&Math.abs(points[2]-64.5)<.1,'detected phrase changes '+points)
 const clip=current()
 assert(clip.t===points[2]&&clip.loopEnd===90,'movie cue offset')
 assert(tick(4)&&current()===clip,'seamless movie into game')
 pcm.fill(0)
 tick(4,false)
 input.onchange()
 level=6;session={...session,won:false,dodges:0}
 tick(2)
 await flush()
 assert(api.cues().join(',')==='0,30,60,90','quiet audio falls back to thirds')
 for(let i=6;i<=16;i++){level=i;session={...session,won:false,dodges:1};assert(tick()&&current().loopStart===30*((level-3)%3),'matching cue on '+i)}
 return n
}
check(fs.readFileSync(path.join(__dirname,'../music.js'),'utf8')).then(n=>console.log(n+' music checks passed')).catch(e=>{console.error(e);process.exitCode=1})

