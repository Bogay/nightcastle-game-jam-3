// Optional soundtrack. Reuse the game AudioContext unlocked by a user tap.
// Only tick() starts sources: late decodes never start audio during a cutscene.
;(()=>{
'use strict'
const A='stage3a.mp3', B='stage3b.mp3', C='change.mp3', files=[A,B,C]
const local=new Map(), cache=new Map(), voices=new Set()
let ctx, run, playing, bookmark, trackB=false
// Track IDs are from the three shared Suno song pages. Their public audio
// may be unavailable or refuse cross-origin playback. Send no cookies.
const streams={
 [A]:'c3c578e9-8f8b-476a-9ea4-04b0c1dce7cf',
 [B]:'df835c09-ce42-4fd7-9c2b-ba7e3b890fce',
 [C]:'79ac33c1-8a52-4d3b-9233-e556b54a3aee'
}
let online=!!window.location && window.navigator?.onLine!==false
function included(file){return !!(window.RIFT_SHOWCASE?.[file]||window.RIFT_SONGS?.includes(file))}
function remote(file){return online&&streams[file]&&!local.has(file)&&!included(file)}
function setOnline(on){
 online=!!on
 for(const [key,v] of cache)if(v.remote){
  v.cancel?.abort()
  cache.delete(key)
 }
}
async function retrieve(file,item){
 const controller=item.cancel=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),12000)
 try{
  const url='https://cdn1.suno.ai/'+streams[file]+'.mp3'
  const res=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})
  if(!res.ok||Number(res.headers.get('content-length'))>32000000)throw Error('Music unavailable')
  const data=await res.arrayBuffer()
  if(!data.byteLength||data.byteLength>32000000)throw Error('Music unavailable')
  return data
 }finally{clearTimeout(timeout);item.cancel=null}
}
function name(file){
 if(!files.includes(file))return ''
 if(remote(file)){const v=cache.get(file);return v?.error?'連線失敗，使用內建配樂':v?.buf?'已載入 Suno 原曲':'遊玩時連線載入'}
 if(cache.get(file)?.error)return '無法播放，請重選'
 if(local.has(file))return local.get(file).name
 return window.RIFT_SHOWCASE?.[file]||window.RIFT_SONGS?.includes(file)?'已內建':''
}
function pick(file,onChange){
 if(!files.includes(file))return
 const input=document.createElement('input')
 input.type='file'
 input.accept='audio/*,.mp3,.m4a,.wav'
 input.onchange=()=>{
  const song=input.files?.[0]
  if(!song)return
  local.set(file,song)
  cache.get(file)?.cancel?.abort()
  cache.delete(file)
  if(bookmark?.file===file)bookmark=null
  onChange?.(file,song.name)
 }
 input.click()
}
// Decode only the current level's tracks. Failed or absent files use the synth.
function load(file,asset){
 if(!name(file))return null
 if(cache.has(file))return cache.get(file)
 const item={remote:!!remote(file)}
 cache.set(file,item)
 const context=ctx
 ;(async()=>{
  const bytes=item.remote?await retrieve(file,item):await (local.get(file)||await fetch(asset(file))).arrayBuffer()
  if(cache.get(file)!==item)return
  const buf=await new Promise((ok,fail)=>context.decodeAudioData(bytes,ok,fail))
  if(!(buf.duration>.1))throw Error('Empty track')
  if(file===C)item.cuts=cuts(buf)
  item.buf=buf
 })().catch(()=>{item.error=true})
 return item
}
function release(v){
 if(!voices.delete(v))return
 v.source.onended=null
 v.source.disconnect()
 v.gain.disconnect()
 if(playing===v)playing=null
}
function silence(resume){
 if(playing&&resume){
  const {file,index,at,start,offset,length}=playing
  bookmark={file,index,offset:(offset-start+ctx.currentTime-at)%length}
 }else if(!resume)bookmark=null
 for(const v of voices){v.source.stop();release(v)}
}
// Estimate phrase boundaries from sustained differences in level and brightness.
// Scan 25 ms bins near the expected thirds. A clear attack after a rest takes
// priority over the exact clock position. Silent or uniform audio keeps thirds.
function phrase(buf,goal){
 const pcm=buf.getChannelData(0), rate=buf.sampleRate
 const size=Math.max(1,Math.round(rate/40)),stride=Math.max(1,Math.floor(size/96))
 const at=Math.round(goal*rate/size)
 const radius=Math.min(720,Math.floor(buf.duration*.11*rate/size))
 const span=Math.min(72,radius)
 const bins=[],start=at-radius-span
 let peak=0
 for(let i=start;i<=at+radius+span;i++){
  let energy=0,high=0
  for(let p=i*size;p<(i+1)*size;p+=stride){
   const sample=pcm[p],delta=sample-pcm[p+1]
   energy+=sample*sample
   high+=delta*delta
  }
  const rms=Math.sqrt(energy*stride/size)
  bins.push([rms,Math.min(1,Math.sqrt(high/(energy+.00001)))])
  peak=Math.max(peak,rms)
 }
 if(peak<.0001)return goal
 let best=.14,cut=goal
 for(let i=span;i<=bins.length-1-span;i++){
  let before=0,after=0,low=0,high=0
  for(let k=0;k<span;k++){
   const prev=bins[i-k-1],next=bins[i+k]
   before+=prev[0];after+=next[0];low+=prev[1];high+=next[1]
  }
  const level=Math.abs(after-before)/(before+after+span*peak*.04)
  const color=Math.abs(high-low)/span
  const onset=Math.max(0,bins[i][0]-bins[i-1][0])/peak
  const distance=Math.abs(i+start-at)/radius
  const score=(level+color*1.6)*(1+onset*.8)*(1-.55*distance)
  if(score>best){best=score;cut=(i+start)*size/rate}
 }
 return cut
}
function cuts(buf){
 const duration=buf.duration
 const [first=0,second,third]=window.RIFT_CUES||[]
 if([first,second,third].every(Number.isFinite)&&0<=first&&first<second&&second<third&&third<duration)
  return [first,second,third,duration]
 const a=duration/3,b=duration*2/3
 if(duration<9||!buf.getChannelData)return [0,a,b,duration]
 return [0,phrase(buf,a),phrase(buf,b),duration]
}
function switchTo(file,item,index){
 if(!item?.buf||item.error)return !!playing
 if(playing?.item===item&&playing.index===index)return true
 const time=ctx.currentTime
 const points=item.cuts||[0,item.buf.duration]
 const start=points[index],end=points[index+1],length=end-start
 const offset=start+(bookmark?.file===file&&bookmark.index===index?bookmark.offset%length:0)
 const fade=playing?(file===C?.075:.38):.14
 const old=playing,source=ctx.createBufferSource(),gain=ctx.createGain()
 source.buffer=item.buf
 source.loop=true
 source.loopStart=start
 source.loopEnd=end
 source.connect(gain).connect(ctx.destination)
 gain.gain.setValueAtTime(0,time)
 gain.gain.linearRampToValueAtTime(.36,time+fade)
 const v={file,item,index,at:time,start,length,offset,source,gain}
 source.onended=()=>release(v)
 source.start(time,offset)
 voices.add(v)
 playing=v
 bookmark=null
 if(old){
  const vol=old.gain.gain
  const from=vol.value
  vol.cancelScheduledValues(time)
  vol.setValueAtTime(from,time)
  vol.linearRampToValueAtTime(0,time+fade)
  old.source.stop(time+fade)
 }
 return true
}
function tick(context,enabled,s,level,tier,asset){
 if(run!==s||ctx!==context){
  silence(false)
  if(ctx!==context)cache.clear()
  run=s
  ctx=context
  trackB=false
  for(const key of cache.keys()){
   if(key===C?tier<2:level!==3){cache.get(key)?.cancel?.abort();cache.delete(key)}
  }
 }
 if(!enabled||!s||ctx?.state!=='running'){
  silence(true)
  return false
 }
 // Use the same boss ID as the stage schedule. Stage 3 has two road
 // tracks of its own, so hand the music back to the road between attacks.
 const hasCue=tier>=2&&!s.won
 const inBattle=hasCue&&(s.phase||(level!==3&&s.dodges===1))
 const cue=hasCue&&(level!==3||s.d/s.target>=.47||inBattle)?load(C,asset):null
 if(inBattle&&cue?.buf)return switchTo(C,cue,tier-2)
 if(level===3){
  trackB=trackB||s.d/s.target>=.55||s.dodges>0
  const first=load(A,asset)
  const last=trackB||s.d/s.target>=.4||!first||first.error?load(B,asset):null
  const useB=(trackB&&last&&!last.error)||!first||first.error
  const road=useB?last:first
  if(playing?.file===C&&!road?.buf)silence(false)
  return switchTo(useB?B:A,road,0)
 }
 silence(false)
 return false
}
window.RiftMusic={name,pick,tick,setOnline,online:()=>online,cues:()=>cache.get(C)?.cuts?.slice()}
})()

