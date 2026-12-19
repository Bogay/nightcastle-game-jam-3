'use strict'
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path')
const js=fs.readFileSync(path.join(__dirname,'..','music.js'),'utf8')
const files=['stage3a.mp3','stage3b.mp3','change.mp3']
const ids=['c3c578e9-8f8b-476a-9ea4-04b0c1dce7cf','df835c09-ce42-4fd7-9c2b-ba7e3b890fce','79ac33c1-8a52-4d3b-9233-e556b54a3aee']
const log=[],voices=[]
let fail=false
const online={location:{protocol:'https:'},navigator:{onLine:true}}
const endpoint=async(url,options)=>{
 log.push([url,options])
 if(fail)throw Error('offline')
 return {ok:true,headers:{get:()=>null},arrayBuffer:async()=>new ArrayBuffer(8)}
}
const ctx={currentTime:0,state:'running',decodeAudioData(bytes,success){assert.equal(bytes.byteLength,8);success({duration:60})},
 createBufferSource(){return {connect(g){return g},disconnect(){},start(t,offset){voices.push(offset)},stop(){}}},
 createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}},connect(){},disconnect(){}}}}
Function('window','document','fetch',js)(online,{},endpoint)
const api=online.RiftMusic, flush=()=>new Promise(r=>setImmediate(r))
let s={d:0,target:100,dodges:0,won:false},level=3
const tick=(tier=0,ready=true)=>{
 s.phase=tier?'throw':''
 return api.tick(ctx,ready,s,level,level-1,f=>f)
}
async function check(){
 assert(api.online());tick(0,false);assert.equal(log.length,0)
 tick();await flush();assert(tick());assert.equal(log.length,1)
 s.d=45;tick();await flush();assert(tick());assert.equal(voices.length,1)
 s.d=55;assert(tick());assert.equal(voices.length,2)
 tick(2);await flush();assert(tick(2));assert(tick());assert(tick(2))
 level=4;s={...s};assert(tick(3));level=5;s={...s};assert(tick(4))
 assert.deepEqual(voices,[0,0,0,0,0,20,40]);assert.equal(log.length,3)
 ids.forEach((id,i)=>{assert.equal(log[i][0],'https://cdn1.suno.ai/'+id+'.mp3');assert.equal(log[i][1].credentials,'omit')})
 tick(4,false);api.setOnline(false);assert(!tick(4));assert.equal(log.length,3)
 fail=true;api.setOnline(true);tick(4);await flush();assert(!tick(4));assert.match(api.name(files[2]),/連線失敗/)
 for(let i=0;i<100;i++)assert(!tick(4))
 assert.equal(log.length,4)
 console.log('PASS: simulated streaming, cue transitions, mute, offline fallback and no retry loop')
}
check().catch(e=>{console.error(e);process.exitCode=1})

