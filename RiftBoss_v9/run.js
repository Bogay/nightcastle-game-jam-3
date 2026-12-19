(()=>{
'use strict'
const $=id=>document.getElementById(id),ui=$('ui'),canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),im={},bounds=window.RIFT_BOUNDS,pi=Math.PI,TAU=2*pi
const people=['blue','red','fox','cat'],names=['星翼','赤焰','小雪','鈴鈴'],themes=['星河基地','草莓蛋糕城'],clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const worldFor=k=>k==='fox'||k==='cat'?1:0
let screen='loading',world=0,hero='blue',level=1,high=0,sound=true,audio,clock=0,prev=0,s,flash=0,fx=[],bgCache={},storeOK=true
try{high=Number(localStorage.riftBest)||0}catch{storeOK=false}
const paths={play:'M5 2V22L22 12Z',pause:'M5 3H10V21H5ZM14 3H19V21H14Z',sound:'M2 9H6L12 4V20L6 15H2ZM15 7Q21 12 15 17L14 15Q18 12 14 9ZM18 4Q27 12 18 20L17 18Q24 12 17 6Z',mute:'M2 9H6L12 4V20L6 15H2ZM14 9L16 7L19 10L22 7L24 9L21 12L24 15L22 17L19 14L16 17L14 15L17 12Z',help:'M4 8Q4 2 12 2Q20 2 20 8C20 13 14 12 14 16H10C10 10 16 11 16 8C16 5 8 5 8 8ZM10 18H14V22H10Z'}
function icon(k){return '<svg viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'}
function b(a,v,k='',label=''){return '<button data-key="'+a+'" class="'+k+'" '+(label?'aria-label="'+label+'"':'')+'>'+v+'</button>'}
// Quake preview: cancel active and scheduled effects on exit.
const liveEffects=new Set()
function trackEffect(source,gain){
 function release(){
  if(!liveEffects.delete(cancel))return
  source.onended=null
  source.disconnect()
  gain?.disconnect()
 }
 function cancel(){source.stop(audio.currentTime);release()}
 source.onended=release
 liveEffects.add(cancel)
}
function stopEffects(){for(const cancel of liveEffects)cancel()}
function tone(freq,d=.15,delay=0){if(!audio||!sound||document.hidden||audio.state==='closed')return;let osc=audio.createOscillator(),g=audio.createGain(),z=audio.currentTime+delay;osc.frequency.value=freq;g.gain.setValueAtTime(.075,z);g.gain.exponentialRampToValueAtTime(.0001,z+d);osc.connect(g).connect(audio.destination);osc.start(z);osc.stop(z+d);trackEffect(osc,g)}
// Original D minor chase theme. Schedule from the audio clock, never from game time.
const chaseTheme=(()=>{
 const bpm=[126,150,174,136]
 // Bass root, third, fifth and upper colour, in MIDI note numbers.
 const chords=[
  [38,53,57,64],[34,50,53,60],[41,57,60,67],[36,52,55,62],
  [43,58,62,69],[38,53,57,64],[34,50,53,60],[33,49,52,55]
 ]
 // One row per bar, alternating a question and its answer on the high bells.
 const tune=[
  [69,0,74,77,76,0,74,72], [70,0,65,0,69,70,74,0],
  [72,0,77,79,81,0,79,77], [76,0,0,72,67,69,72,0],
  [74,0,79,81,82,0,81,79], [77,0,74,0,69,72,74,0],
  [70,74,77,0,76,74,72,70], [69,0,73,76,81,0,73,0]
 ]
 const chase=[0,4,6,7],climax=[0,7,0,7],victory=[2,3,6,2]
 let ctx,bus,grain,strings,next=0,step=0,mode=-1,session,active=false
 const voices=new Set()
 function setup(ac){
  ctx=ac
  bus=ctx.createGain();bus.gain.value=0;bus.connect(ctx.destination)
  // Rounded, harmonically rich pizzicato voice for small tablet speakers.
  strings=ctx.createPeriodicWave(new Float32Array(8),new Float32Array([0,1,.52,.27,.12,.17,.05,.035]))
  grain=ctx.createBuffer(1,Math.floor(.16*ctx.sampleRate),ctx.sampleRate)
  const samples=grain.getChannelData(0)
  let seed=2871,prev=0
  for(let i=0;i<samples.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   let v=seed/2147483648-1
   samples[i]=(v-prev)*.5;prev=v
  }
 }
 function envelope(source,t,len,peak,attack=.005){
  const amp=ctx.createGain()
  amp.gain.setValueAtTime(0,t)
  amp.gain.linearRampToValueAtTime(peak,t+attack)
  amp.gain.exponentialRampToValueAtTime(.00002,t+len)
  source.connect(amp);amp.connect(bus)
  voices.add(source)
  source.onended=()=>{voices.delete(source);source.disconnect();amp.disconnect()}
  source.start(t);source.stop(t+len+.003)
 }
 function note(midi,t,len,peak,voice='sine'){
  let source=ctx.createOscillator()
  if(voice==='bow')source.setPeriodicWave(strings)
  else source.type=voice
  source.frequency.value=440*2**((midi-69)/12)
  envelope(source,t,len,peak)
 }
 function bell(midi,t,len,vol){
  note(midi,t,len,vol,'triangle')
  note(midi+12,t+.002,len*.54,vol*.38)
 }
 function drum(t,vol,low){
  const source=ctx.createOscillator()
  source.frequency.setValueAtTime(low?156:308,t)
  source.frequency.exponentialRampToValueAtTime(low?54:129,t+.093)
  envelope(source,t,low?.25:.17,vol,.002)
 }
 function brush(t,len,vol){
  const source=ctx.createBufferSource();source.buffer=grain
  envelope(source,t,len,vol,.002)
 }
 function playStep(t){
  const bar=step>>4,i=step%16,n=i>>1,beat=60/bpm[mode]
  const index=mode===1?chase[bar%4]:mode===2?climax[bar%4]:mode===3?victory[bar%4]:bar
  const [root,third,fifth,colour]=chords[index]
  const urgent=mode===1||mode===2,peak=mode===2
  if(i%4===0||urgent&&i%4===3){
   const bass=i%4===3?root+12:i===12?root+7:root
   note(bass,t,beat*.92,.048,'bow')
   if(i%4===0)note(bass+12,t,beat*.65,.019,'triangle')
  }
  if(!(i%2)||peak){
   const line=[root+12,fifth,third,fifth,colour,fifth,third,fifth]
   const pitch=peak&&i%2?root+12:line[n]
   note(pitch,t,beat*(peak?.64:.87),i%2?.018:.026,'bow')
  }
  if(!(i%2)){
   const melody=tune[index][n]
   if(melody)bell(melody,t,beat*(n%2?.82:1.4),.024)
   if(mode===3&&n%2===0)note(third+12,t,beat*1.5,.014)
  }
  if(i===0||i===8||urgent&&(i===6||i===14))drum(t,.045,true)
  if(i===4||i===12){drum(t,.02,false);brush(t,.145,.045)}
  else if(i%4===2||peak&&i%2)brush(t,.054,i%2?.011:.021)
  if(urgent&&i===15)drum(t,.022,false)
  // A rising chime blooms as the spell ignites.
  if(peak&&step===5)[74,81,86].forEach((m,j)=>bell(m,t+j*.026,.64,.018))
  step=(step+1)%128
 }
 function stop(){
  if(!active)return
  const t=ctx.currentTime
  bus.gain.cancelScheduledValues(t)
  bus.gain.setTargetAtTime(0,t,.008)
  for(const v of voices)v.stop(t+.035)
  active=false
 }
 return function advance(){
  if(songLive||!audio||!sound||document.hidden||screen!=='play'||!s||audio.state!=='running'){stop();return}
  if(ctx!==audio){stop();setup(audio)}
  const stage=['pulse','pull','cross'].includes(s.phase)?2:
   ['slap','down','fall'].includes(s.phase)?3:s.phase?1:0
  const t=audio.currentTime
  if(!active||session!==s){
   if(active)stop()
   if(session!==s){session=s;step=0}
   else if(step%2)step=(step+1)%128
   next=t+.04;active=true
   bus.gain.cancelScheduledValues(t)
   bus.gain.setValueAtTime(0,t);bus.gain.linearRampToValueAtTime(1.64,t+.09)
  }
  if(stage!==mode){
   mode=stage;step=0
   if(mode===3){
    const strike=t+.006
    brush(strike,.078,.18);brush(strike+.014,.092,.075);drum(strike,.076,false)
   }
  }
  if(next<t)next=t+.008
  while(next<t+.095){playStep(next);next+=15/bpm[mode]}
 }
})()
let songLive=false
function musicTick(){
 if(!audio)return
 const live=screen==='film'&&filmRoute!=='opening'
 songLive=!!window.RiftMusic?.tick(audio,sound&&!document.hidden&&(screen==='play'||live),s,level,queenTier(level),showcaseAsset)
 chaseTheme()
}
// Video and animated portraits are decoded on demand.
const showcaseURLs=new Map()
function showcaseAsset(file){
 if(showcaseURLs.has(file))return showcaseURLs.get(file)
 const base=window.RIFT_SHOWCASE?.[file]
 if(!base)return 'assets/'+file
 const raw=atob(base),bytes=new Uint8Array(raw.length)
 for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
 const url=URL.createObjectURL(new Blob([bytes],{type:file.endsWith('.mp3')?'audio/mpeg':file.endsWith('.mp4')?'video/mp4':'image/webp'}))
 showcaseURLs.set(file,url)
 return url
}
let filmRoute='opening',filmToken=0,entryRequested=false
function canFilm(){return typeof window.HTMLVideoElement==='function'&&!window.RIFT_REPLAY}
function beginFilm(route){
 if(screen==='film')return
 const token=++filmToken
 filmRoute=route
 roomWait=0;show('film')
 const el=$('queenFilm')
 const current=()=>screen==='film'&&token===filmToken&&el===$('queenFilm')
 const fail=()=>{if(current()&&!document.hidden)leaveFilm()}
 el.onended=()=>{if(current())leaveFilm()}
 el.onerror=fail
 el.muted=true;el.playsInline=true
 try{
  el.src=showcaseAsset(route+'.mp4')
  if(!document.hidden)el.play().catch(fail)
 }catch{fail()}
}
function stopFilm(){
 ++filmToken
 const el=$('queenFilm')
 el.onended=el.onerror=null;el.pause()
 el.removeAttribute?.('src');el.load?.()
}
function leaveFilm(enterNow=false){
 if(screen!=='film')return
 stopFilm()
 if(filmRoute==='opening'){if(enterNow)enterRoomNow();else show('splash');return}
 show('play');pulseSound();musicTick()
 if(document.hidden)show('pause')
}
const songSlots=[
 ['stage3a.mp3','第三關・前段','I6YUJ6KgjLje1psP'],
 ['stage3b.mp3','第三關・後段','V2uySb1uLJYFJTe6'],
 ['change.mp3','女王專屬樂段','QQkJ4jAJrgtKmy1U']
]
function showSongs(){
 ui.innerHTML='<div class="panel"><article class="songSheet"><h2>夢境配樂</h2><p>第三關跑到 55% 後換曲。女王出招時會播放她的專屬樂段。</p>'+
 songSlots.map(([file,title,key],i)=>'<div class="songLine"><div><strong>'+title+'</strong><small id="songName'+i+'"></small></div><a href="https://suno.com/s/'+key+'" target="_blank" rel="noopener noreferrer">Suno 原曲</a>'+b('pick'+i,'選音檔')+'</div>').join('')+
 '<p>自選音檔優先，支援 MP3、M4A 和 WAV。<br>線上音樂無法播放時，會切回遊戲配樂。</p><section>'+b('home','回房間','yellow')+b('songMode',window.RiftMusic?.online()?'線上音樂　開':'線上音樂　關')+'</section></article></div>'
 songSlots.forEach(([file],i)=>{const el=$('songName'+i);if(el)el.textContent=window.RiftMusic?.name(file)||'使用內建配樂'})
}
function songAction(k){
 if(k==='songMode'){window.RiftMusic?.setOnline(!window.RiftMusic?.online());showSongs();return}
 if(k==='home'){show('home');return}
 if(/^pick[012]$/.test(k))window.RiftMusic?.pick(songSlots[+k.slice(-1)][0],()=>{if(screen==='soundRoom')showSongs()})
}

function finishTitle(){
 const q=queenTier(level)
 return q?'擊退'+queenForms[q].name+'！':'成功抵達！'
}
function stageNext(){
 return b('next','下一關','yellow')
}
function show(m){
if(m==='pause'||m==='quakeDemo'||screen==='quakeDemo')stopEffects()
offsetHUD(null)
screen=m
if(m!=='quakeDemo')previewState=null
if(m==='quakeDemo'){
 ui.innerHTML='<div id="meter" class="demoMeter">震動試看 ・ '+['關','輕','強'][quakeMode()]+'</div><div id="prompt">黑洞來了！</div><nav>'+b('pause',icon('pause'),'','返回暫停')+'</nav>'
 return
}
if(m!=='play'||!sound)musicTick()
if(m==='splash'){titleTime=roomWait=0;ui.innerHTML=b('enter','','cover','拯救世界的按鈕？點一下，開始冒險');return}
let nav='<nav>'+b('audio',icon(sound?'sound':'mute'),'',sound?'關閉音樂與音效':'開啟音樂與音效')+(m==='play'?b('pause',icon('pause'),'','暫停'):b('help',icon('help'),'','遊戲說明'))+'</nav>'
let home=b('home','回房間'),retry=b('retry','再玩一次','yellow')
if(m==='soundRoom'){showSongs();return}
if(m==='film'){
 ui.innerHTML='<video playsinline muted id="queenFilm" aria-label="'+(filmRoute==='opening'?'冒險片頭':queenForms[queenTier(level)].name+'施法')+'"></video>'+b('leaveFilm','跳過動畫','skip')
 return
}
if(m==='home'){
 world=worldFor(hero)
 const lineup=people.map((k,i)=>'<button data-key="'+k+'" aria-pressed="'+(hero===k)+'" class="'+(hero===k?'chosen':'')+'"><img alt="" src="'+im[k].src+'">'+names[i]+'</button>').join('')
 const map='<div id="dest" class="'+(world?'sweets':'stars')+'" aria-live="polite"><img alt="" src="'+im[world?'cake':'space'].src+'"><strong>'+themes[world]+'</strong></div>'
 ui.innerHTML=nav+b('soundRoom','♫ 配樂','goMusic')+b('splash','片頭','backTitle')+(roomWait?b('hold',icon('pause')+' <span id="seconds">'+Math.ceil(roomWait)+'</span> 秒','hold','暫停倒數'):'')+
 '<div id="brand"><b>今晚的冒險</b><span>選擇你的角色</span></div><div class="bedpick">'+lineup+'</div>'+map+b('dream','上床睡覺 '+icon('play'),'dream yellow')+'<div id="high">★ 最高分 '+high+'</div>'
 return
}
if(m==='play'){ui.innerHTML=nav+'<div id="score"></div><div id="meter"><span id="distance"></span><div class="track"><progress id="road" aria-label="關卡進度" max="1"></progress><i id="event0"></i><i id="event1"></i></div></div><div id="prompt"></div>'+b('jump','<img alt="跳躍及掙脫" src="'+im[world?'pink':'blueKey'].src+'">','jump','跳躍及掙脫');hud();return}
let panel=''

if(m==='help')panel='<h2>怎麼玩？</h2><p>點畫面或按空白鍵跳，空中能再跳一次。<br>集滿 6 顆星，展翼加速衝刺 4.5 秒！<br>衝刺途中速度加倍，吃星星只加分。</p><p>火球落下就跳，蝙蝠彈到頭頂就別跳。<br>躲過兩次攻擊，遇到黑洞連點四下。<br>掉下去會飛回鐵軌，愛心用完會自動復活。<br>跑到終點加 1,000 分。按 Esc 回房間。</p>'+home
if(m==='pause')panel='<h2>暫停</h2>'+motionOptions()+'<section>'+b('play','繼續','yellow')+retry+home+'</section>'
if(m==='end')panel='<h2>'+finishTitle()+'</h2><p>第 '+level+' 關　'+themes[world]+'　★ '+s.score+' 分</p><p>穿越 '+s.cleared+' 個缺口　變身 '+s.transforms+' 次</p><section>'+stageNext()+home+'</section><p class="keyboardTip">空白鍵到下一關　·　Esc 回房間</p>'
ui.innerHTML='<div class="panel"><article>'+panel+(!storeOK?'<p>最高分只保留到本次遊戲結束</p>':'')+'</article></div>'
}
function wakeAudio(){
 try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume()}catch{}
}
function backToRoom(){
 if(screen==='film')stopFilm()
 if(s)best()
 stopEffects();roomWait=0;still=null;flash=0;fx=[]
 show('home');bedroomFrame(0)
}
function action(k){
if(!k)return
if(screen==='shrink')return
// A queued click may outlive the pause menu that created it.
if(k==='tryQuake'||/^quake[012]$/.test(k)){
 if(document.hidden||screen!=='pause')return
 if(k==='tryQuake')beginQuakeDemo()
 else selectQuakeMode(Number(k.slice(-1)))
 return
}
if(screen==='quakeDemo'&&k!=='pause'&&k!=='audio')return
if(screen==='film'){if(k==='leaveFilm')leaveFilm();return}
if(k==='leaveFilm')return
if(screen==='soundRoom'){songAction(k);return}
if(k==='songMode'||/^pick[012]$/.test(k))return
if(k==='soundRoom'){if(screen==='home'){roomWait=0;show('soundRoom')}return}
if(k==='splash'&&screen==='home'){beginFilm('opening');return}
if(k==='hold'){roomWait=0;show('home');return}
if(k==='help'||k==='home')roomWait=0
wakeAudio()
if(k==='enter'){openTitle();return}
if(k==='jump'){if(screen==='play')jump();return}
if(roomWait&&people.includes(k))roomWait=6
if(k==='audio'){
 sound=!sound
 if(!sound)stopEffects()
 if(screen!=='quakeDemo')show(screen)
 tone(510);return
}
tone(620)
if(people.includes(k)){if(screen==='home'){hero=k;world=worldFor(hero);level=1;gaitFrames.clear();show('home')}return}
if(k==='dream'){if(screen==='home')beginMovie();return}
if(k==='skip'){if(screen==='intro')finishMovie();return}
if(k==='retry'){if(screen==='pause')start();return}
if(k==='next'){if(screen==='end'){level++;start()}return}

if(k==='home'||k==='help'||k==='pause'||k==='play'&&screen==='pause')show(k)}
ui.onclick=e=>{let a=e.target.closest('button')?.dataset.key;if(a!=='jump'||!e.detail)action(a)}
ui.onpointerdown=e=>{if(e.target.closest('.jump')){e.preventDefault();action('jump')}}
canvas.onpointerdown=()=>{if(screen==='play')action('jump')}
window.onkeydown=e=>{
 const space=e.code==='Space'||e.key===' '
 const opening=screen==='film'&&filmRoute==='opening'
 if(space&&(opening||screen==='loading'||screen==='splash'||screen==='shrink')){
  e.preventDefault()
  if(e.repeat)return
  wakeAudio()
  if(screen==='loading')entryRequested=true
  else if(opening)leaveFilm(true)
  else enterRoomNow()
  return
 }
 if(e.repeat){if(space)e.preventDefault();return}
 if(e.code==='Escape'||e.key==='Escape'){
  e.preventDefault?.()
  if(screen==='quakeDemo')show('pause')
  else if(opening)leaveFilm()
  else if(['play','pause','intro','film','end'].includes(screen))backToRoom()
  else if(screen==='home')action('hold')
  else if(['help','soundRoom'].includes(screen))show('home')
  return
 }
 if(screen==='splash'&&e.code==='Enter'){e.preventDefault();action('enter');return}
 if(space&&screen==='end'&&!e.target?.closest?.('button')){e.preventDefault();action('next');return}
 if(space&&screen==='pause'&&!e.target?.closest?.('button')){e.preventDefault();action('play');return}
 if(space&&screen==='home'&&!e.target?.closest?.('button')){e.preventDefault();action('dream');return}
 if((space||e.code==='ArrowUp')&&screen==='play'){e.preventDefault();action('jump')}
}
document.onclick=e=>{if(screen==='splash'&&!e.target.closest('button'))action('enter')}
document.onvisibilitychange=()=>{
 if(screen==='film'){const v=$('queenFilm');if(document.hidden)v.pause();else v.play().catch(()=>{if(screen==='film'&&v===$('queenFilm'))leaveFilm()});musicTick();return}
 
 if(document.hidden){
  if(screen==='play'||screen==='quakeDemo')show('pause')
  else stopEffects()
 }
 musicTick()
}
const X=285
// Split the course into three stretches. Adjust only platform lengths, never jump widths.
// The two duels occupy flat land at 55% and 80% even when the course is randomized.
function planDuels(roads,stars){
 const target=roads.at(-1).end-235,spots=[.55,.8],events=[]
 const gaps=roads.slice(1).map((road,i)=>road.x-roads[i].end)
 const gates=spots.map(f=>{
  const aim=target*f-236
  let j=0
  for(let n=1;n<roads.length;n++)if(Math.abs(roads[n].x-aim)<Math.abs(roads[j].x-aim))j=n
  return {j,aim}
 })
 gates.push({j:roads.length,aim:target+235})
 let first=0,x=roads[0].x
 for(const {j,aim} of gates){
  const group=roads.slice(first,j)
  const usable=aim-x-gaps.slice(first,j).reduce((a,b)=>a+b,0)
  const minWidths=group.map((_,i)=>i===0&&first?592:490)
  const spare=usable-minWidths.reduce((a,b)=>a+b,0)
  const raw=group.reduce((v,r,i)=>v+r.w-minWidths[i],0)
  for(let i=first;i<j;i++){
   const road=roads[i],base=minWidths[i-first]
   road.w=base+(road.w-base)*spare/raw;road.x=x;road.end=x+road.w
   x=road.end+(gaps[i]||0)
  }
  if(j<roads.length)events.push({at:aim+236,index:j})
  first=j
 }
 for(let i=0;i<gaps.length;i++){
  const a=roads[i],b=roads[i+1]
  for(let j=1;j<=3;j++){
   const u=j/4
   stars.push({x:a.end-72+u*(gaps[i]+152),y:a.y+(b.y-a.y)*u-67-116*Math.sin(pi*u),got:false})
  }
 }
 return events
}
function beginDuel(e){
 s.duelSpot={at:e.at,index:e.index}
 s.d=e.at;s.floor=s.roads[e.index].y;s.last=e.index
 s.power=0;s.grace=s.vy=s.jumps=0;s.bx=962;s.bossX=962;s.throwStart=null;s.bolt=null;s.buffer=false
 s.on=s.y>=s.floor?e.index:-1;s.y=Math.min(s.y,s.floor)
 s.entryY=s.y;s.toast=0
 phase(s.dodges===2?'summon':s.seen?'ready':'debut')
 s.seen=true;tone(255,.3)
}
function resumeRoad(){
 phase('');s.stall=.3
 s.on=s.last;s.y=s.floor;s.jumps=s.vy=s.grace=0
 s.duelSpot=null
}
function start(){
world=worldFor(hero)
prepareAura(queenTier(level))
const round=Math.floor((level-1)/2),difficulty=round>1&&!queenTier(level)?Math.floor(Math.random()*3):-1
let speed=260*Math.min(1.55,1+.1*Math.ceil(round/2)+(difficulty===0?.05:0)),threat=Math.min(1.55,1+.12*Math.floor(round/2)+(difficulty===1?.08:0))
let roads=[],stars=[],x=-240,y=471
for(let i=0;i<18+Math.min(12,round*2);i++){
 let w=i===0?1110:Math.floor(625+Math.random()*260),gap=clamp(speed*(.51+.13*Math.random())+(difficulty===2?12:0),136,243)
 let ny=[465,409,464,434,492,451][(i+1)%6],end=x+w
 roads.push({x,y,end,w})
 x=end+gap;y=ny
}
const events=planDuels(roads,stars)
s={guard:0,revivals:0,bats:makeBats(roads,events,speed),seen:false,duelSpot:null,landing:null,starPops:[],arrived:0,evade:0,entryTime:0,phase:"",dodges:0,won:false,bx:962,timer:0,speed,threat,roads,stars,events,d:0,target:roads.at(-1).end-235,y:471,vy:0,on:0,last:0,jumps:0,hole:0,warning:0,escape:0,swallow:0,charge:0,power:0,transforms:0,score:0,lives:3,cleared:0,inv:0,stall:.5,toast:2.5,txt:'點一下，跳過斷掉的鐵軌！',death:0,grace:0,age:0}
fx=[];flash=0;show('play')}
function best(){high=Math.max(high,s.score);try{localStorage.riftBest=high}catch{storeOK=false}}
function burst(x,y,col,n=14){for(let i=0;i<n;i++){let a=TAU*i/n,v=50+Math.random()*220;fx.push({x,y,col,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.58})}}
function jump(){
if(s.arrived||s.power>0||s.landing)return
if(s.phase){battleTap();return}
s.stall=0
if(s.jumps>=2)return
s.vy=s.jumps?-580:-777;s.grace=0;s.on=-1;s.jumps++;tone(s.jumps===1?536:775);burst(X,s.y,'#fff6d6',8)}
const STARS_TO_DASH=6,DASH_SECONDS=4.5,DASH_SPEED=2,REVIVE_SECONDS=4.5
function makeBats(roads,events,speed){
 const list=[]
 // Leave a landing and a take-off zone on both sides of each roost.
 const margin=Math.max(229,speed*.82)
 for(let i=1;i<roads.length-1;i++){
  const r=roads[i]
  if(r.w<2*margin||events.some(e=>e.index===i))continue
  const x=r.x+margin+(.29+Math.random()*.42)*(r.w-margin*2)
  if(events.some(e=>Math.abs(x-e.at)<speed*2.25))continue
  if(list.length&&x-list.at(-1).x<Math.max(1150,3.55*speed))continue
  const hover=list.length===0?false:list.length===1?true:Math.random()<.56
  list.push({road:i,x,hover,rate:2.18+Math.random()*1.62,phase:Math.random()*TAU,amp:13+Math.random()*12,gone:false})
 }
 return list
}
function batHeight(a){
 const y=s.roads[a.road].y
 if(!a.hover)return y-36
 const t=s.age*a.rate+a.phase
 return y-78-Math.sin(t)*a.amp-6*Math.sin(.61*t+a.phase)
}
function nearBat(){
 return !s.guard&&s.on>=0&&s.bats?.some(a=>!a.gone&&a.road===s.on&&a.x-s.d>0&&a.x-s.d<s.speed*1.08)
}
function checkBats(){
 for(const a of s.bats||[]){
  if(a.gone)continue
  const dx=a.x-s.d
  if(dx< -49){a.gone=true;continue}
  if(dx>46)break
  const y=batHeight(a)
  const protectedRun=s.power>0||s.guard>0
  if(!protectedRun&&(s.y<y-23||s.y-138>y+24))continue
  a.gone=true
  if(protectedRun){
   burst(X+dx,y,'#ffe767',11);tone(984,.10)
  }else if(!s.landing)hurt('碰到小蝙蝠！')
 }
}
function drawBats(){
 for(const a of s.bats||[]){
  const x=X+a.x-s.d
  if(a.gone||x< -100||x>1310)continue
  const t=s.age*a.rate+a.phase, y=batHeight(a), floor=s.roads[a.road].y
  c.save()
  c.fillStyle='#24114454';c.beginPath();c.ellipse(x,floor-2,a.hover?28:33,a.hover?4:6,0,0,TAU);c.fill()
  if(a.hover){
   const h=69,w=h*1093/667
   c.translate(x,y);c.rotate(.063*Math.sin(t+.5))
   c.drawImage(im.sleepy,672,98,1093,667,-w/2,-h/2,w,h)
   c.lineWidth=2.7;c.strokeStyle='#fffcffda';c.lineCap='round'
   for(const side of [-1,1]){
    c.beginPath();c.moveTo(side*53,-2+3*Math.sin(t*3));c.quadraticCurveTo(side*69,5,side*59,17);c.stroke()
   }
  }else{
   const h=72+2.2*Math.sin(t),w=h*597/677
   c.drawImage(im.sleepy,58,132,597,677,x-w/2,floor-h,w,h)
   c.lineJoin='round';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#39165c';c.fillStyle='#fff7fc'
   for(let j=0;j<2;j++){
    const q=(s.age*.65+j*.5)%1
    c.globalAlpha=Math.min(1,Math.sin(q*pi)*1.8)
    c.font='900 '+(15+10*q)+'px sans-serif'
    const dx=x+22+q*19,dy=floor-64-q*35
    c.strokeText('z',dx,dy);c.fillText('z',dx,dy)
   }
  }
  c.restore()
 }
}
// Off-track rescue, a missed wave, and an empty heart meter stay inside the game loop.
function hurt(reason,fall=false){
 if(s.power>0||s.landing||s.arrived)return
 const protectedNow=s.inv>0||s.guard>0
 if(!protectedNow){
  s.reason=reason;s.lives--;s.inv=.84
  if(!s.lives){
   s.lives=3;s.guard=REVIVE_SECONDS;s.revivals++
   burst(X,Math.min(s.y-80,483),'#fff587',34)
   ;[440,659,880,1320].forEach((f,i)=>tone(f,.22,.072*i))
  }else{
   burst(X,Math.min(s.y-55,509),'#ff9da1',13);tone(198,.12)
   s.txt='再加油！';s.toast=.65
  }
  best()
 }
 if(fall){
  // Recover forward even if the previous hit was very recent. No checkpoint rollback.
  s.vy=s.grace=s.jumps=0;s.on=-1;s.y=Math.min(s.y,632)
  planLanding(true)
  return
 }
 if(!s.phase)return
 s.buffer=false
 const deflect=protectedNow||s.guard>0
 if(s.phase==='pull'){
  if(deflect){s.depart=Math.min(.85,s.swallow);s.escape=4;phase('cross')}
  else {s.swallow=.06;burst(X,s.floor-78,'#bdfaff',16)}
  return
 }
 if(s.phase==='rush'||s.phase==='throw'){
  s.bolt=s.throwStart=null;s.y=s.floor;s.on=s.last;s.vy=s.jumps=s.grace=0
  if(deflect){
   s.dodges++;s.score+=150;phase('stun');burst(X+46,s.floor-74,'#ffe05c',21)
  }else{
   s.bx=s.bossX=962;phase('ready')
  }
 }
}
function shield(x,y,h,front=false){
 if(!(s.guard>0||s.inv>0))return
 const t=s.age,strong=s.guard>0,fade=clamp(Math.max(s.guard,s.inv)*4)
 const r=h*.616,cy=y-h*.51
 c.save();c.translate(x,cy)
 if(!strong){
  if(!front)glow(0,0,r*1.21,'#a3ffff85')
  c.restore();return
 }
 c.globalAlpha=fade
 if(!front){
  const f=1+.038*Math.sin(8*t)
  glow(0,0,r*1.68,'#ffac12b3')
  glow(0,0,r*1.25,'#fffbd1')
  c.shadowColor='#ffd627';c.shadowBlur=17
  c.strokeStyle='#fff899';c.lineWidth=5;c.beginPath();c.arc(0,0,r*f,0,TAU);c.stroke()
  c.shadowBlur=0;c.strokeStyle='#fffefd';c.lineWidth=2;c.beginPath();c.arc(0,0,r*f-5,0,TAU);c.stroke()
 }else{
  c.lineCap='round';c.strokeStyle='#fffef7';c.lineWidth=3.6
  for(let j=0;j<3;j++){
   const a=2*t+j*TAU/3
   c.beginPath();c.arc(0,0,r*1.075,a,a+.83);c.stroke()
   spark(r*1.075*Math.cos(a),r*1.075*Math.sin(a),13,'#ffe23c')
   spark(r*1.075*Math.cos(a),r*1.075*Math.sin(a),8,'#ffffff')
  }
 }
 c.restore()
}

function startDash(){
 s.charge=0;s.power=DASH_SECONDS;s.transforms++
 // Fix the flight line instantly while the starburst hides the pose change.
 s.y=clamp(s.y,322,346);s.on=-1;s.vy=s.grace=s.jumps=0
 flash=.66;s.toast=0
 burst(X,s.y-70,'#9affff',32)
 ;[600,850,1190].forEach((f,i)=>tone(f,.28,.08*i))
}
function planLanding(rescue=false){
 // The dash is over. Coast at running speed to solid track with room to react.
 const dest=s.d+s.speed*.34,runway=Math.max(225,s.speed*.92)
 const last=s.roads.length-1
 for(let i=Math.max(0,s.last);i<=last;i++){
  const road=s.roads[i],x=Math.max(dest,road.x+60)
  if(i!==last&&x+runway>road.end)continue
  const end=Math.min(x,s.target)
  s.landing={rescue,index:i,from:s.y,to:road.y,start:s.d,end,drop:Math.min(s.speed*.46,end-s.d)}
  return
 }
}
function travelDash(dt){
 const elapsed=Math.min(s.power,dt)
 s.d+=s.speed*DASH_SPEED*elapsed
 s.power=Math.max(0,s.power-elapsed)
 if(s.power<1e-8){s.power=0;planLanding()}
}
function travelLanding(dt){
 const a=s.landing
 s.d=Math.min(a.end,s.d+s.speed*dt)
 const u=a.drop>0?1-(a.end-s.d)/a.drop:1
 if(a.rescue){
  const k=clamp((s.d-a.start)/Math.max(1,a.end-a.start))
  s.y=a.from+(a.to-a.from)*smooth(k)-114*Math.sin(pi*k)
 }else s.y=a.from+(a.to-a.from)*smooth(u)
 if(s.d<a.end)return
 s.y=a.to;s.on=s.last=a.index;s.landing=null;s.vy=s.grace=s.jumps=0
 s.toast=.65;s.txt='安全著陸！'
 s.inv=Math.max(s.inv,.75)
 burst(X,s.y-6,'#c4faff',9);tone(580,.12)
 if(!s.won&&s.d>=s.events[Math.min(s.dodges,1)].at)beginDuel({at:s.d,index:s.on})
}
function collectStar(a,protectedFlight){
 a.got=true;s.score+=25
 burst(X+a.x-s.d,a.y,'#ffec6f',7)
 tone(890+s.charge*122)
 if(protectedFlight){
  s.starPops.push({x:X+a.x-s.d,y:a.y,when:s.age})
 }else if(++s.charge>=STARS_TO_DASH)startDash()
}
function step(dt){
 s.age+=dt;flash=Math.max(0,flash-dt);s.toast-=dt;s.inv=Math.max(0,s.inv-dt);s.guard=Math.max(0,s.guard-dt)
 if(s.starPops.length)s.starPops=s.starPops.filter(p=>s.age-p.when<.58)
 for(let p of fx){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}fx=fx.filter(p=>p.life>0)
 if(s.arrived){celebrate(dt);return}
 s.evade=clamp(s.evade+(s.phase?dt*2.2:-dt*.98))

 if(s.stall>0){s.stall-=dt;return}
 if(s.phase){battle(dt);return}
 const protectedFlight=s.power>0||!!s.landing
 if(s.power>0)travelDash(dt)
 else if(s.landing)travelLanding(dt)
 else{
  if(!s.won){
   const next=s.events[Math.min(s.dodges,1)]
   if(s.duelSpot){beginDuel(s.duelSpot);return}
   if(s.d>next.at){if(s.on>=0){beginDuel({at:s.d,index:s.on});return}}
   else if(s.d+s.speed*dt>=next.at&&s.y<=s.roads[next.index].y+26){
    beginDuel(next);return
   }
  }
  s.d+=s.speed*dt
  const ground=s.roads.findIndex(a=>s.d>=a.x&&s.d<=a.end),before=s.y
  if(s.on>=0&&ground!==s.on){s.on=-1;s.grace=.16}
  if(s.on<0){
   s.grace-=dt;if(s.grace<=0&&!s.jumps)s.jumps=1
   s.vy+=1680*dt;s.y=Math.max(194,s.y+s.vy*dt)
   if(ground>=0&&s.vy>=0&&before<=s.roads[ground].y+26&&s.y>=s.roads[ground].y){s.on=ground;s.y=s.roads[ground].y;s.vy=s.jumps=0}
  }
 }
 if(s.on>=0)s.last=s.on
 for(let i=s.cleared+1;i<s.roads.length&&s.d>s.roads[i].x+20;i++){
  if(s.y>s.roads[i].y+26)break
  s.cleared=i;s.score+=50
 }
 for(const a of s.stars){
  const bonus=protectedFlight||s.power>0
  if(!a.got&&Math.hypot(a.x-s.d,a.y-s.y+70)<(bonus?157:75))collectStar(a,bonus)
 }
 if(!s.phase&&!s.arrived)checkBats()
 if(s.y>634&&!s.phase&&!s.landing){hurt('掉到斷軌下方了！',true);return}
 if(s.d>=s.target)crossLine()
}
function hud(){
const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v}
set('score','♥'.repeat(s.lives)+'♡'.repeat(3-s.lives)+'　'+s.score+' 分')
set('distance','第 '+level+' 關 · '+themes[world]+'　'+Math.floor(s.d/10)+' m')
$('road').value=s.d/s.target
for(let i=0;i<2;i++){
 const mark=$('event'+i)
 mark.className=s.dodges>i?'done':s.phase&&i===s.dodges?'active':''
}
$('meter').hidden=s.phase==='cross'
$('prompt').hidden=!!s.arrived||['cross','slap'].includes(s.phase)||(!s.phase&&s.target-s.d<670)
const jumpKey=document.querySelector('.jump')
jumpKey.hidden=!!s.arrived||s.power>0||!!s.landing||!!s.phase&&!['ready','rush','throw','pull'].includes(s.phase)
const stay=(s.phase==='ready'||s.phase==='throw')&&activeQueen()===4&&s.dodges===0
const buttonStyle=stay?'jump stay':'jump'
if(jumpKey.className!==buttonStyle){
 jumpKey.className=buttonStyle
 jumpKey.setAttribute?.('aria-label',stay?'蝙蝠飛高，這次別跳':'跳躍及掙脫')
}
set('prompt',s.phase?battleText():s.guard>3.55?'滿心復活！':s.power?'星核衝刺　'+(Math.ceil(s.power*10-1e-8)/10).toFixed(1)+' 秒':s.landing?(s.landing.rescue?'飛回鐵軌！':'準備降落！'):nearBat()?'跳過小蝙蝠！':s.toast>0?s.txt:s.on>=0&&s.roads[s.on].end-s.d<155?'跳！':'')}

function sprite(k,x,y,h,w=h*bounds[k].w/bounds[k].h){
 let a=bounds[k];c.drawImage(im[k],a.x,a.y,a.w,a.h,x-w/2,y-h,w,h)
}
function glow(x,y,r,color){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color[0]==='#'&&color.length>=7?color.slice(0,7)+'00':'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function spark(x,y,r,col){
 c.fillStyle=col;c.beginPath();c.moveTo(x,y-r)
 for(let i=0;i<4;i++){let a=i*pi/2;c.quadraticCurveTo(x,y,x+Math.cos(a)*r,y+Math.sin(a)*r)}c.fill()
}
function scene(i,d){
 c.drawImage(bgCache[i],-57-48*Math.sin(d/1280),-24,1314,739)
 c.save();c.globalAlpha=.27
 for(let j=0;j<6;j++){c.save();c.translate(1500-(j*479+d*.21+clock*12)%1800,340+105*Math.sin(j*5+clock*.3));c.scale(1,.33);glow(0,0,336,i?'#fff8ef':'#bbeaff');c.restore()}
 c.restore()
 for(let j=0;j<36;j++){let x=1240-(j*379+d*.48+clock*14)%1280,y=35+j*79%525+11*Math.sin(clock+j)
 if(i&&j%3===0){c.save();c.translate(x,y);c.rotate(clock+j);c.fillStyle='#ff93b89c';c.beginPath();c.ellipse(0,0,10,4,0,0,TAU);c.fill();c.restore()}
 else spark(x,y,6+4*Math.cos(clock*3+j),'#fffffff0')}
}
let movie=0,still,which=0
const smooth=u=>(u=clamp(u))*u*(3-2*u)
const bed={x:308,y:444,stand:696},dial={x:952,y:159}
const crops=[[269,6,229,477],[826,116,574,283],[267,522,240,489],[818,625,578,290]]
function kid(x,y,h,sleep=false){
 let [u,v,w,l]=crops[(people.indexOf(hero)>1?2:0)+Number(sleep)]
 c.drawImage(im.kids,u,v,w,l,x-w*h/l/2,y-h,h*w/l,h)
}
function circle(x,y,r,color){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()}
function watch(t){
 c.save();c.translate(dial.x,dial.y)
 const k=1+.18*smooth((t-1.8)/2.35);c.scale(k,k)
 glow(0,0,128,'#ffca73');circle(0,5,86,'#261436');circle(0,0,85,'#65304a');circle(0,0,80,'#ffc668');circle(0,0,73,'#ab6236');circle(0,0,70,'#fff2d1')
 c.textAlign='center';c.textBaseline='middle';c.font='900 18px system-ui';c.fillStyle='#472149'
 for(let j=1;j<=12;j++)c.fillText(j,55*Math.sin(j*pi/6),-55*Math.cos(j*pi/6))
 let progress=smooth((t-1.7)/2.7)
 for(let [a,l,w,col] of [[(progress-1)*pi/6,31,8,'#312749'],[(progress-1)*TAU,46,5,'#cc3a57']]){
 c.save();c.rotate(a);c.beginPath();c.moveTo(0,7);c.lineTo(0,-l);c.lineWidth=w;c.strokeStyle=col;c.lineCap='round';c.stroke();c.restore()}
 circle(0,0,6,'#ff942a');c.restore()
}
function room(t,child=true){
 c.drawImage(im.room,0,0,1200,675)
 c.fillStyle='rgba(15,6,51,'+(.22*smooth((t-1)/1.6))+')';c.fillRect(0,0,1200,675)
 watch(t)
 if(!child)return
 if(t<1.13){
 let u=smooth(t/1.16)
 kid(bed.stand+(bed.x+32-bed.stand)*u,bed.y+145*(1-u)-106*Math.sin(pi*u),183)
 }else{
 kid(bed.x,bed.y,116+Math.sin(t*3)*2,true)
 for(let j=0;j<3;j++){let v=(t*.58+j/3)%1;c.font='bold '+(16+v*20)+'px system-ui';c.fillStyle='rgba(255,244,183,'+(1-v)+')';c.fillText('z',bed.x-95+v*49,bed.y-112-v*99)}
 }
}
const shards=Array.from({length:17},(_,i)=>{
 let a=TAU*i/17+.08*Math.sin(i*73)
 return [0,98,215,358,535,1150].map((r,j)=>{let theta=a+.083*Math.sin(i*31+j*49),d=r*(1+.12*Math.sin(i*14+j*77));return [600+d*Math.cos(theta),319+d*Math.sin(theta)]})
})
// Every shared fracture uses one fixed, jagged edge so that both halves fit.
const roomFracture=(()=>{
 const rays=[],rings=[],splinters=[],edges=[],pieces=[]
 function fracture(a,b,seed,cross){
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
  const at=(v,n)=>[a[0]+v*dx-n*dy,a[1]+v*dy+n*dx]
  const n=(cross?.1:.061)*Math.cos(seed*2.04)
  const pts=[a,at(.34,n),at(.54,-.38*n),at(.77,.67*n),b]
  const d=Math.hypot(a[0]-600,a[1]-319)
  const delay=.048*(seed%4)
  const start=d/910+delay+(cross?.065:0)
  const span=length/(cross?1420:890)
  edges.push({pts,start,span,cross})
  return pts
 }
 for(let i=0;i<shards.length;i++){
  let a=shards[i],b=shards[(i+1)%shards.length]
  rays[i]=[];rings[i]=[[a[0]]]
  for(let j=1;j<a.length;j++){
   const seed=i*5+j
   const ray=fracture(a[j-1],a[j],seed,false)
   rays[i][j]=ray
   if(seed%3!==1&&j<5){
    const {start,span}=edges[edges.length-1],base=ray[2]
    const len=Math.min(56,Math.hypot(base[0]-600,base[1]-319)*.18)
    const angle=Math.atan2(base[1]-319,base[0]-600)+(seed%2?1:-1)*.87
    const tip=(l,r)=>[base[0]+l*len*Math.cos(angle+r),base[1]+l*len*Math.sin(angle+r)]
    splinters.push({pts:[base,tip(.41,.18),tip(.68,-.03),tip(1,.15)],start:start+span*.54,span:.068})
   }
   rings[i][j]=fracture(a[j],b[j],seed+1,true)
  }
 }
 for(let i=0;i<shards.length;i++)for(let j=1;j<shards[i].length;j++){
  const next=(i+1)%shards.length
  const pts=[...rays[i][j],...rings[i][j].slice(1),...rays[next][j].slice(0,-1).reverse(),...rings[i][j-1].slice(0,-1).reverse()]
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
  const left=Math.max(0,Math.floor(Math.min(...xs))-2),top=Math.max(0,Math.floor(Math.min(...ys))-2)
  const w=Math.min(1200,Math.ceil(Math.max(...xs))+2)-left,h=Math.min(675,Math.ceil(Math.max(...ys))+2)-top
  if(w>0&&h>0)pieces.push({pts,left,top,w,h,x:left+w*.5,y:top+h*.5,velocity:1.15+.36*Math.sin(i*28+j),spin:Math.cos(i*17+j)*1.92})
 }
 return {edges,pieces,splinters}
})()
function iceStroke(strength,thickness){
 c.lineJoin=c.lineCap='round'
 for(const [w,hue,intensity] of [[22,'#914bff',.16],[11,'#7861ff',.33],[5.6,'#68caff',.78],[2.9,'#84faff',.97],[1.34,'#ffffff',1]]){
  c.globalAlpha=strength*intensity;c.lineWidth=w*thickness;c.strokeStyle=hue;c.stroke()
 }
 c.globalAlpha=1
}
function crack(t){
 const f=clamp((t-4.5)/.78),u=clamp((t-5.28)/1.18)
 if(!still){
  c.save();room(4.5,false)
  still=document.createElement('canvas');still.width=1440;still.height=810
  still.getContext('2d').drawImage(canvas,0,0,1440,810);c.restore()
  if(u){c.fillStyle='#020113';c.fillRect(0,0,1200,675)}
 }
 c.save()
 if(!u){
  c.drawImage(still,0,0,1200,675)
  c.fillStyle='rgba(12,7,54,'+(.22*f)+')';c.fillRect(0,0,1200,675)
  const gleams=[]
  for(const list of [roomFracture.edges,roomFracture.splinters]){
   c.beginPath()
   for(const {pts,start,span,cross} of list){
    const v=clamp((f-start)/span)
    if(!v)continue
    c.moveTo(...pts[0])
    for(let k=1;k<pts.length;k++){
     const q=clamp(v*(pts.length-1)-k+1),[x,y]=pts[k-1],[xx,yy]=pts[k]
     const a=x+(xx-x)*q,b=y+(yy-y)*q
     c.lineTo(a,b)
     if(q<1){
      if(!cross&&list===roomFracture.edges&&a>0&&a<1200&&b>0&&b<675)gleams.push([a,b])
      break
     }
    }
   }
   const main=list===roomFracture.edges
   iceStroke(main?.95:.72,main?1:.49)
  }
  for(let [x,y] of gleams){glow(x,y,18,'#94faff');spark(x,y,7,'#fff')}
 }else{
  const rims=[],fade=1-smooth((u-.34)/.66)
  for(const p of roomFracture.pieces){
   const q=u*u*p.velocity,angle=p.spin*q,k=1-.72*u
   const x=p.x+(p.x-600)*q*1.6,y=p.y+(p.y-319)*q*1.6+420*q
   const radius=Math.hypot(p.w,p.h)*k*.5+14
   if(x+radius<0||x-radius>1200||y+radius<0||y-radius>675)continue
   const a=Math.cos(angle)*k,b=Math.sin(angle)*k
   const dx=x-a*p.x+b*p.y,dy=y-b*p.x-a*p.y
   c.save();c.transform(a,b,-b,a,dx,dy);c.beginPath()
   for(const [ix,iy] of p.pts)c.lineTo(ix,iy)
   c.closePath();c.clip();c.globalAlpha=fade
   c.drawImage(still,p.left*1.2,p.top*1.2,p.w*1.2,p.h*1.2,p.left,p.top,p.w,p.h)
   c.fillStyle='rgba(12,7,54,.22)';c.fillRect(p.left,p.top,p.w,p.h);c.restore()
   rims.push([p.pts,a,b,dx,dy])
  }
  // One pass per glow width for all visible edges, with no per-piece blur filters.
  c.beginPath()
  for(const [pts,a,b,dx,dy] of rims){
   c.moveTo(a*pts[0][0]-b*pts[0][1]+dx,b*pts[0][0]+a*pts[0][1]+dy)
   for(const [x,y] of pts)c.lineTo(a*x-b*y+dx,b*x+a*y+dy)
   c.closePath()
  }
  iceStroke(.93*fade,1-.65*u)
 }
 c.globalAlpha=(.62+.38*f)*(1-smooth(u/.47))
 glow(600,319,83+61*f,'#996bff');glow(600,319,46+37*f,'#93f7ff')
 spark(600,319,25+31*f,'#fff')
 c.globalAlpha=1-smooth(u/.72)
 for(let k=0;k<23;k++){
  const a=TAU*k/23+.04*Math.sin(3*k),r=27+f*(52+157*(.5+.5*Math.sin(31*k)))+180*u
  spark(600+Math.cos(a)*r,319+Math.sin(a)*r,(2+5*f)*(.7+.3*Math.sin(k*2.43+t*8)),'#e4ffff')
 }
 c.restore()
}
// Opening scene. The sleeping room and its controls stay inert during the zoom.
let titleTime=0,roomWait=0
function enterRoomNow(){
 entryRequested=false;titleTime=0;roomWait=6
 show('home');bedroomFrame(0)
 tone(784,.14);tone(1046.5,.22,.065)
}
function openTitle(){
 if(screen!=='splash')return
 titleTime=0;screen='shrink'
 tone(784,.25,.07);tone(1046.5,.4,.17);tone(1568,.4,.33)
}
function doorFrame(dt){
 if(screen==='shrink'&&!document.hidden)titleTime=Math.min(.82,titleTime+dt)
 const t=clock,p=titleTime/.82,q=smooth((p-.38)/.62)
 if(q>0)room(0)
 c.save()
 c.globalAlpha=1-q
 const dx=16*Math.sin(t*.19),dy=9*Math.sin(.33*t)
 c.drawImage(im.space,-24+dx,-15+dy,1248,702)
 const dark=c.createRadialGradient(600,288,88,600,288,747)
 dark.addColorStop(0,'#abf8ff2f');dark.addColorStop(.65,'#381a982e');dark.addColorStop(1,'#0a093aaf')
 c.fillStyle=dark;c.fillRect(0,0,1200,675)
 c.save()
 c.translate(600,298);c.rotate(.045*t)
 const ray=c.createRadialGradient(0,0,90,0,0,564)
 ray.addColorStop(0,'#fff8dbaa');ray.addColorStop(1,'rgba(180,238,255,0)')
 c.fillStyle=ray
 for(let j=0;j<22;j++){
  c.rotate(TAU/22);c.beginPath();c.moveTo(0,0);c.lineTo(565,-29);c.lineTo(565,j%3===0?67:12);c.closePath();c.fill()
 }
 c.restore()
 for(let j=0;j<57;j++){
  const x=(j*317+45+10*Math.cos(t+j))%1210,y=690-(t*(9+j%5*3)+j*137)%718
  const u=(.5+.5*Math.cos(3*t+j*44))
  if(j%3===0){glow(x,y,6+22*u,'#97ecff8a');spark(x,y,4+11*u,'#ffffea')}
  else circle(x,y,1+2*u,'#ffffffc0')
 }
 for(let i=0;i<2;i++){
  c.save();c.translate(600,290);c.rotate(i?.27:-.27)
  const a=t*.48+i*pi
  c.beginPath();c.ellipse(0,0,475,150,0,0,TAU);c.strokeStyle='#f4fcff4a';c.lineWidth=1.5;c.stroke()
  for(let j=24;j>=0;j--){
   const v=a-j*.025,x=Math.cos(v)*475,y=Math.sin(v)*150
   if(!j){glow(x,y,32,'#ffda5e');spark(x,y,20,'#fffce2')}
   else circle(x,y,3*(1-j/25),'#fffbd7')
  }
  c.restore()
 }
 c.restore()
 const z=1+.048*smooth(p/.17)-1.048*smooth((p-.17)/.65)
 if(z>.002){
  c.save();c.translate(600,289+8*Math.sin(1.9*t)+38*smooth(p))
  c.scale(z,z);glow(0,0,409,'#ffe8a9')
  c.save();c.shadowColor='#1809439a';c.shadowBlur=28;c.shadowOffsetY=13
  sprite('logo',0,220,440);c.restore()
  for(const [i,x,y] of [[0,0,-155],[1,218,-95],[2,-210,140],[3,110,136],[4,-315,-71],[5,302,28]]){
   const u=Math.pow(.5+.5*Math.cos(3*t-1.61*i),8)
   glow(x,y,29*u+.01,'#fff9c8');spark(x,y,21*u,'white')
  }
  c.restore()
 }
 if(p>0){
  c.save();c.globalAlpha=Math.sin(pi*p)
  const r=285*(1-smooth((p-.05)/.7))
  for(let j=0;j<23;j++){let a=j*TAU/23+p*.56;spark(600+1.4*r*Math.cos(a),323+r*Math.sin(a),5+7*(j%3===0),'#fffaaf')}
  glow(600,323,120,'#fffbd2');c.restore()
 }else{
  c.save();c.translate(600,583+3*Math.sin(t*3))
  let g=c.createLinearGradient(0,-31,0,31)
  g.addColorStop(0,'#5532a6');g.addColorStop(1,'#1c1465')
  c.beginPath();c.roundRect(-184,-32,368,64,32);c.lineWidth=4;c.strokeStyle='#fff'
  c.fillStyle=g;c.shadowColor='#230c67aa';c.shadowOffsetY=6;c.shadowBlur=6;c.fill();c.shadowColor='transparent';c.stroke()
  c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 29px "Microsoft JhengHei",system-ui,sans-serif'
  c.fillText('點一下，開始冒險',20,-1)
  const pulse=(t*1.25)%1
  c.save();c.translate(-126,0);c.lineWidth=2.5;c.strokeStyle='#ffe366'
  c.globalAlpha=1-pulse;c.beginPath();c.arc(-4,-4,7+13*pulse,0,TAU);c.stroke();c.restore()
  c.fillStyle='#ffe672';c.strokeStyle='#392476';c.lineWidth=1.6
  const hand=new Path2D('M-136 4L-136 -11Q-132 -18 -128 -11L-128 -4Q-122 -7 -120 -3Q-114 -5 -113 0Q-106 -1 -107 6L-109 13Q-110 18 -116 18L-127 18Q-131 18 -135 13L-142 4Q-143 -3 -137 1Z')
  c.fill(hand);c.stroke(hand)
  c.restore()
 }
 if(p>=1){roomWait=6;show('home')}
}
function bedroomFrame(dt){
 room(0,false)
 // The room starts moving immediately, while the child can still choose a costume.
 kid(bed.stand,bed.y+145-2.5*(1-Math.cos(clock*2.3)),183)
 if(screen!=='home'||!roomWait||document.hidden)return
 roomWait=Math.max(0,roomWait-dt)
 if(!roomWait){beginMovie();return}
 const v=String(Math.ceil(roomWait))
 if($('seconds')&&$('seconds').textContent!==v)$('seconds').textContent=v
}
function beginMovie(){
 roomWait=0
 level=1;start();movie=0;still=null;which=0;screen='intro'
 ui.innerHTML='<div class="skip">'+b('skip','跳過動畫  ›')+'</div>'
}
function finishMovie(){s.entryTime=clamp(movie-9.98,0,2.12);still=null;s.y=471;s.on=0;screen='play';s.stall=.23;show('play')}
function movieFrame(dt){
 if(!document.hidden)movie+=dt
 let t=movie
 const cues=[[1.1,350],[2,570],[2.55,570],[3.1,570],[3.65,570],[4.4,800],[4.53,600],[5.28,122],[6.5,91],[8.55,430],[8.72,690],[8.89,880],[9.1,1160],[11.36,180],[11.56,660]]
 while(which<cues.length&&t>=cues[which][0]){let [at,hz]=cues[which++];tone(hz,at>=4?.54:.12)}
 if(t<4.5){room(t);return}
 c.fillStyle='#020113';c.fillRect(0,0,1200,675)
 if(t<8.86){
 let u=smooth((t-5.32)/3.3),r=265*smooth((t-5.18)/1.3)*(1-smooth((t-8.08)/.78))
 if(r>3)drawVortex(c,600,318,r,t,1)
 if(t<6.46)crack(t)
 if(t<8.5){
 let a=pi-.42+u*TAU*1.45,R=278*(1-u)
 let x=bed.x+(600+Math.cos(a)*R-bed.x)*smooth((t-5.3)/.4),y=bed.y-58+(318+Math.sin(a)*R-bed.y+58)*smooth((t-5.3)/.4)
 c.save();c.translate(x,y);c.rotate(u*TAU*2);c.scale(1-u*.95,1-u*.95)
 if(t<5.65)kid(0,58,116,true);else kid(0,97,194)
 c.restore()}
 }
 if(t>8.45&&t<9.98){
 let u=smooth((t-8.45)/.75),k=1-smooth((t-9.36)/.62)
 glow(600,319,305*u+1,'#68d6ff')
 for(let j=0;j<25;j++){let a=TAU*j/25+t*.6;spark(600+309*u*Math.cos(a),319+263*u*Math.sin(a),13,'#ffe96d')}
 c.save();c.translate(600,319-505*(1-k));c.shadowColor='#fffbb2';c.shadowBlur=40;sprite(hero,0,148*u,296*u);c.restore()
 }
 if(t>=9.98){
 let u=clamp((t-10)/1.36)
 s.y=-40+511*u*u;s.on=u===1?0:-1
 game(true)
 c.fillStyle='rgba(2,1,19,'+(1-smooth((t-9.98)/.43))+')';c.fillRect(0,0,1200,675)
 if(u===1){let p=clamp((t-11.36)/.74);c.save();c.globalAlpha=1-p;glow(X,420,210,'#fffec7');for(let j=0;j<20;j++)spark(X+198*p*Math.cos(j*2.4),467-130*p*Math.abs(Math.sin(j*2.4)),14,'#ffffb5');c.restore()}
 }
 if(t>12.1)finishMovie()
}
const poses={
blueRun:[[75,37,368,400],[586,37,320,406],[1090,37,374,404],[86,505,326,450],[589,536,312,414],[1048,548,451,398]],
catRun:[[68,16,383,408],[567,15,337,435],[1076,16,380,413],[73,467,313,430],[551,508,350,439],[1055,525,430,425]],
foxRun:[[45,13,424,435],[579,16,349,444],[1081,16,410,429],[84,481,340,413],[572,521,354,438],[1060,522,445,416]],
redRun:[[90,17,350,415],[630,16,259,417],[1092,16,350,400],[138,475,282,450],[578,523,330,409],[1039,544,458,393]],
}
function drawQueenSigil(c,x,y,r,t,tier,power=0){
 if(!(r>0)||tier<1)return
 const tau=2*Math.PI,p=Math.max(0,Math.min(1,power)),hot=tier===3,ice=tier===2
 const rim=hot?'#ff2344':ice?'#228bff':'#bc60ff'
 const bright=hot?'#ffbf40':ice?'#66eeff':'#ff8ddf'
 const pearl=hot?'#fff3b7':ice?'#efffff':'#fff1ff'
 const opacity=c.globalAlpha*(.77+.23*p)
 function stroke(color,width,a=1){
  c.globalAlpha=opacity*a;c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 function fill(color,a=1){
  c.globalAlpha=opacity*a;c.fillStyle=color;c.fill()
 }
 function ring(radius){
  c.moveTo(radius,0);c.arc(0,0,radius,0,tau)
 }
 function flare(a,b,h){
  const w=.68*h
  c.moveTo(a,b-h)
  c.quadraticCurveTo(a,b,a+w,b);c.quadraticCurveTo(a,b,a,b+h)
  c.quadraticCurveTo(a,b,a-w,b);c.quadraticCurveTo(a,b,a,b-h)
  c.closePath()
 }
 c.save();c.translate(x,y);c.scale(r/100,r/100)
 c.lineJoin='round';c.lineCap='round'
 // One soft halo for the whole design, with a translucent centre under the rings.
 const halo=c.createRadialGradient(0,0,0,0,0,116)
 if(ice||hot){
  halo.addColorStop(0,hot?'#320a26a8':'#0b1e54a8')
  halo.addColorStop(.67,hot?'#4d081f99':'#06265f99')
  halo.addColorStop(.81,hot?'#950f3199':'#11459799')
  halo.addColorStop(.85,rim+'88')
 }else{
  halo.addColorStop(0,'#aa40fe88');halo.addColorStop(.57,'#fd6dda40')
 }
 halo.addColorStop(1,rim+'00')
 c.globalAlpha=opacity;c.fillStyle=halo;c.fillRect(-116,-116,232,232)
 if(ice||hot){
  const points=hot?6:8,step=tau/points,outer=.24*t+.16*p,inner=-.39*t-.21*p
  const radius=hot?78:82
  c.save();c.rotate(outer)
  c.beginPath();ring(98)
  stroke(rim,9+3*p,.23);stroke(rim,4.4);stroke(hot?'#ff8466':'#b6f9ff',1.4)
  // The arcs travel with the outer rim. Leave space between them for the jewels.
  c.beginPath()
  for(let i=0;i<points;i++){
   const a=i*step+.11
   c.moveTo(93*Math.cos(a),93*Math.sin(a));c.arc(0,0,93,a,(i+1)*step-.11)
  }
  stroke(hot?'#ff4150':bright,1.3,.94)
  if(hot){
   c.beginPath()
   for(let i=0;i<60;i++)if(i%10){
    const a=i*tau/60,u=Math.cos(a),v=Math.sin(a),d=i%5?87:83
    c.moveTo(90*u,90*v);c.lineTo(d*u,d*v)
   }
   stroke(bright,1.1,.93)
   c.beginPath()
   for(let i=0;i<6;i++){
    c.moveTo(79,0);c.lineTo(89,-5);c.lineTo(101,0);c.lineTo(89,5);c.closePath()
    c.rotate(step)
   }
   fill('#e51239');stroke(bright,1.55)
   c.beginPath()
   for(let i=0;i<6;i++){flare(89,0,4);c.rotate(step)}
   fill(pearl)
  }
  c.restore()
  // Counter-rotating triangles form the fire star, squares form the ice star.
  c.save();c.rotate(inner)
  c.beginPath();ring(radius)
  stroke(bright,6+2*p,.22);stroke(bright,2.45);stroke(pearl,.85)
  c.beginPath()
  for(let j=0;j<2;j++){
   for(let i=j;i<points;i+=2){
    const a=i*step,u=radius*Math.cos(a),v=radius*Math.sin(a)
    if(i===j)c.moveTo(u,v);else c.lineTo(u,v)
   }
   c.closePath()
  }
  stroke(rim,4.6,.51);stroke(bright,1.7);stroke(pearl,.66,.9)
  c.beginPath()
  for(let i=0;i<points;i++){flare(radius,0,ice?6:4);c.rotate(step)}
  stroke(bright,2.2);fill(pearl)
  c.restore()
 }
 // Fixed orbits and smooth size changes keep particles continuous at any frame rate.
 const loose=tier===1,count=loose?11:7
 c.beginPath()
 for(let i=0;i<24;i++){
  const a=i*2.4+t*(i%2?.31:-.23),d=(loose?85:101)+9*Math.sin(i*17+1.3*t)
  const u=d*Math.cos(a),v=d*Math.sin(a),h=1.1+.55*Math.sin(i*7+2*t)+.32*p
  c.moveTo(u+h,v);c.arc(u,v,h,0,tau)
 }
 fill(bright,.88)
 c.beginPath()
 for(let i=0;i<count;i++){
  const a=i*tau/count+.19*Math.sin(i*9)+t*(loose?.32:-.16)
  const d=(loose?84:99)+(loose?14:5)*Math.cos(7*i+1.5*t)
  const u=d*Math.cos(a),v=d*Math.sin(a)
  const h=(i%3?5.5:9.5)*(1+.26*Math.sin(2.7*t+5*i)+.22*p)
  if(loose&&i%3===0){
   for(let j=0;j<10;j++){
    const b=j*tau/10+.51*t+i,s=j%2?h*.49:h
    if(j)c.lineTo(u+s*Math.cos(b),v+s*Math.sin(b));else c.moveTo(u+s*Math.cos(b),v+s*Math.sin(b))
   }
   c.closePath()
  }else flare(u,v,h)
 }
 stroke(rim,5+1.5*p,.33);stroke(bright,2.2);fill(pearl)
 c.restore()
}
// One opponent per ordinary stage. Each queen keeps her own casting art and music.
function queenTier(n){
 if(n<=1)return 0
 if(n===2)return 1
 return 2+(n-3)%3
}
function activeQueen(){return s?.phase?queenTier(level):0}
function readyElapsed(){
 return s.timer-(s.phase==='ready'&&s.dodges===1&&activeQueen()>=2 ? .75 : 0)
}
let aura=null
function prepareAura(tier){
 if(aura?.tier===tier)return
 if(aura){aura.decoder?.close?.();aura.frame?.close?.();aura=null}
 if(tier<2||typeof Image==='undefined'||!canFilm())return
 const img=new Image(),a=aura={tier,img,frame:null,decoder:null,pending:false,index:-1}
 img.src=showcaseAsset(queenForms[tier].key+'Aura.webp')
 // Some browsers freeze animated images in drawImage. Decode one frame at a time.
 if(!window.ImageDecoder||pulseReducedMotion?.matches)return
 fetch(img.src).then(r=>r.arrayBuffer()).then(async data=>{
  if(a!==aura)return
  a.decoder=new window.ImageDecoder({type:'image/webp',data})
  await a.decoder.tracks.ready
  if(a!==aura)return
  a.count=a.decoder.tracks.selectedTrack.frameCount
  getAura(tier,0)
 }).catch(()=>{a.count=0})
}
function getAura(tier,t){
 const a=aura
 if(!a||tier!==a.tier)return null
 if(a.count>1&&!a.pending){
  const i=Math.floor(t/(a.delay||.05))%a.count
  if(i!==a.index){
   a.pending=true
   a.decoder.decode({frameIndex:i}).then(({image})=>{
    if(a!==aura){image.close();return}
    if(image.duration)a.delay=clamp(image.duration/1e6,.02,.2)
    a.frame?.close();a.index=i;a.frame=image
   }).catch(()=>{a.count=0}).finally(()=>{a.pending=false})
  }
 }
 return a.frame||(a.img.complete&&a.img.naturalWidth?a.img:null)
}
const shotNames=['','','冰晶','火球','蝙蝠']
// The same joint transform drives the throwing hand and the launch point.
function castPose(tier,wind,swing,age,entry=0){
 const a=queenForms[tier],h=205*1.115,g=s.floor
 const x=s.bossX+wind*11-swing*18+entry*380
 const y=g-wind*8+swing*2-entry*49
 const angle=.095*wind-.131*swing,co=Math.cos(angle),si=Math.sin(angle)
 const [ox,oy]=window.RiftArm?.offset?.(wind,swing)||[-.014*wind+.112*swing,-.092*wind+.112*swing]
 const dx=(a.fire[0]-ox)*h,dy=(a.fire[1]+oy)*h
 return {x,y,angle,wind,swing,ox,oy,px:x+dx*co-dy*si,py:y-h/2-4*Math.sin(age*3.1)-4+dx*si+dy*co}
}
function launch(tier){
 const p=castPose(tier,0,1,s.age)
 s.throwStart={x:p.px,y:p.py}
 s.bx=p.px;s.bolt={tier,x:p.px,y:p.py,progress:0}
 phase('throw')
 burst(p.px,p.py,queenForms[tier].glow,8)
 tone([0,0,870,245,416][tier],.14);tone([0,0,1290,118,278][tier],.16,.07)
}
// A single path drives the warning, the sprite and the hitbox. u=1 is the hero's lane.
function castPath(tier,from,g,u,high){
 const dx=X-from.x,x=from.x+dx*u
 if(tier===3){
  const drop=g-49-from.y,gravity=488
  return {x,y:from.y+drop*u-gravity*u*(1-u),angle:Math.atan((drop+gravity*(2*u-1))/dx)}
 }
 if(tier===4){
  // Reflect a constant velocity at the rail and the top of the batting lane.
  const bottom=g-38,top=g-258,span=bottom-top
  const first=high?bottom:top,sign=high?1:-1
  const lead=Math.abs(first-from.y),travel=lead+span
  const off=travel*u-lead,period=span*2
  const v=((off%period)+period)%period
  const y=first-sign*(span-Math.abs(v-span))
  const turn=Math.floor(off/span)
  return {x,y,angle:Math.atan((v<span?-sign:sign)*travel/dx),turn,first:lead/travel,span:span/travel}
 }
 return {x,y:from.y+(g-49-from.y)*smooth(clamp(u/.88)),angle:0}
}
function moveShot(t){
 const a=s.bolt,from=s.throwStart,g=s.floor,high=a.tier===4&&s.dodges===0
 const u=t*s.threat/(a.tier===2?.56:.58)
 const pos=castPath(a.tier,from,g,u,high)
 if(a.tier===4&&pos.turn>(a.turn??-1)){
  const hit=castPath(4,from,g,pos.first+pos.span*pos.turn,high)
  burst(hit.x,hit.y,'#f5bcff',10);tone(hit.y<g-150?864:464,.095)
 }
 Object.assign(a,pos);s.bx=pos.x;a.progress=u
 const near=Math.abs(a.x-X)<(a.tier===2?48:38)
 const overlap=s.y>a.y-(a.tier===2?35:22)&&s.y-137<a.y+23
 if(near&&overlap){
  hurt(high?'蝙蝠飛高，別跳！':'跳過'+shotNames[a.tier]+'！');return
 }
 if(a.x<-54||(a.tier===3&&u>=1.05)){
  if(a.tier===3){burst(X,g-9,'#ff7824',11);burst(X,g-18,'#ffde74',8);tone(156,.11)}
  s.dodges++;s.score+=150;phase('stun')
  burst(s.bossX-58,g-158,queenForms[a.tier].hot);tone(540)
  s.bolt=null;s.throwStart=null
 }
}
function pathWarning(tier,from,g,progress,alpha){
 if(!from||alpha<=0||progress>=1.07)return
 const bat=tier===4,high=bat&&s.dodges===0
 const at=u=>castPath(tier,from,g,u,high)
 const edge=bat?'#8527df':'#e24a19',ink=bat?'#f7deff':'#ffec75'
 c.save();c.globalAlpha*=alpha;c.lineCap='round';c.lineJoin='round'
 c.shadowBlur=6;c.shadowColor=edge
 const phase=(s.age*3.6)%1
 for(let j=1;j<=22;j++){
  const u=(j+phase)/23
  if(u<progress+.035)continue
  const p=at(u),r=j%4===0?5:3.5
  c.beginPath();c.arc(p.x,p.y,r,0,TAU);c.lineWidth=3;c.strokeStyle=edge;c.stroke();c.fillStyle=ink;c.fill()
 }
 if(bat){
  const turn=at(0).first
  if(progress<turn){
   const p=at(turn)
   c.beginPath();c.arc(p.x,p.y,10+2*Math.sin(s.age*11),0,TAU)
   c.lineWidth=6;c.strokeStyle=edge;c.stroke();c.lineWidth=3;c.strokeStyle='#fff';c.stroke()
  }
 }
 // Mark the actual danger point. The green line is the safe standing lane.
 const y=high?g-258:g-6
 c.beginPath();c.ellipse(X,y,54+6*Math.sin(s.age*12),high?12:8,0,0,TAU)
 c.strokeStyle=edge;c.lineWidth=8;c.stroke();c.lineWidth=3;c.strokeStyle=ink;c.stroke()
 if(high){
  c.shadowColor='#15fbc5';c.beginPath();c.moveTo(X-67,g-3);c.lineTo(X+67,g-3)
  c.strokeStyle='#066e7c';c.lineWidth=10;c.stroke();c.strokeStyle='#70ffe4';c.lineWidth=5;c.stroke()
 }
 c.restore()
}
function castFrame(tier,z,t,g){
 const a=queenForms[tier],hold=z==='ready',u=hold?clamp(readyElapsed()*s.threat/.95):1
 const wind=hold?smooth(u/.65)*(1-smooth((u-.65)/.29)):0
 const swing=hold?smooth((u-.72)/.28):1-smooth((t-.034)/.36)
 const entry=hold?1-smooth((readyElapsed()+.75)/.64):0
 const p=castPose(tier,wind,swing,s.age,entry)
 const alpha=hold?smooth((readyElapsed()+.17)/.32):1-smooth(t/.32)
 if(tier===3||tier===4){
  const pivot=hold?castPose(tier,0,1,s.age+Math.max(0,.95/s.threat-readyElapsed())):null
  pathWarning(tier,hold?{x:pivot.px,y:pivot.py}:s.throwStart,g,hold?0:s.bolt?.progress??1.1,hold?alpha:1)
 }else if(alpha>0){
  c.save();c.globalAlpha*=alpha
  const grad=c.createLinearGradient(0,g-77,0,g-21)
  grad.addColorStop(0,a.glow+'00');grad.addColorStop(.5,a.glow+'92');grad.addColorStop(1,a.glow+'00')
  c.fillStyle=grad;c.fillRect(0,g-77,855,56)
  c.strokeStyle=a.hot;c.shadowColor=a.glow;c.shadowBlur=6
  c.lineWidth=6;c.lineCap='round';c.lineJoin='round'
  for(let x=830-(s.age*140)%92;x>0;x-=92){
   c.beginPath();c.moveTo(x,g-61);c.lineTo(x-15,g-49);c.lineTo(x,g-37);c.stroke()
  }
  c.restore()
 }
 drawQueen(tier,p.x,p.y,205,p.angle,false,'ready',p)
 const shot=hold?{x:p.px,y:p.py,progress:0}:s.bolt
 if(!shot)return
 const r=hold?29*smooth(u/.66):29+12*smooth(t/.132)
 if(r<.1)return
 const cast=hold?0:1-smooth(t/.19)
 if(window.RiftThrows)window.RiftThrows.draw(c,tier,shot.x,shot.y,r,s.age,clamp(shot.progress),cast,shot.angle||0)
 else {glow(shot.x,shot.y,r*1.55,a.glow);spark(shot.x,shot.y,r,a.hot)}
}
function castStun(tier,t,g){
 const leave=s.dodges===1?smooth((t-1.02)/.48):0
 const rock=smooth(t/.12)*(1-smooth((t-.72)/.62))
 const x=s.bossX+13*rock+leave*380,y=g-45*leave-5*rock
 drawQueen(tier,x,y,205,.13*Math.sin(t*12)*rock,false,'stun')
 c.save();c.globalAlpha*=smooth(t/.12)*(1-smooth((t-1.1)/.34))
 dizzy(x,y-252,.98);c.restore()
}
function drawHellfire(c,x,y,r,t,power=0){
 if(!(r>0))return
 const p=Math.max(0,Math.min(1,power)),alpha=c.globalAlpha*(.78+.22*p)
 c.save();c.translate(x,y);c.scale(r/100,r/100)
 c.lineJoin='round'
 c.save();c.scale(1,.83)
 const haze=c.createRadialGradient(0,0,0,0,0,113)
 haze.addColorStop(0,'#31052275');haze.addColorStop(.51,'#810025b3')
 haze.addColorStop(.73,'#fa003b75');haze.addColorStop(1,'#ea005800')
 c.fillStyle=haze;c.globalAlpha=alpha;c.fillRect(-113,-113,226,226)
 c.restore()
 // Open banks of flame behind the wings. The tips curl faster than the roots drift.
 for(let layer=0;layer<2;layer++){
  c.beginPath()
  for(let i=0;i<16;i++){
   const side=i<8?-1:1,j=i%8,q=i*2.39996
   const a=-1.11+j*.324+.048*Math.sin(t*2.1+q)
   const u=3.6*t+q,v=2.7*t+4.7*i,bend=.48*Math.sin(u)+.24*Math.sin(v)
   const w=(9.6+3.6*Math.sin(v)+1.6*p)*(layer?.56:1)
   const h=(25+8*Math.cos(u)+6*Math.sin(v)+7*p)*(layer?.67:1)
   const bx=(75+4*Math.sin(u))*Math.cos(a)+5*Math.sin(v)+8*Math.sin(a)**2
   const by=5+65*Math.sin(a)+4*Math.cos(u)
   c.save();c.translate(side*bx,by);c.scale(side,1)
   c.rotate(.49+.37*Math.sin(a)+.32*Math.sin(v)+.11*Math.sin(u))
   c.scale(w,h)
   c.moveTo(-.83,.18)
   c.bezierCurveTo(-1.42,-.18,-.24,-.36,-.77,-.69)
   c.quadraticCurveTo(-.26,-.64,-.29,-.39)
   c.bezierCurveTo(.23,-.64,bend-.86,-.81,bend+.46,-1.14)
   c.bezierCurveTo(bend-.12,-.85,.84,-.69,.58,-.37)
   c.quadraticCurveTo(.98,-.49,.88,-.64)
   c.bezierCurveTo(1.6,-.21,.87,.5,-.83,.18)
   c.closePath();c.restore()
  }
  if(!layer){
   c.strokeStyle='#e60047';c.lineWidth=7;c.globalAlpha=.22*alpha;c.stroke()
   c.strokeStyle='#6c0029';c.lineWidth=2.2;c.globalAlpha=.89*alpha;c.stroke()
  }
  c.globalAlpha=alpha*(layer?.86:.92);c.fillStyle=layer?'#ff2856':'#ed003a';c.fill()
 }
 // Ash and red coals rise past one another, tapering away at both ends.
 for(let group=0;group<2;group++){
  c.beginPath()
  for(let i=group;i<30;i+=2){
   const u=(t*(.39+.043*(i%5))+i*.618034)%1,k=Math.sin(Math.PI*u)
   const side=i%4<2?-1:1
   const bx=side*(67+25*k+14*Math.sin(5*i+u*5)+8*p),by=78-165*u
   const w=(1.1+i%3*.68)*k,h=(2.4+i%4+1.6*p)*k
   c.moveTo(bx-w,by);c.quadraticCurveTo(bx,by-h*.4,bx+w*side,by-h)
   c.quadraticCurveTo(bx+2*w,by+h,bx,by+h*.56);c.closePath()
  }
  c.globalAlpha=alpha;c.fillStyle=group?'#ff194d':'#28061f';c.fill()
 }
 c.restore()
}
function drawDarkImpact(c,x,y,t){
 // t is the original pulse clock. The silhouette changes at .54 seconds.
 if(t<.54||t>=1.41)return
 const u=(t-.54)/.87,travel=1-(1-u)**3,tau=2*Math.PI
 const fade=c.globalAlpha*(1-u*u*(3-2*u)),front=83+366*travel
 c.save();c.translate(x,y);c.lineJoin='round';c.lineCap='round'
 const burst=c.createRadialGradient(0,0,0,0,0,front)
 burst.addColorStop(0,'#1a0014ee');burst.addColorStop(.46,'#53001fce')
 burst.addColorStop(.72,'#bf003987');burst.addColorStop(1,'#cb004900')
 c.globalAlpha=fade;c.fillStyle=burst;c.fillRect(-front,-front,2*front,2*front)
 // Uneven wedges give the shock a torn edge without a bright screen flash.
 c.beginPath()
 for(let i=0;i<17;i++){
  const a=tau*i/17+.11*Math.sin(4*i),d=front*(.81+.18*Math.cos(7*i))
  const w=d*(.054+.016*Math.sin(i*5))
  c.save();c.rotate(a);c.moveTo(38,0);c.lineTo(d*.61,-w);c.lineTo(d,0)
  c.lineTo(d*.49,w*.58);c.closePath();c.restore()
 }
 c.globalAlpha=fade*.62;c.fillStyle='#730028';c.fill()
 // Each fork keeps its shape as the front expands. Only the bends flex.
 c.beginPath()
 for(let i=0;i<8;i++){
  const a=tau*i/8+.13*Math.cos(i*7)+.08*travel
  const d=front*(.87+.14*Math.sin(5*i)),s=(i%2?-1:1)*d
  const b=.043*Math.sin(9*u+i*7)
  c.save();c.rotate(a)
  c.moveTo(d*.19,0);c.lineTo(d*.45,s*(.075+b))
  c.lineTo(d*.41,s*(.015+b));c.lineTo(d*.7,-s*.054)
  c.lineTo(d*.66,s*.012);c.lineTo(d*.82,s*(.071+b));c.lineTo(d,0)
  c.moveTo(d*.7,-s*.054);c.lineTo(d*.76,-s*.14)
  c.lineTo(d*.82,-s*.125);c.lineTo(d*.92,-s*(.22-b))
  c.restore()
 }
 c.globalAlpha=fade*.58;c.strokeStyle='#55004e';c.lineWidth=12-7*u;c.stroke()
 c.globalAlpha=fade;c.strokeStyle='#de116d';c.lineWidth=5.6-3.4*u;c.stroke()
 c.strokeStyle='#ff9dde';c.lineWidth=2.1-1.55*u;c.stroke()
 c.beginPath()
 for(let i=0;i<21;i++){
  const a=i*2.39996,d=front*(.72+.37*Math.cos(i*7))
  const bx=d*Math.cos(a),by=d*Math.sin(a)+85*u*u,k=(1-u)*(2+i%4)
  c.moveTo(bx,by-k);c.lineTo(bx+k,by+k*.38)
  c.lineTo(bx-k*.4,by+2*k);c.lineTo(bx-k,by);c.closePath()
 }
 c.fillStyle='#240419';c.fill();c.lineWidth=1;c.strokeStyle='#fa1d50';c.stroke()
 c.restore()
}
const queenForms=[
 null,
 {key:'violet',name:'紫星魔女',glow:'#ff50ce',hot:'#fff1b5',fire:[-.235,-.175],eyes:[-.026,.091,-.132],cheek:[-.101,-.105]},
 {key:'frost',name:'冰霜女王',glow:'#37ddff',hot:'#edffff',fire:[-.243,-.087],eyes:[-.012,.106,-.138],cheek:[-.105,-.097]},
 {key:'inferno',name:'烈焰女王',glow:'#ff521c',hot:'#ffec83',fire:[-.24,-.085],eyes:[-.002,.095,-.134],cheek:[-.103,-.097]},
 {key:'abyss',name:'深淵女王',glow:'#ff0644',hot:'#ffce85',fire:[-.232,-.108],eyes:[-.107,-.018,-.146],cheek:[-.109,-.069]}
]
// All queen art faces to the right in the source. Mirror it only in combat.
// Positions are relative to the centre of the visible silhouette, in units of height.
function drawQueen(tier,x,y,h,angle,mark,mode,arm=null){
 const a=queenForms[tier],t=s.age,fire=tier>=3,abyss=tier===4
 const stunned=mode==='down'||mode==='stun',hit=mode==='hit'||mode==='down'
 const casting=(mode==='pulse'||mode==='power')
 const calm=mode==='ready'||casting
 const power=casting?(mode==='pulse'?smooth(s.timer/.54):1):.08
 const castStunned=mode==='stun'&&tier>=2
 const halo=castStunned?1-smooth(s.timer/.37):s.phase==='summon'&&tier>=2?smooth(s.timer/.41):1
 const scale=hit||(stunned&&!castStunned)||mode==='rush'?1:(tier===1?1.06:1.115)
 const art=casting&&tier>=2?getAura(tier,t):null
 const blend=art?power:0
 h*=scale
 c.save()
 const float=calm||castStunned?4*Math.sin(t*3.1)+4:0
 c.translate(x,y-h/2-float);c.rotate(angle)
 if(!hit&&(!stunned||castStunned)){
  if(halo>0&&(calm||castStunned||mode==='walk')){
   c.save();c.globalAlpha*=halo
   glow(0,1,h*.76,a.glow+'61')
   if(abyss)drawHellfire(c,0,0,h*.68,pulseReducedMotion?.matches?0:t,power)
   else if(blend<1){
    c.save();c.globalAlpha*=1-blend
    drawQueenSigil(c,0,0,h*(fire?.68:.59),t,tier,power)
    c.restore()
   }
   c.restore()
  }
  if(casting&&tier>1&&!abyss){
   c.save()
   for(let j=0;j<15;j++){
    const u=(t*.69+j*.618)%1,dx=Math.cos(9.4*j+t)*h*(.39+u*.29)
    const dy=h*(.59-u*1.15)
    c.globalAlpha=.84*Math.sin(pi*u)
    spark(dx,dy,h*(.013+(j%3)*.006),j%2?a.hot:a.glow)
   }
   c.restore()
  }
 }
 c.save()
 c.scale(-1,1)
 if(!hit){
  c.shadowColor=calm?a.glow:'#26072585';c.shadowOffsetY=calm?0:3
  c.shadowBlur=calm?7+power*10:4
 }
 if(blend<1){
  c.save();c.globalAlpha*=1-blend
  if(arm&&window.RiftArm)window.RiftArm.draw(c,im[a.key],bounds[a.key],tier,h,arm.wind,arm.swing)
  else sprite(a.key,0,h/2,h)
  c.restore()
 }
 if(blend>0){
  const side=h/(tier===4 ? .728 : .742)
  c.save();c.globalAlpha*=blend;c.shadowBlur=0
  c.drawImage(art,-side/2,-side/2,side,side);c.restore()
 }
 c.restore()
 if((!stunned||castStunned)&&!hit){
  c.save();c.globalAlpha*=halo
  const dx=a.fire[0]-(arm?.ox||0),dy=a.fire[1]+(arm?.oy||0),k=1+.11*Math.sin(t*8.5)
  const q=power*h
  glow(dx*h,dy*h,(h*.104+q*.092)*k,a.glow+'a9')
  spark(dx*h,dy*h,(h*.024+q*.019)*k,a.hot)
  c.restore()
 }
 if(stunned){
  if(castStunned)c.globalAlpha*=smooth(s.timer/.095)*(1-smooth((s.timer-1.19)/.3))
  const [l,r,ey]=a.eyes
  for(const ex of [l,r]){
   c.save();c.translate(ex*h,ey*h);c.rotate(t*6)
   sprite('star',0,h*.035,h*.07);c.restore()
  }
 }
 if(mark){
  c.save();c.translate(a.cheek[0]*h,a.cheek[1]*h);const size=h/(abyss?900:813);c.scale(size,size);c.translate(61,-83)
  printPalm(c);c.restore()
 }
 c.restore()
}
function queenPulse(t,g){
 const tier=activeQueen(),f=queenForms[tier]
 const hit=smooth(t/.54),relax=smooth((t-.54)/.79)
 const h=234-16*hit+16*relax,y=g-14-5*relax
 const by=y-h*.68,bx=930
 if(tier===4){
  drawDarkImpact(c,bx,by,t)
 }else if(tier===3||tier===2){
  // Pull matching rays into the caster's spell.
  c.save()
  c.globalAlpha=.45*hit
  c.translate(bx,by)
  const len=195-138*hit,gradient=c.createLinearGradient(0,0,len,0)
  gradient.addColorStop(0,'#fffbe8');gradient.addColorStop(.46,tier===2?'#53dbff':'#ff923c')
  gradient.addColorStop(1,f.glow+'00')
  c.fillStyle=gradient
  for(let j=0;j<18;j++){
   c.rotate(TAU/18)
   const width=j%3?7:14
   c.beginPath();c.moveTo(0,0);c.lineTo(len*.44,width);c.lineTo(len,0);c.lineTo(len*.44,-width);c.fill()
  }
  c.restore()
 }else nova(bx,by,t)
 bat(945,y,h,0,false,'pulse')
 const peak=hit*(1-smooth((t-.54)/.23))*(tier===4?.32:1)
 if(peak>0){
  c.save();c.globalAlpha=peak;glow(bx,by,151,'#fffafa');spark(bx,by,62*peak,'#fffdce');c.restore()
 }
}
function queenMessage(){
 const tier=activeQueen(),z=s.phase
 if(!tier)return null
 if(z==='debut')return queenForms[tier].name+'來了！'
 if(tier>=2){
  if(z==='ready'&&readyElapsed()<0)return queenForms[tier].name+'回來了！'
  if(tier===4&&(z==='ready'||z==='throw'))return s.dodges===0?'蝙蝠飛高，別跳！':'蝙蝠飛低，跳起來！'
  if(tier===3&&z==='ready'&&readyElapsed()>=.76/s.threat)return '跳過火球！'
  if(z==='ready')return readyElapsed()<.76/s.threat?'小心'+shotNames[tier]+'！':'快跳！'
  if(z==='throw')return '跳過'+shotNames[tier]+'！'
  if(z==='summon')return ['','','冰晶聚起來了！','火焰聚起來了！','蝙蝠聚起來了！'][tier]
 }
 if(z==='summon')return '小心紫色魔法！'
 if(z==='pulse')return '黑洞來了！'
 if(z==='down')return queenForms[tier].name+'暈倒了！'
 return null
}
function printPalm(g){
 g.save();g.translate(-61,83);g.rotate(-.29)
 g.fillStyle='#e81532';g.strokeStyle='rgba(255,241,202,.85)';g.lineWidth=5.6
 const shapes=[[0,10,31,27,-.1],[-25,-23,7,21,-.35],[-9,-31,7,24,-.13],[8,-32,7,26,.03],[24,-26,7.2,22,.21],[35,0,8.5,20,.72]]
 for(let p of shapes){g.beginPath();g.ellipse(...p,0,TAU);g.stroke()}
 for(let p of shapes){g.beginPath();g.ellipse(...p,0,TAU);g.fill()}
 g.restore()
}
// The source is a single transparent WebP. Pivot at the centre of its visible outline.
// Native button (674,365) and cheek (478,679) stay attached as the bat rolls.
function bat(x,y,h,angle=0,mark=false,mode='ready'){
 if(h<1)return
 const form=activeQueen()
 if(form){drawQueen(form,x,y,h,angle,mark,mode);return}
 const u=h/945,t=s.age,charged=mode==='power'||mode==='pulse',stunned=mode==='stun'||mode==='down'
 c.save()
 c.translate(x,y-h/2);c.rotate(angle);c.scale(u,u)
 if(charged)glow(25,-40,775,'#ab28f6b3')
 c.save()
 c.shadowOffsetY=charged?0:3;c.shadowColor=charged?'#e153ff':'#361043a3'
 c.shadowBlur=charged?21:6
 c.drawImage(im.bat,16,145,1222,945,-611,-472.5,1222,945)
 c.restore()
 if(charged){
  const phase=s.timer,p=mode==='pulse'?smooth(phase/.48):1
  c.save();c.globalAlpha=p*.87
  for(const sign of [-1,1]){
   const a=[[-370,6],[-321,-122],[-266,-231],[-209,-487],[-99,-343],[-42,-300]]
   c.beginPath()
   for(let j=0;j<a.length;j++){
    let [px,py]=a[j],x0=20+px*sign
    if(j===0)c.moveTo(x0,py)
    else{
     let [lx,ly]=a[j-1]
     for(let i=1;i<=4;i++){
      let k=i/4,offset=i===4?0:28*Math.sin(42*t+sign+j*6.6+i*15)
      c.lineTo(x0+(lx-px)*sign*(1-k)+offset,py+(ly-py)*(1-k)+offset*.45)
     }
    }
   }
   c.lineJoin='round'
   for(const [w,col] of [[28,'#9d28ffc9'],[13,'#e98dff'],[5,'#fff3fe']]){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
  }
  c.restore()
  glow(47,-252,145+65*Math.cos(t*8),'#ff4599dd')
  spark(47,-271,39+17*Math.sin(t*11),'#fff9cb')
 }
 if(stunned){
  for(const [a,b,r] of [[-50,-12,55],[193,7,39]]){
   c.save();c.translate(a,b);c.rotate(t*6);c.beginPath()
   for(let j=0;j<10;j++){let q=j%2?r*.49:r;c.lineTo(q*Math.cos(j*pi/5),q*Math.sin(j*pi/5))}
   c.closePath();c.lineWidth=11;c.strokeStyle='#5c1551';c.stroke();c.fillStyle='#ffeb59';c.fill();c.restore()
  }
 }
 if(mark){
  c.save();c.translate(-149,61.5);c.scale(1.7,1.7);c.translate(61,-83)
  printPalm(c);c.restore()
 }
 c.restore()
}
function summonBat(t,g){
 if(activeQueen()>=2){
  const u=smooth(t/.9)
  bat(s.bossX+(945-s.bossX)*u,g-14*u-10*Math.sin(pi*u),205+29*u,.04*Math.sin(pi*u),false,'ready')
  return
 }
 // The first two opponents return from the far side after a dash.
 const f=smooth(t/.90),x=115+830*f,y=g-Math.sin(f*pi)*81-14*f
 bat(x,y,165+69*f,-.18*Math.sin(pi*f),false,'ready')
 if(!activeQueen())glow(x+10,y-(165+69*f)*.77,12+57*f,'#ff5b86c9')
}
function darkPulse(t,g){
 if(activeQueen()){queenPulse(t,g);return}
 const glowUp=smooth(t/.54),recoil=smooth((t-.54)/.7)
 const h=234-19*glowUp+19*recoil,y=g-14-5*recoil
 const bx=945+47*h/945,by=y-h*.767
 nova(bx,by,t)
 bat(945,y,h,0,false,'pulse')
 const pop=glowUp*(1-smooth((t-.54)/.36))
 if(pop>0){
  c.save();c.globalAlpha=pop;glow(bx,by,120,'#fff7d8');spark(bx,by,pop*59,'white');c.restore()
 }
}
function darkness(){
 const t=s.timer
 return ({summon:.29*smooth((t-.28)/.62),pulse:.29+.39*smooth(t/.53)-.36*smooth((t-.86)/.57),pull:.32,cross:.32,slap:.32*(1-smooth((t-.16)/.68))})[s.phase]||0
}
// Each .39 s beat ends on a fixed contact point. The last .31 s settles into ready.
function drawDebut(t,g){
 if(activeQueen()>=2){
  const u=1-smooth(t/2.65)
  drawQueen(activeQueen(),s.bossX+430*u,g-64*u-19*Math.sin(pi*u),205,.066*Math.sin(TAU*u),false,'ready')
  return
 }
 if(t>=2.65){bat(962,g,205,0,false,'ready');return}
 const stops=[1450,1298,1204,1128,1064,1009,962]
 const step=Math.min(6,Math.floor(Math.max(t,0)/.39+1e-8)),age=Math.max(0,t-.39*step)
 const arrived=step===6,settle=arrived?1-smooth(age/.31):1
 let x=stops[step],lift=0,angle=0
 if(!arrived){
  // A brief planted beat, then a ballistic arc. Alternate which wing dips first.
  const duration=[.34,.32,.35,.31,.33,.36][step]
  const air=clamp(age+duration-.39,0,duration),u=air/duration
  x+=(stops[step+1]-x)*u
  lift=1220*air*(duration-air)
  angle=((step%2?.092:-.092)-.053*Math.cos(pi*u))*Math.sin(pi*u)
 }else angle=.046*Math.sin(TAU*age/.31)*settle
 c.save()
 c.globalAlpha=settle*(1-.012*lift)
 c.fillStyle='#220c6459';c.beginPath();c.ellipse(x,g-1,51-lift*.34,8,0,0,TAU);c.fill()
 c.restore()
 bat(x,g-lift,205,angle,false,arrived?'ready':'walk')
 // The dust stays at the previous landing as the bat hops away.
 if(step&&age<.24){
  const p=age/.24,r=arrived?1.24:1
  c.save();c.translate(stops[step],g)
  for(const side of [-1,1])for(let j=0;j<3;j++){
   const dx=side*(16+j*6+(23+j*8)*p)+7*p
   const dy=3+(j===1?14:8)*p*(2-p),size=(6-j*1.5)*r*(1-.65*p)
   c.globalAlpha=(1-p*p)*.77;c.fillStyle=j===1?'#ffe4ab':'#fff9eb'
   c.beginPath();c.ellipse(dx,-dy,size*1.35,size,side*-.3,0,TAU);c.fill()
  }
  c.restore()
 }
}
// The bat rotates about the centre of its visible 1222 x 945 silhouette.
function initRicochet(){
 const g=s.floor,hits=3+Math.floor(Math.random()*2),downX=716+Math.random()*150
 const r=s.ricochet={frame:0,remainder:0,hits:0,path:[],downX}
 const landing={x:downX,y:g-161/2,h:161,a:pi/2}
 let from={x:953,y:g-139,h:234,a:.08},start=24,speed=2010+Math.random()*210
 for(let i=0;i<=hits;i++){
  const side=i===hits?0:i%2?-1:1
  let to=landing,edgeY=0
  if(side){
   // At this tilt, the wing tip (1236,742) or hammer (17,432) hits first.
   const h=i?173+Math.random()*14:196,a=side*(.13+.07*Math.random())
   const heroForm=typeof activeQueen==='function'?activeQueen():0
   const dx=heroForm?side*(heroForm>=3?470:353):(side>0?609:-610)
   const dy=heroForm?(heroForm>=3?-34:-325):(side>0?124.5:-185.5)
   const x=(side>0?1200:0)-(dx*Math.cos(a)-dy*Math.sin(a))*h/945
   const y=side>0?Math.max(211,g-180-Math.random()*39):g-117-Math.random()*33
   edgeY=y+(dx*Math.sin(a)+dy*Math.cos(a))*h/945
   to={x,y,h,a}
  }
  const distance=Math.abs(to.x-from.x)
  const frames=i===0?14:Math.round(120*(side?distance/speed:.32+distance/3650))
  // Constant horizontal velocity and gravity on each flight. Stay below the HUD.
  const gravity=1840+Math.random()*540
  const lift=Math.min(gravity*(frames/120)**2/8,(from.y+to.y)/2-204)
  const end=start+frames
  r.path.push({start,end,side,from,to,edgeY,lift})
  start=end+7;from=to
  if(i)speed*=.93
 }
}
function stepRicochet(dt){
 const r=s.ricochet
 r.remainder+=120*dt
 while(r.remainder>=1-1e-9){
  r.remainder-=1
  const leg=r.path[r.hits]
  if(++r.frame!==leg.end)continue
  if(!leg.side){
   s.downX=r.downX
   burst(s.downX,s.floor-8,'#ffe99a',14);tone(104,.2)
   phase('down');return
  }
  const pitch=[784,932,698,587][r.hits++]
  tone(pitch,.105);tone(pitch*.5,.08,.016)
  burst(600+596*leg.side,leg.edgeY,'#fff687',10)
 }
}
function ricochetPose(r,frame){
 if(frame<=24){
  const u=smooth((frame-12)/12)
  return {x:945+8*u,y:s.floor-136-3*u,h:234,a:.08*u,sx:1,sy:1}
 }
 const leg=r.path.find(p=>frame<=p.end+7),{start,end,side,from,to,lift}=leg
 if(frame>end){
  // Absorb the impact for seven ticks without pulling the contact off the wall.
  const k=Math.sin(pi*(frame-end)/7),sx=1-.15*k,sy=1+.055*k,wall=600+600*side
  return {...to,x:wall+(to.x-wall)*sx,y:leg.edgeY+(to.y-leg.edgeY)*sy,sx,sy}
 }
 const u=(frame-start)/(end-start),t=smooth(u)
 return {x:from.x+(to.x-from.x)*u,y:from.y+(to.y-from.y)*u-4*lift*u*(1-u),
  h:from.h+(to.h-from.h)*t,a:from.a+(to.a-from.a)*t+.39*side*Math.sin(pi*u),sx:1,sy:1}
}
function drawRicochet(){
 const r=s.ricochet
 if(!r){bat(945,s.floor-19,234,0,true,'hit');return}
 function body(p,opacity){
  c.save();c.globalAlpha=opacity;c.translate(p.x,p.y);c.scale(p.sx,p.sy);c.rotate(p.a)
  bat(0,p.h/2,p.h,0,true,'hit');c.restore()
 }
 const p=ricochetPose(r,r.frame),old=ricochetPose(r,r.frame-4),dx=p.x-old.x,dy=p.y-old.y
 const speed=clamp(Math.hypot(dx,dy)/60)
 if(speed>.06){
  body(ricochetPose(r,r.frame-9),speed*.09);body(old,speed*.21)
  c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx));c.globalAlpha=.82*speed
  for(let i=0;i<7;i++){
   const y=(i-3)*21,len=91+21*(i%3)+61*speed+23*Math.cos(.27*r.frame+i*5)
   c.fillStyle=i%2?'#fff6a0':'#fffaff'
   c.beginPath();c.moveTo(-len,y);c.lineTo(-40,y-2.7);c.lineTo(-40,y+2.7);c.fill()
  }
  c.restore()
 }
 const hit=r.path[r.hits-1]
 if(hit&&r.frame-hit.end<29){
  const t=(r.frame-hit.end)/29,u=1-(1-t)**2
  c.save();c.translate(600+600*hit.side,hit.edgeY);c.scale(-hit.side,1)
  c.globalAlpha=1-t;glow(0,0,132,'#ffbb27')
  c.lineWidth=8-6*t;c.strokeStyle='#fffbe1';c.beginPath();c.arc(0,0,19+128*u,0,TAU);c.stroke()
  for(let i=-3;i<=3;i++){
   const a=i*.45,d=(i%2?164:119)*u+21
   const x=d*Math.cos(a),y=d*Math.sin(a)+25*t*t
   if(i%2)sprite('star',x,y+14,34-13*t)
   else spark(x,y,24-12*t,'#fff9bc')
  }
  c.restore()
 }
 body(p,1)
}
const pulseReducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')
let motionChoice=null,previewTime=0,previewState
try{
 const saved=localStorage.riftQuake
 if(['0','1','2'].includes(saved))motionChoice=Number(saved)
}catch{}
function quakeMode(){return motionChoice??2}
function selectQuakeMode(i){
 motionChoice=i
 try{localStorage.riftQuake=String(i)}catch{}
 show('pause')
}
function motionOptions(simple=false){
 const selected=quakeMode()
 const choices=['強','輕','關'].map((title,i)=>
  '<button data-key="quake'+(2-i)+'" aria-pressed="'+(selected===2-i)+'">'+title+'</button>').join('')
 return '<div class="motion-row"><span>畫面震動</span><div class="levels" role="group" aria-label="畫面震動">'+choices+'</div>'+
  (simple?'':b('tryQuake','試看震動','watchQuake'))+'</div>'
}
// Time in seconds, displacement in 1200 × 675 space, roll in degrees.
// The main downstroke and the two aftershocks coincide with the rumble transients.
const quakeKeys=[
 [0,0,0,0],[.072,-12,9,-.18],[.147,14,-12,.17],[.211,-13,7,-.21],
 [.280,7,15,.13],[.345,18,-10,.25],[.407,-17,13,-.21],[.493,14,-13,.18],
 [.540,-28,25,-.59],[.607,23,-23,.52],[.664,-18,17,-.44],
 [.723,11,-16,.31],[.779,16,-8,.16],[.83,25,22,.47],
 [.900,-21,-20,-.45],[.965,14,14,.3],[1.025,9,-13,.13],
 [1.080,-24,20,-.46],[1.146,19,-18,.33],[1.21,-15,15,-.26],
 [1.288,13,-15,.19],[1.362,-9,8,-.16],[1.43,0,0,0]
]
function quakeAt(t){
 const mode=quakeMode()
 if(!mode||t<=0||t>=1.43)return null
 let i=1
 while(quakeKeys[i][0]<t)i++
 const a=quakeKeys[i-1],b=quakeKeys[i]
 const q=smooth((t-a[0])/(b[0]-a[0]))
 const intensity=mode===2?1:.36
 const envelope=(.34*smooth(t/.13)+.66*smooth((t-.09)/.43))*
  (1-.23*smooth((t-.6)/.5))*(1-smooth((t-1.08)/.35))*intensity
 const sample=k=>(a[k]+(b[k]-a[k])*q)*envelope
 const x=sample(1),y=sample(2)
 // Overscan covers both translation and the farthest rotated corner.
 return {x,y,roll:sample(3)*pi/180,zoom:1+.105*envelope,hx:x*.46,hy:y*.46}
}
function applyPulseCamera(t){
 const k=quakeAt(t)
 if(!k)return null
 c.translate(600+k.x,337.5+k.y)
 c.rotate(k.roll)
 c.scale(k.zoom,k.zoom)
 c.translate(-600,-337.5)
 return k
}
function offsetHUD(k){
 if(!ui.style)return
 if(k)ui.style.transform='translate3d('+(k.hx/12)+'%,'+(k.hy/6.75)+'%,0)'
 else if(ui.style.transform)ui.style.transform=''
}
// The paused run retains its own time, hero, score, and pending attack.
function beginQuakeDemo(){
 const at=s.events[1],idx=at.index,g=s.roads[idx].y
 previewState={...s,d:at.at,y:g,on:idx,last:idx,floor:g,evade:1,age:5,power:0,
  phase:'pulse',timer:0,vy:0,dodges:2,arrived:0,escape:0,swallow:.06}
 previewTime=0;show('quakeDemo')
}
function demoFrame(dt){
 const before=previewTime
 previewTime+=dt
 if(previewTime>=2.32){show('pause');game();return}
 const live=s,particles=fx
 try{
  s=previewState;fx=[]
  s.age=5+previewTime
  if(before<.54&&previewTime>=.54)pulseSound()
  if(previewTime<1.43){s.timer=previewTime;if(activeQueen())$('prompt').textContent=battleText()}
  else{
   if(s.phase==='pulse'){tone(125,.6);$('prompt').textContent='黑洞出現！'}
   s.phase='pull';s.timer=previewTime-1.43;s.swallow=.06+.16*s.timer
  }
  game()
 }finally{s=live;fx=particles}
}

function quakeDust(t,g){
 if(t<.54||t>=1.39)return
 const beat=t<.83?0:t<1.08?1:2
 const age=t-(beat===0?.54:beat===1?.83:1.08),strength=1-.17*beat
 const span=beat===0?.29:beat===1?.25:.31
 const tint=world?'#ffd2bf':'#beeaff',glint=world?'#fff7bb':'#ffe783'
 // The shock reaches the ties nearest the bat first. Leave the centre clear.
 const ties=world?[753,1142,389,beat===1?65:146]:[749,1130,391,beat===1?145:83]
 c.save()
 for(let i=0;i<ties.length;i++){
  const delay=i*.011,u=(age-delay)/(span-delay)
  if(u<0||u>=1)continue
  const x=ties[i],y=g-12,dir=(i+beat)%2?1:-1
  const k=strength*(i%2?.86:1),arc=4*u*(1-u)
  // A low puff spreads along the rail while the brighter flecks follow separate arcs.
  if(u<.68){
   const q=u/.68,r=(6+10*q)*k,cy=y-10*q
   c.globalAlpha=.63*k*(1-smooth(q));c.fillStyle=tint;c.beginPath()
   c.moveTo(x-1.5*r,cy)
   c.quadraticCurveTo(x-1.42*r,cy-.8*r,x-.65*r,cy-.62*r)
   c.bezierCurveTo(x-.45*r,cy-1.56*r,x+.45*r,cy-1.35*r,x+.62*r,cy-.54*r)
   c.quadraticCurveTo(x+1.45*r,cy-.72*r,x+1.53*r,cy)
   c.quadraticCurveTo(x,cy+.34*r,x-1.5*r,cy);c.fill()
  }
  c.globalAlpha=.94*(1-smooth((u-.62)/.38))
  spark(x+dir*14*u,y-(43+6*i)*k*arc,(5+4*arc)*k,glint)
  const v=u*1.28
  if(v<1){
   c.globalAlpha=.85*(1-smooth((v-.69)/.31))
   circle(x-dir*(5+14*v),y-112*v*(1-v)*k,3.3*k,tint)
   circle(x+dir*(7+9*v),y-68*v*(1-v)*k,2.1*k,'#fffdf4')
  }
 }
 c.restore()
}

function pulseSound(){
 if(!sound||!audio||document.hidden||audio.state==='closed')return
 const sr=audio.sampleRate,n=Math.ceil(.78*sr),tau=2*Math.PI
 const buffer=audio.createBuffer(1,n,sr),pcm=buffer.getChannelData(0)
 const hits=[[0,53,67,1],[Math.round(.29*sr),47,52,.82],[Math.round(.54*sr),56,54,.70]]
 const upper=1-Math.exp(-tau*290/sr),lower=1-Math.exp(-tau*38/sr),noiseScale=Math.sqrt(sr/44100)
 const decay=Math.exp(-118/sr)
 let seed=4271,fast=0,slow=0,phase=0,peak=0,next=.018*sr,stone=0,ring=0,pitch=0
 function random(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return seed/4294967296
 }
 function ease(x){x=Math.min(1,x);return x*x*(3-2*x)}
 for(let k=0;k<hits.length;k++){
  const [start,base,drop,weight]=hits[k],end=hits[k+1]?.[0]??n
  phase=0
  for(let i=start;i<end;i++){
   const t=(i-start)/sr
   // Rolling low noise continues across the three impacts.
   fast+=upper*((2*random()-1)*noiseScale-fast)
   slow+=lower*(fast-slow)
   const thud=weight*ease(t/.006)*Math.exp(-12*t)*ease((end-i)/(.046*sr))
   phase+=tau*(base+drop*Math.exp(-42*t)+slow*56)/sr
   const body=Math.sin(phase)+.47*Math.sin(2*phase)+.32*Math.sin(3.05*phase)
   // Isolated, rapidly damped stone knocks sit above the rumble on tablet speakers.
   if(i>=next){
    ring=0;stone=.12+.21*random();pitch=tau*(270+410*random())/sr
    next=i+Math.round((.031+.045*random())*sr)
   }
   const rubble=4.4*(fast-slow)+stone*(Math.sin(ring)+.45*Math.sin(1.56*ring))
   stone*=decay;ring+=pitch
   const fade=ease(i/(.005*sr))*ease((n-1-i)/(.12*sr))
   pcm[i]=(thud*body+(.34+.78*thud)*rubble)*fade
   peak=Math.max(peak,Math.abs(pcm[i]))
  }
 }
 const gain=.17/peak
 for(let i=0;i<n;i++)pcm[i]*=gain
 const source=audio.createBufferSource()
 source.buffer=buffer
 source.connect(audio.destination)
 source.start(audio.currentTime)
 trackEffect(source)
}

function nova(x,y,t){
 let p=clamp((t-.47)/.96),amt=smooth(p/.13)*(1-smooth((p-.15)/.85))
 c.save();c.translate(x,y)
 glow(0,0,174+212*amt,'rgba(185,64,255,'+(.38+amt*.53)+')')
 if(t<.75){
  let q=smooth(t/.73)
  for(let i=0;i<19;i++){
   let a=TAU*i/19+q*1.15,r=(1-q)*(185+(i%4)*41)+46
   spark(r*Math.cos(a),r*Math.sin(a),6+q*10,'#f6ddff')
  }
 }
 if(amt>0){
  c.globalAlpha=amt;c.globalCompositeOperation='lighter'
  for(let j=0;j<28;j++){
   const h=(j%4===0?495:233+75*Math.sin(j*53))*(.38+1.18*smooth(p*1.6))
   c.save();c.rotate(TAU*j/28+.19*p)
   let g=c.createLinearGradient(0,0,h,0)
   g.addColorStop(0,'#ffecff');g.addColorStop(.5,j%2?'#c455fb9c':'#7ecbff9a');g.addColorStop(1,'#8030ff00')
   c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(h*.55,-14);c.lineTo(h,0);c.lineTo(h*.55,9);c.fill();c.restore()
  }
  for(let j=0;j<2;j++){
   c.lineWidth=(j?3:8)*(1-.8*p);c.strokeStyle=j?'#ffc9ff':'#c695ff'
   c.beginPath();c.arc(0,0,50+(j?310:239)*(1-(1-p)**3),0,TAU);c.stroke()
  }
  for(let i=0;i<27;i++){
   let a=i*2.4,r=84+(290+59*Math.sin(i*3))*(1-(1-p)**2)
   spark(r*Math.cos(a),r*Math.sin(a),9+7*Math.cos(20*i),'#fffbea')
  }
 }
 c.restore()
}
function pose(k,i,x,y,h){
 const [a,b,w,l]=poses[k][i],width=h*w/l
 c.drawImage(im[k],a,b,w,l,x-width/2,y-h,width,h)
}
function phase(k){s.phase=k;s.timer=0}
function battleTap(){
 if(s.phase==='pull'){
 s.escape++;s.swallow=Math.max(0,s.swallow-.19);tone(600+s.escape*110);burst(X+80,s.y-70,'#83ffff',9)
 if(s.escape===4){phase('cross');s.depart=s.swallow;s.swallow=0}
 return
 }
 if(s.phase==='ready'||s.phase==='rush'||s.phase==='throw'){
 if(s.phase==='ready'&&readyElapsed()<.81/s.threat){s.buffer=true;return}
 if(s.jumps<2){s.vy=s.jumps?-525:-790;s.on=-1;s.jumps++;tone(540);burst(X,s.y,'#ffe788')}
 }
}
function battle(dt){
 const z=s.phase,t=s.timer+=dt,g=s.floor
 if(z==='debut'){
  // The road and the player's stride are frozen. A jump in progress may settle safely.
  s.y=s.entryY+(g-s.entryY)*smooth(t/.32)
  if(t>=.32)s.on=s.last
  if(t<=2.36&&Math.floor(t/.39)>Math.floor((t-dt)/.39))tone(191+24*(Math.floor(t/.39)%2),.135)
  if(t>=2.65)phase('ready')
  return
 }
 if(['ready','rush','throw','stun'].includes(z)){
  if(s.buffer&&readyElapsed()>=.81/s.threat){s.buffer=false;battleTap()}
  s.vy+=1680*dt;s.y=clamp(s.y+s.vy*dt,194,g)
  if(s.y>=g){s.vy=0;s.on=s.last;s.jumps=0}
 }
 if(z==='ready'&&readyElapsed()>=.95/s.threat){
  if(activeQueen()>=2)launch(activeQueen())
  else {phase('rush');tone(180)}
 }
 if(z==='throw')moveShot(t)
 if(z==='rush'){
  s.bx=962-1190*t*s.threat
  if(Math.abs(s.bx-X)<52&&s.y>g-92){hurt('再跳高一點！');return}
  if(s.bx<115){s.dodges++;phase('stun');s.score+=150;burst(115,g-172,'#fff65d');tone(340)}
 }
 if(z==='stun'&&t>1.5){
  if(s.dodges===2){phase('summon')}
  else resumeRoad()
 }
 if(z==='summon'&&t>=.9){phase('pulse');tone(290,.21);tone(580,.2,.18)}
 if(z==='pulse'&&t-dt<.54&&t>=.54){
  if(activeQueen()&&canFilm()&&!s.finalSeen){
   s.finalSeen=true;s.timer=.54
   beginFilm(queenForms[activeQueen()].key)
   return
  }
  pulseSound()
 }
 if(z==='pulse'&&t>=1.43){phase('pull');s.escape=0;s.swallow=.06;tone(125,.6)}
 if(z==='pull'){
  s.swallow+=dt*.225*s.threat
  if(s.swallow>=1)hurt('被黑洞吸進去了！')
 }
 if(z==='cross'&&t>=1.04){
  phase('slap');initRicochet();burst(908,g-(activeQueen()?162:121),'#ffed56',32);tone(132,.22);tone(970,.12,.09);s.score+=500
 }
 if(z==='slap')stepRicochet(dt)
 if(z==='down'&&t>=1.22){phase('fall');tone(330,.22);tone(220,.22,.11);tone(147,.4,.22)}
 if(z==='fall'&&t>=1.14){
  s.won=true;s.toast=1.7;s.txt='擊退魔王！ +500';resumeRoad()
 }
}
function dizzy(x,y,r=1){
 c.save();c.translate(x,y);c.scale(r,r);c.strokeStyle='#fffaa4';c.lineWidth=3;c.beginPath();c.ellipse(0,0,63,13,-.12,0,TAU);c.stroke()
 for(let i=0;i<4;i++){let a=s.age*6+i*pi/2;sprite('star',62*Math.cos(a),13*Math.sin(a)+15-8*Math.cos(a),31)}c.restore()
}
function battleDraw(){
 let z=s.phase,t=s.timer,g=s.floor,x=X,y=s.y,h=175,i=s.on<0?(s.vy<0?3:4):1
 if(z==='debut')drawDebut(t,g)
 else if(activeQueen()>=2&&(z==='ready'||z==='throw'))castFrame(activeQueen(),z,t,g)
 else if(activeQueen()>=2&&z==='stun')castStun(activeQueen(),t,g)
 else if(z==='ready'||z==='rush'){
  let bx=z==='ready'?962:s.bx
  c.fillStyle='#ff26425c';c.fillRect(0,g-77,bx,46)
  for(let a=bx-90;a>0;a-=83){c.strokeStyle='#ffec8b';c.lineWidth=7;c.beginPath();c.moveTo(a,g-69);c.lineTo(a-18,g-54);c.lineTo(a,g-39);c.stroke()}
  if(z==='ready'){
   const k=smooth(readyElapsed()*s.threat/.95)
   bat(bx+21*k,g,205-18*k,.10*k,false,'ready')
  }else{
   for(let j=0;j<9;j++){c.fillStyle=(j%2?'#fff8bc':'#ff87cc');c.fillRect(bx+69,g-22-j*14,85+40*Math.sin(j+t*29),4)}
   bat(bx,g-5,165,-.12,false,'rush')
  }
 }else if(z==='stun'){
  const leave=s.dodges===1?smooth((t-1.09)/.41):0
  const bx=115-244*leave,by=g-60*leave
  bat(bx,by,165,.14*Math.sin(13*t)*(1-smooth(t/1.48)),false,'stun');dizzy(bx,by-192)
 }else if(z==='summon')summonBat(t,g)
 else if(z==='pulse')darkPulse(t,g)
 else if(z==='pull'||z==='cross'){
  const u=z==='cross'?smooth(t/1.04):0,p=z==='cross'?s.depart*(1-u):clamp(s.swallow)
  const hover=z==='pull'?smooth(t/.24):1
  bat(945,g-19+6*Math.sin(s.age*5)*(1-u)*hover,234,0,false,'power')
  x=X+530*u+275*p*(1-u);y=g-Math.min(192,g-212)*Math.sin(u*pi)-26*u-100*p;h=175*(1-.87*p);i=u>.86?5:u>.51?4:3
  let r=147*(1-smooth((u-.53)/.46))
  if(r>1){drawVortex(c,566,g-98,r,s.age,1);drawPull(c,x,y-70,566,g-98,s.age,1)}
  if(!u)for(let j=0;j<4;j++)circle(477+55*j,g-264,15,j<s.escape?'#ffdc45':'#66448c')
 }else if(z==='slap'){
  const ret=smooth((t-.16)/.69)
  x=815-530*ret;y=g-26*(1-ret)-86*Math.sin(pi*ret);i=t<.39?5:ret<1?4:1
  if(t<.29){const impact=g-(activeQueen()?162:121);spark(908,impact,115*(1-t/.29),'#fff597');glow(908,impact,145,'#fffed3')}
  if(t<.2)drawRicochet()
 }else if(z==='down'){
  const kick=t<.27?Math.sin(t*pi/.27):0
  bat(s.downX,g-15*kick,161,pi/2-.12*kick,true,'down')
  dizzy(s.downX+13,g-192,1)
 }else if(z==='fall'){
  const u=clamp(t/1.09),k=1-.91*smooth(u),dy=410*u*u
  c.save();c.globalAlpha=1-smooth((u-.65)/.35)
  bat(s.downX+45*u,g+dy,161*k,pi/2+.94*u,true,'down')
  if(u<.5)dizzy(s.downX+13+45*u,g-192*k+dy,1-2*u)
  c.restore()
 }
 const reach=z==='cross'?smooth((t-.84)/.2):z==='slap'?1-smooth((t-.06)/.25):0
 if(reach&&activeQueen()){x+=12*reach;y-=34*reach}
 if(reach){const [dx,dy]=({blue:[25,-7],red:[24,-12],cat:[23,-5],fox:[21,-8]})[hero];x+=dx*reach;y+=dy*reach}
 shield(x,y,h)
 if(i===1){c.save();c.translate(x,y);runPose(hero,24);c.restore()}else pose(hero+'Run',i,x,y,h)
 shield(x,y,h,true)
 if(z==='slap'&&t>=.2)drawRicochet()
}
function battleText(){
 const queenText=queenMessage()
 if(queenText)return queenText
 return ({debut:'魔王來了！',ready:readyElapsed()<.81/s.threat?'小心直線衝刺！':'快跳！',rush:'跳起來！',stun:'躲過了！  '+s.dodges+' / 2',summon:'小心紅按鈕！',pulse:'黑洞來了！',pull:'連點跳過黑洞！  '+s.escape+' / 4',cross:'飛過黑洞！',slap:'啪！ +500',down:'魔王暈倒了！',fall:''})[s.phase]
}

// Distances in the character sheets' original pixels. The torso never changes scale.
const rig={
 blue:{hip:[256,318],shoulder:[234,236],scale:.414,clearance:147,sole:50,foot:[739,379],shoe:'M688 446 L688 405 L710 379 L721 363 Q744 380 771 375 L776 386 L812 395 L812 445 Z',
 torso:'M64 16 H449 V196 L380 201 L358 222 L342 242 L329 256 L325 278 L294 300 L275 336 L250 338 L217 314 L210 301 L221 275 L203 243 L162 239 L157 269 L130 292 L63 296 Z',
 fist:[392,237],hand:'M358 226 Q362 223 372 225 Q393 196 412 221 Q434 245 399 264 Q366 279 358 247 Z',ink:'#130f28',shell:['#fefcff','#dbd6fa','#9b83bb'],trim:['#489bff','#0537ed','#001268'],shorts:['#464677','#22234b','#141327']},
 red:{hip:[247,286],shoulder:[237,223],scale:.416,clearance:155,sole:39,foot:[745,379],shoe:'M686 439 L686 393 L711 371 Q735 383 745 373 L779 366 L822 386 L822 437 Z',
 torso:'M135 9 H417 V180 L361 177 L326 219 L320 260 L307 276 L278 291 L260 302 L222 291 L212 282 L220 262 L220 225 L219 202 L181 194 L175 183 L132 175 Z',
 fist:[393,223],hand:'M357 214 Q358 201 370 204 Q394 179 419 210 Q437 241 404 256 Q372 267 357 229 Z',ink:'#1d0a20',shell:['#ff5962','#ed0423','#a30018'],trim:['#fff08a','#ffbc0a','#d77903'],shorts:['#594e73','#282040','#1d112b']},
 fox:{hip:[286,302],shoulder:[277,228],scale:.403,clearance:151,sole:38,foot:[787,407],shoe:'M752 455 L752 407 L768 388 L774 388 L795 393 L809 392 L837 393 L848 460 Z',
 torso:'M35 8 H429 V194 L393 182 L373 210 L352 221 L354 287 L376 301 L365 325 L348 309 Q294 363 238 310 L223 327 L212 325 L181 334 L149 329 L129 355 L32 344 Z',
 fist:[405,223],hand:'M386 226 Q380 209 397 205 Q413 195 422 217 Q430 236 404 242 Z',ink:'#380b16',shell:['#ffffff','#ffebf0','#e9bccf'],trim:['#ff6966','#ed282b','#96081c']},
 cat:{hip:[277,309],shoulder:[267,215],scale:.408,clearance:143,sole:33,foot:[746,404],shoe:'M704 453 L704 412 L732 393 L752 399 L773 398 L798 412 L798 453 Z',
 torso:'M56 14 H429 V179 L386 178 L368 198 L350 225 L341 249 L337 259 L353 275 L388 283 L381 328 L358 329 L337 318 Q311 343 277 341 Q249 349 222 327 L214 325 L166 329 L73 321 Z',
 fist:[396,207],hand:'M375 214 L380 201 Q387 180 404 194 Q422 211 404 224 L392 226 Z',ink:'#211329',shell:['#fffaff','#eddcff','#c5a1e0'],trim:['#7a548d','#4f345b','#2c1e38']}
}
const gaitFrames=new Map(),steps=40
let strideBuffer
function piece(g,k,cut,x=0,y=0){
 g.save();g.translate(-x,-y);g.clip(new Path2D(cut));g.drawImage(im[k+'Run'],0,0);g.restore()
}
function limb(g,a,b,r,colors,ink){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.max(1,Math.hypot(dx,dy))
 let nx=-dy/len*r,ny=dx/len*r
 if(ny<0){nx=-nx;ny=-ny}
 const grad=g.createLinearGradient(a[0]-nx,a[1]-ny,a[0]+nx,a[1]+ny)
 grad.addColorStop(0,colors[1]);grad.addColorStop(.21,colors[0]);grad.addColorStop(.53,colors[1]);grad.addColorStop(.94,colors[2])
 g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b)
 g.lineWidth=r*2+7;g.strokeStyle=ink;g.stroke()
 g.lineWidth=r*2;g.strokeStyle=grad;g.stroke()
}
const motionKeys=[
 [0,58,0,-.03],[.075,29,0,0],[.15,0,0,0],[.225,-29,0,.015],[.30,-58,6,.25],
 [.41,-100,34,.8],[.5,-109,71,1.15],[.6,-80,78,1.22],[.7,-18,58,.83],
 [.78,46,39,.22],[.87,93,28,-.46],[.94,82,11,-.22],[1,58,0,-.03]
]
function shoePath(v){
 let j=1;while(j<motionKeys.length-1&&motionKeys[j][0]<v)j++
 let a=motionKeys[j-1],b=motionKeys[j],f=(v-a[0])/(b[0]-a[0])
 return [1,2,3].map(i=>a[i]+(b[i]-a[i])*f)
}
function legs(g,k,p,h,far){
 const r=rig[k],bot=!!r.shorts
 const [offset,lift,roll]=shoePath(p),root=[far?12:-11,bot?-3:1],ankle=[offset,h-r.sole-lift]
 const dx=ankle[0]-root[0],dy=ankle[1]-root[1],len=Math.max(1,Math.hypot(dx,dy))
 const bend=Math.sqrt(Math.max(0,({blue:68,red:75.5,fox:73,cat:71.5}[k])**2-len*len*.25))
 const knee=[root[0]+dx*.5+dy*bend/len,root[1]+dy*.5-dx*bend/len]
 const skin=['#fff3dd','#ffd6ba','#f09f8b']
 limb(g,root,knee,bot?19:17,r.shorts||skin,r.ink)
 if(bot)limb(g,[root[0]*.35+knee[0]*.65,root[1]*.35+knee[1]*.65],knee,21,r.shorts,r.ink)
 limb(g,ankle,knee,bot?23:17,r.shell,r.ink)
 const lower=[knee[0]*.32+ankle[0]*.68,knee[1]*.32+ankle[1]*.68]
 if(bot){
  limb(g,lower,ankle,26,k==='blue'?r.trim:r.shell,r.ink)
  g.fillStyle='#fff9';g.beginPath();g.ellipse(lower[0]-9,lower[1]-12,9,4,-.5,0,TAU);g.fill()
 }
 if(k==='cat')limb(g,knee,[knee[0]*.87+ankle[0]*.13,knee[1]*.87+ankle[1]*.13],18,r.shell,r.ink)
 g.save();g.translate(...ankle);g.rotate(roll)
 piece(g,k,r.shoe,...r.foot)
 g.restore()
}
function arms(g,k,p,far){
 let r=rig[k],bot=!!r.shorts
 let a= -Math.cos(TAU*(p-.025)),b=Math.sin(TAU*p)
 let shoulder=[r.shoulder[0]-r.hip[0]+(far?64:0),r.shoulder[1]-r.hip[1]+(far?3:0)]
 let ex=45*a-8,ey=Math.sqrt(Math.max(0,55*55-ex*ex))
 let elbow=[shoulder[0]+ex,shoulder[1]+ey]
 let hand=[elbow[0]+17+42*a+7*b,elbow[1]-(far?21:13)-(far?30:17)*a-8*b]
 const skin=['#fff5df','#ffdbc4','#f8ac96']
 limb(g,shoulder,elbow,bot?17:12,bot?r.shorts:skin,r.ink)
 const deltoid=[shoulder[0]+ex*.26,shoulder[1]+ey*.26]
 limb(g,shoulder,deltoid,bot?24:19,r.shell,r.ink)
 let cuff=[elbow[0]+(hand[0]-elbow[0])*.63,elbow[1]+(hand[1]-elbow[1])*.63]
 if(k==='fox')limb(g,elbow,deltoid,19,r.shell,r.ink)
 limb(g,elbow,cuff,bot?20:11,bot?(k==='red'?r.trim:r.shell):skin,r.ink)
 limb(g,cuff,hand,bot?16:11,bot?r.trim:skin,r.ink)
 g.save();g.translate(...hand);g.rotate(a*.34)
 piece(g,k,r.hand,...r.fist)
 g.restore()
}
function torso(g,k){
 const r=rig[k]
 g.save();g.translate(-r.hip[0],-r.hip[1]);piece(g,k,r.torso)
 // Fill areas previously covered by the trailing arm using matching costume colors.
 if(k==='blue'){
  let wing=g.createLinearGradient(152,230,210,258);wing.addColorStop(0,'#072b91');wing.addColorStop(.4,'#0952e8');wing.addColorStop(1,'#001559')
  g.strokeStyle='#101032';g.lineWidth=4;g.fillStyle=wing
  let path=new Path2D('M140 271 Q171 208 217 213 L230 239 Q206 255 158 273 Q141 279 140 271 Z');g.fill(path);g.stroke(path)
 }else if(k==='cat'){
  g.fillStyle='#dac0f8';let locks=new Path2D('M173 233 Q192 224 220 213 L255 201 L273 233 Q247 244 202 267 Q175 276 173 243 Z')
  g.fill(locks);g.fillStyle='#b093dd';g.fill(new Path2D('M173 238 Q239 223 261 204 Q255 235 195 253 Q179 259 173 238'))
  g.strokeStyle='#503960';g.lineWidth=3;g.stroke(new Path2D('M173 242 Q174 275 209 260 L239 243'))
 }else if(k==='fox'){
  g.fillStyle='#fff3f7';g.fill(new Path2D('M194 245 L223 218 L258 222 L246 263 L219 291 L186 264 Z'))
  g.fillStyle='#f3d6de';g.fill(new Path2D('M171 240 Q225 249 217 276 Q235 264 250 240 Q226 253 209 235 Z'))
  g.strokeStyle='#652a34';g.lineWidth=3;g.stroke(new Path2D('M155 233 Q197 230 215 268 Q231 260 240 244'))
 }
 g.restore()
}
function makeStride(k,n){
 const r=rig[k],p=n/steps,opposite=(p+.5)%1
 let h=r.clearance+10*Math.cos(2*TAU*(p+.06))
 const art=strideBuffer??=document.createElement("canvas");if(art.width!==500)art.width=art.height=500
 const g=art.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,500,500);g.translate(250,475-h)
 legs(g,k,opposite,h,true)
 arms(g,k,opposite,true)
 legs(g,k,p,h,false)
 torso(g,k)
 arms(g,k,p,false)
 const out=document.createElement('canvas');out.width=out.height=336
 const q=out.getContext('2d');q.scale(336/500,336/500)
 for(let j=0;j<8;j++)q.drawImage(art,4.4*Math.cos(j*TAU/8),4.4*Math.sin(j*TAU/8))
 q.globalCompositeOperation='source-in';q.fillStyle='#fff';q.fillRect(0,0,500,500)
 q.globalCompositeOperation='source-over';q.drawImage(art,0,0)
 return out
}
function runPose(k,d){
 const n=Math.floor(d/160*steps)%steps,scale=rig[k].scale
 const id=k+n;if(!gaitFrames.has(id))gaitFrames.set(id,makeStride(k,n))
 c.drawImage(gaitFrames.get(id),-250*scale,-475*scale,500*scale,500*scale)
}
// All coordinates are relative to the actual surface crossed by the runner.
function finishLine(x,y,t,world){
 if(x>1400||x< -200)return
 c.save()
 c.translate(x,y);c.scale(-1,1)
 c.lineJoin='round'
 c.lineCap='round'
 const ink='#19142f',accent=world?'#fd4787':'#24caff',light=world?'#ffd5e1':'#beffff'
 function shape(vertices,fill,edge,thickness=1){
  c.beginPath()
  for(const [px,py] of vertices)c.lineTo(px,py)
  c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.lineWidth=thickness;c.strokeStyle=edge;c.stroke()}
 }
 function band(x0,y0,x1,y1,...colors){
  const grad=c.createLinearGradient(x0,y0,x1,y1)
  colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v))
  return grad
 }
 const gold=band(67,0,83,0,'#d66c12','#fff19a','#fffce6','#ffc22d','#c8580d')
 // Perspective crosswalk on the upper rail and two checker rows facing the camera.
 const deck=[[-62,-19],[62,-19],[82,15],[-82,15]]
 shape([[-82,15],[82,15],[82,39],[77,44],[-77,44],[-82,39]],ink,'#fff',5)
 shape([[-81,15],[81,15],[81,41],[-81,41]],ink,ink,2)
 for(let j=0;j<2;j++){
  c.fillStyle='#fff'
  for(let i=j;i<14;i+=2)c.fillRect(-79+i*158/14,17+j*11,158/14,11)
 }
 shape(deck,'#101129',ink,6)
 for(let j=0;j<7;j++){
  const u=(j-3)/3.5
  shape([[(u-.084)*62,-18],[(u+.084)*62,-18],[(u+.084)*82,14],[(u-.084)*82,14]],'#fff')
 }
 shape(deck,null,'#ffdb69',2.5)
 c.fillStyle=accent;c.fillRect(-79,13,158,3)
 c.fillStyle=light;c.fillRect(-76,40,152,2)
 // Gilded pole stands just beyond the stripe so its flag remains visible at rest.
 shape([[68,-166],[82,-166],[82,-7],[68,-7]],gold,'#fff',7)
 shape([[68,-166],[82,-166],[82,-7],[68,-7]],gold,ink,3)
 shape([[65,-25],[85,-25],[87,-12],[94,-7],[94,0],[56,0],[56,-7],[63,-12]],gold,ink,3)
 shape([[63,-15],[87,-15],[87,-8],[63,-8]],accent,ink,2)
 // Tessellate the cloth along a shared wave so the squares always meet.
 const pt=(u,v)=>[81+93*u-3*v*u, -149+61*v+u*(6*Math.sin(7*u-4.1*t+.48*v)+2*Math.sin(12*u-6*t))+2*u]
 function patch(a,b,y0,y1,n){
  let pts=[]
  for(let i=0;i<=n;i++)pts.push(pt(a+(b-a)*i/n,y0))
  for(let i=n;i>=0;i--)pts.push(pt(a+(b-a)*i/n,y1))
  return pts
 }
 const hem=patch(0,1,0,1,24)
 shape(hem,'#151426','#fff',8)
 for(let row=0;row<4;row++)for(let col=row%2;col<6;col+=2){
  shape(patch(col/6,(col+1)/6,row/4,(row+1)/4,4),'#fff')
 }
 shape(hem,band(81,0,174,0,'#19063948','#ffffff10','#34147432','#ffffff26','#1a073826'),ink,3.3)
 for(let h of [-146,-91]){
  c.beginPath();c.roundRect(64,h-5,22,10,4);c.fillStyle=gold;c.fill();c.strokeStyle=ink;c.lineWidth=2.6;c.stroke()
 }
 glow(75,-170,51+4*Math.sin(3*t),'#ffe768c2')
 sprite('star',75,-145,48)
 for(let j=0;j<3;j++){
  const a=t*2.8+j*2.13
  spark(75+Math.cos(a)*33,-169+Math.sin(a)*17,4+2*Math.sin(2*a),'#fffbe4')
 }
 c.restore()
}
// The outline follows the enamel rim, separating the two original feather fans.
let emblemParts
function wingedBadge(h,angle){
 if(!angle){sprite('logo',0,h*.5,h);return}
 const k=h/1024
 if(!emblemParts){
  const left='M0 0 H308 V291 C141 390 94 635 240 806 L220 840 H0Z'
  const center='M306 0 H1230 V290 C1399 386 1449 635 1298 806 L1316 838 V1024 H220 V838 L238 806 C87 635 137 386 306 290Z'
  emblemParts=[new Path2D(left),new Path2D(center)]
 }
 c.save();c.scale(k,k);c.translate(-768,-512)
 for(let side of [1,-1]){
  c.save()
  if(side<0){c.translate(1536,0);c.scale(-1,1)}
  c.translate(267,540);c.rotate(angle);c.translate(-230,-540)
  c.clip(emblemParts[0])
  if(side<0){c.translate(1536,0);c.scale(-1,1)}
  c.drawImage(im.logo,0,0);c.restore()
 }
 c.clip(emblemParts[1]);c.drawImage(im.logo,0,0);c.restore()
}
function guidePose(t,left,floorY,evade){
 const enter=smooth(t/1.55),beat=Math.max(t-2.2,0)%7.2
 const pass=smooth((beat-4.18)/1.38)*(1-smooth((beat-5.9)/1.3))
 const outside=Math.max(pass,evade)
 let x=786+enter*(194+32*Math.sin(2.15*t)+342*outside)
 let y=241-74*enter+11*Math.sin(t*3.4)+23*Math.sin(pi*enter)+31*outside
 // Approach the stripe from ahead, then travel in world space with the end of the track.
 const settle=1-smooth((left-625)/440)
 x+=(X+left-x)*settle
 y+=(floorY-265-y)*settle
 return {x,y,settle,h:(88+33*settle)*smooth(t/.5)}
}
function guide(landing){
 const t=landing?movie-9.98:s.age+s.entryTime
 const left=s.target-s.d,yEnd=s.roads.at(-1).y
 const {x,y,settle,h}=guidePose(t,left,yEnd,s.evade)
 if(h<1||x>1480)return
 c.save();c.translate(x,y)
 const fly=1-settle
 if(fly>0){
  for(let j=1;j<=16;j++){
   const q=(t*1.4+j/16)%1
   const dx=-h*.49-149*q,dy=6+19*Math.sin(t*4+q*5)*q+7*Math.sin(54*j)
   c.globalAlpha=(1-q)*fly
   if(j%3===2)spark(dx,dy,7,'#fffde3');else circle(dx,dy,2.9,j%2?'#ffdb60':'#fff')
  }
 }
 c.globalAlpha=1
 glow(0,0,h*1.13,'#ffe662ae')
 c.rotate(.061*Math.sin(3.4*t)*fly)
 c.imageSmoothingQuality='high'
 wingedBadge(h,fly*(.05+.19*Math.sin(13*t)))
 for(let j=0;j<3;j++){
  const a=t*2.45+j*2.09
  spark(Math.sin(a)*h*.77,Math.cos(a)*h*.46,4+3*Math.sin(t*5+2*j),'#fffdec')
 }
 c.restore()
}
function finishStride(t){return 135*(1-Math.pow(1-clamp(t/.83),2))}
const pickupTime=.54
function goalBadge(t,g,y){
 const u=clamp(t/pickupTime),k=smooth(u)
 return {x:X+(finishStride(t)+19)*k+31*Math.sin(pi*u),
  y:g-265+(y-110-g+265)*k-25*Math.sin(pi*u),
  h:121*(1-smooth((u-.1)/.9)),a:.55*Math.sin(pi*u)-u*.34}
}
function claimBadge(){
 const t=s.arrived,g=s.roads.at(-1).y
 const {x,y,h,a}=goalBadge(t,g,s.y)
 if(t<pickupTime){
  c.save();c.translate(x,y);c.rotate(a);glow(0,0,h*1.32,'#fff16ac2')
  if(h>1)wingedBadge(h,.18*Math.sin(t*24))
  for(let i=0;i<8;i++)spark(h*.82*Math.cos(t*13+i*pi/4),h*.6*Math.sin(t*13+i*pi/4),5,'#fffde5')
  c.restore()
 }else{
  const q=clamp((t-pickupTime)/.41)
  if(q===1)return
  c.save();c.translate(X+finishStride(t)+19,g-110);c.globalAlpha=1-q
  glow(0,0,93,'#fff397');c.strokeStyle='#fff9ba';c.lineWidth=6*(1-q)
  c.beginPath();c.arc(0,0,13+100*q,0,TAU);c.stroke()
  for(let j=0;j<9;j++){let a=j*TAU/9+q*.3;spark((19+135*q)*Math.cos(a),(19+104*q)*Math.sin(a),22*(1-q),'#ffffb9')}
  c.restore()
 }
}
function crossLine(){
 s.d=s.target;s.score+=1000;s.arrived=.001;s.endY=s.y;s.landing=null;s.power=s.jumps=s.vy=0
 s.txt='抵達終點！  +1000';s.toast=2.1
 best()
 ;[523,659,784,1047].forEach((f,i)=>tone(f,.36,.11*i))
 burst(X,s.roads.at(-1).y-95,'#ffe068',25)
}
function celebrate(dt){
 s.arrived+=dt
 const t=s.arrived,g=s.roads.at(-1).y
 s.y=s.endY+(g-s.endY)*smooth(t/.37)
 if(t>.37){s.on=s.roads.length-1;s.y=g}
 if(t-dt<pickupTime&&t>=pickupTime){
  burst(X+finishStride(t)+19,g-110,'#fff185',23)
  tone(1318,.33);tone(1568,.36,.08)
 }
 if(t>=1.96)show('end')
}
function confetti(t,y){
 if(!t)return
 c.save()
 for(let i=0;i<78;i++){
  const p=t-.036*(i%11)
  if(p<0)continue
  const angle=i*2.39996,speed=185+148*Math.sin(i*207)
  const x=X+45+Math.cos(angle)*speed*p,dy=y-115-(320+172*Math.sin(angle))*p+289*p*p
  if(dy>y+90)continue
  c.save();c.translate(x,dy);c.rotate(8*p+i)
  c.fillStyle=['#ffdd29','#ff4286','#60eeff','#fffcef'][i%4];c.fillRect(-4,-6,8*Math.cos(p*9+i),13);c.restore()
 }
 c.restore()
}
function game(landing=false){
 c.save()
 const shake=s.phase==='pulse'&&['play','quakeDemo'].includes(screen)?applyPulseCamera(s.timer):null
 offsetHUD(shake)
 if(s.phase==='slap'||s.phase==='cross'){
  const focus=s.phase==='slap'?1-smooth((s.timer-.04)/.16):smooth((s.timer-.6)/.44)
  c.translate(880-124*focus,s.floor-146);c.scale(1+.46*focus,1+.46*focus);c.translate(-880,146-s.floor)
 }
 scene(world,s.d)
 const dashTime=DASH_SECONDS-s.power
 const shift=s.power>0?124*smooth(dashTime/.73)*(1-smooth((dashTime-4.02)/.48)):0
 const finishOffset=205*(1-smooth((s.target-s.d)/850))+shift
 c.translate(finishOffset,0)
 if(s.phase){sprite(world?"cakeBridge":"spaceBridge",600,s.floor+252,272,1230)}else for(let a of s.roads){let x=X+a.x-s.d
 if(x+finishOffset>1200||x+a.w+finishOffset<0)continue
 sprite(world?'cakeBridge':'spaceBridge',x+a.w/2,a.y+252,272,a.w)
 if(a===s.roads.at(-1))finishLine(X+s.target-s.d,a.y,s.age,world)
 }
 if(!s.phase&&!s.arrived)drawBats()
 if(!s.phase)for(let a of s.stars){let x=a.x-s.d+X;if(!a.got&&x+finishOffset>-40&&x+finishOffset<1250){glow(x,a.y,48,'#fff7ab');sprite('star',x,a.y+25+Math.sin(clock*5+a.x)*3,54)}}
 if(!s.arrived){c.save();c.translate(-shift,0);guide(landing);c.restore()}
 let t=s.age,fly=s.power>0
 if(s.phase){
  c.fillStyle='rgba(12,3,46,'+darkness()+')';c.fillRect(0,0,1200,675)
  if(shake)quakeDust(s.timer,s.floor)
  battleDraw()
 }
 else{
 const runout=finishStride(s.arrived)
 c.save();c.translate(X+runout,s.y)
 if(s.on>=0){c.fillStyle='#220c6459';c.beginPath();c.ellipse(0,0,66,10,0,0,TAU);c.fill();}
 const protectedY=fly?-84:-88
 shield(0,0,fly?166:175)
 if(fly){
  if(window.RiftWings)window.RiftWings.draw(people.indexOf(hero),0,protectedY,dashTime)
  else sprite(hero==='blue'?'ascend':hero,0,0,194)
 }else if(s.landing){
  const a=s.landing,k=smooth(1-(a.end-s.d)/Math.max(1,a.drop))
  glow(0,-86,a.rescue?146:123-62*k,a.rescue?'#fff0aece':'#c2fcff8a')
  if(a.rescue){
   const rise=smooth((s.d-a.start)/Math.max(1,a.end-a.start))<.43
   pose(hero+'Run',rise?3:4,0,0,177)
   for(let i=0;i<7;i++)spark(71*Math.sin(i*5),-155+((s.age*220+i*37)%174),7,'#fff5a0')
  }else if(window.RiftWings&&k<.54)window.RiftWings.land(people.indexOf(hero),0,-85,k)
  else pose(hero+'Run',4,0,0,184-14*k)
 }else if(s.arrived>.77)runPose(hero,24)
 else if(s.on>=0)runPose(hero,s.d+runout);else pose(hero+'Run',s.vy<0?3:4,0,0,s.vy<0?191:158)
 shield(0,0,fly?166:175,true)

 if(flash>0&&!fly){let r=200-flash*240;c.strokeStyle='#caffff';c.lineWidth=flash*18;c.beginPath();c.arc(0,-96,r,0,TAU);c.stroke();glow(0,-96,215,'rgba(255,255,255,'+flash+')')}
 c.restore()
 }
 for(let p of fx)spark(p.x,p.y,p.life*25,p.col)
 if(s.starPops?.length){
  c.save();c.font='900 29px system-ui';c.lineWidth=5;c.lineJoin='round';c.textAlign='center'
  for(const pop of s.starPops){
   const u=(s.age-pop.when)/.58,py=pop.y-39-63*u,px=pop.x+22-115*u
   c.globalAlpha=1-smooth((u-.56)/.44)
   c.strokeStyle='#422567';c.fillStyle='#fff699'
   c.strokeText('+25',px,py);c.fillText('+25',px,py)
  }
  c.restore()
 }
 if(s.arrived){
  claimBadge()
 }
 if(s.arrived>=pickupTime){
  confetti(s.arrived-pickupTime,s.roads.at(-1).y)
  c.save();c.font='900 32px "Microsoft JhengHei",sans-serif';c.textAlign='left';c.lineJoin='round'
  c.lineWidth=8;c.strokeStyle='#42104c';c.fillStyle='#ffe343'
  const y=s.roads.at(-1).y-220-30*smooth((s.arrived-pickupTime)/.65)
  c.strokeText('+1000',X+116,y);c.fillText('+1000',X+116,y)
  c.restore()
 }
 c.restore()
 if(landing)return
 c.save()
 if(shake)c.translate(shake.hx,shake.hy)
 c.fillStyle='#251451de';c.beginPath();c.roundRect(50,32,269,47,24);c.fill()
 sprite('star',59,88,69)
 if(fly){
  c.fillStyle='#57457c';c.beginPath();c.roundRect(93,43,208,25,12);c.fill()
  const len=208*s.power/DASH_SECONDS
  const fuel=c.createLinearGradient(93,0,301,0)
  fuel.addColorStop(0,'#ff9344');fuel.addColorStop(.65,'#ffdf32');fuel.addColorStop(1,'#fff7ac')
  c.fillStyle=fuel;c.beginPath();c.roundRect(93,43,len,25,Math.min(12,len/2));c.fill()
  for(let j=1;j<6;j++){c.fillStyle='#38264f77';c.fillRect(92+208*j/6,43,3,25)}
 }else for(let i=0;i<STARS_TO_DASH;i++){
  const x=106+i*38
  c.beginPath();c.arc(x,55,14,0,TAU);c.fillStyle=i<s.charge?'#ffbe14':'#554976';c.fill()
  c.lineWidth=3.1;c.strokeStyle=i<s.charge?'#ffe68b':'#fffaff';c.stroke()
  if(i<s.charge)sprite('star',x,71,32)
 }
 c.restore()
}
function frame(ms){
 let dt=Math.min(.06,(ms-prev)/1000);prev=ms;clock+=dt
 if(screen==='play'){
 for(let n=dt;n>0&&screen==='play';n-=1/120) step(Math.min(n,1/120))
 if(screen==='play')hud()
 }
 musicTick()
 if(screen==='splash'||screen==='shrink')doorFrame(dt);else if(screen==='home'||screen==='help'||screen==='soundRoom')bedroomFrame(dt);else if(screen==='intro')movieFrame(dt);else if(screen==='quakeDemo')demoFrame(dt);else if(screen!=='film')game()
 requestAnimationFrame(frame)
}
async function boot(){
 await Promise.all(Object.keys(bounds).map(async k=>{let a=im[k]=new Image();let src=window.RIFT_DATA?.[k];if(src){let raw=atob(src.split(',')[1]),data=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);a.src=URL.createObjectURL(new Blob([data],{type:'image/'+(bounds[k].ext||'png')}))}else a.src='assets/'+k+'.'+(bounds[k].ext||'png');await a.decode()}))
 window.RiftWings?.init(c,im)
 ;['space','cake'].forEach((k,i)=>{let a=bgCache[i]=document.createElement('canvas');a.width=1600;a.height=900;let g=a.getContext('2d');g.filter='blur(2.5px)';g.drawImage(im[k],-8,-8,1616,916);g.filter='none';g.fillStyle=i?'#fff1e838':'#dfefff22';g.fillRect(0,0,1600,900)})
 c.setTransform(1.6,0,0,1.6,0,0)
 if(entryRequested)enterRoomNow()
 else if(canFilm())beginFilm('opening')
 else show('splash')
 requestAnimationFrame(frame)
}
boot().catch(err=>{ui.textContent=err.message})
})()
