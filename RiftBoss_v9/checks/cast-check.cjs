'use strict'
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const bounds=JSON.parse(read('bounds.json'))
const c=new Proxy({globalAlpha:1,canvas:{}},{get:(t,k)=>t[k]??(()=>c)})
const el={style:{},getContext:()=>c}
const env={assert,console,window:{RIFT_BOUNDS:bounds},localStorage:{},Path2D:class {},
 document:{createElement:()=>el,getElementById:()=>el,querySelector:()=>el}}
const src=['throw-arm.js','projectile.js','vortex.js','run.js'].map(read).join('\n;\n').split('boot().catch')[0]
vm.runInNewContext(src+'\n;('+check.toString()+')()\n})()',env)
function check(){
 for(const k of Object.keys(bounds)) im[k]={src:k}
 const draw=window.RiftThrows.draw
 let last
 window.RiftThrows.draw=function(...args){last=args.slice(1,5);draw(...args)}
 // Sample the locations passed to the renderer.
 function checkFlight(q,g,late,path){
  const first=path[0],last=path.at(-1)
  const u=p=>(first.x-p.x)/(first.x-X)
  const at=path.findIndex(p=>p.x<=X+1e-6)
  assert(at>0&&at<path.length-1,'projectile should continue left past the player')
  const a=path[at-1],b=path[at]
  const crossing=a.y+(b.y-a.y)*(a.x-X)/(a.x-b.x)
  if(q===2){
   assert(Math.abs(crossing-g+49)<.01,'ice lane changed')
  }else if(q===3){
   assert(Math.abs(b.t-.58/s.threat)<1e-6,'fireball arrival timing')
   const arc=path.filter(p=>u(p)<=1)
   assert(first.y-Math.min(...arc.map(p=>p.y))>=52,'fireball did not rise far enough')
   assert(Math.abs(crossing-g+49)<1,'fireball missed the intended lane')
   const mid=arc.find(p=>u(p)>=.5),height=p=>first.y+(crossing-first.y)*u(p)-p.y
   const lift=height(mid)/(u(mid)*(1-u(mid)))
   for(const p of arc)assert(Math.abs(height(p)-lift*u(p)*(1-u(p)))<1,'fireball path is not parabolic')
   assert(u(last)<=1.05+1e-6&&u(last)+1/120>=1.05-1e-6,'fireball should exit at 105% of the flight to the player')
  }else{
   const heights=path.slice(0,at).map(p=>p.y),target=late?g-38:g-258
   assert(Math.abs(crossing-target)<1,'bat crossed in the wrong lane')
   const firstTurn=late?Math.min(...heights):Math.max(...heights)
   assert(Math.abs(firstTurn-(late?g-258:g-38))<4,'bat missed its first rebound')
   assert(late?firstTurn<first.y-18:firstTurn>first.y+18,'bat did not travel diagonally from the hand')
   const incoming=b.y-a.y,outgoing=path[at+1].y-b.y
   assert(incoming*outgoing<0&&Math.abs(incoming+outgoing)<1e-6,'bat should reflect at the player without losing speed')
   assert(late?last.y<target-5:last.y>target+5,'bat did not rebound again after crossing the player')
   assert(Math.abs(b.t-.58/s.threat)<1e-6,'bat arrival timing')
  }
 }
 let count=0
 for(const n of [3,4,5,6,7,8,9,10,19,20,21,22,98,99,100]){
  for(const late of [false,true]){
   for(const tap of ['early','release','none']){
    level=n;start()
    s.seen=true;s.dodges=+late;s.stall=0
    const e=s.events[+late];s.y=s.roads[e.index].y;beginDuel(e)
    const q=queenTier(n),g=s.floor
    assert.equal(q,[2,3,4][(n-3)%3])
    if(tap==='early')battleTap()
    const dt=1/120,highBat=q===4&&!late
    const batHint=late?'蝙蝠飛低，跳起來！':'蝙蝠飛高，別跳！'
    let steps=0
    while(s.phase==='ready'&&++steps<300){
     if(readyElapsed()>=0){
      if(q===4)assert.equal(battleText(),batHint)
      if(q===3)assert.equal(battleText(),readyElapsed()<.76/s.threat?'小心火球！':'跳過火球！')
     }
     battleDraw()
     battle(dt)
    }
    assert.equal(s.phase,'throw')
    const p=castPose(q,0,1,s.age)
    assert(Math.hypot(p.px-s.bolt.x,p.py-s.bolt.y)<.001,'launch is hand-anchored')
    assert.equal(last[0],q)
    assert(Math.hypot(last[1]-p.px,last[2]-p.py)<2,'continuity from final ready frame')
    const pivot=s.bossX
    assert.equal(pivot,962)
    if(tap==='release')battleTap()
    const shotDt=q>=3 ? .58/s.threat/120 : dt,path=[]
    let old=s.bx
    while(s.phase==='throw'&&++steps<600){
     if(q===4)assert.equal(battleText(),batHint)
     if(q===3)assert.equal(battleText(),'跳過火球！')
     battleDraw()
     assert.equal(last[0],q)
     assert.equal(s.bossX,pivot)
     assert.equal(last[1],s.bx)
     assert.equal(last[2],s.bolt.y)
     if(q===2&&Math.abs(s.bx-X)<48)assert(Math.abs(last[2]-g+49)<.01)
     path.push({x:s.bx,y:last[2],t:s.timer})
     battle(shotDt)
     if(s.phase==='throw')assert(s.bx<old,'attack moves left')
     old=s.bx
    }
    const hit=highBat?tap!=='none':tap==='none'
    if(hit){
     assert.equal(s.lives,2);assert(!s.death&&s.inv>0)
     assert.equal(screen,'play');assert.equal(s.phase,'ready');assert.equal(s.dodges,+late)
     assert.equal(s.bolt,null);assert.equal(s.throwStart,null)
    }
    else{
     assert.equal(s.lives,3);assert.equal(s.phase,'stun');assert.equal(s.bolt,null)
     checkFlight(q,g,late,path)
    }
    count++
   }
  }
 }
 console.log('PASS:',count,'throws: hand alignment, ice lane, fire arc, bat rebounds, warnings, hits and dodges through maximum difficulty')
}
