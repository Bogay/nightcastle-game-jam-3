'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')

// Load the shipped flight and drawing routines without starting the browser game.
const filename=path.join(__dirname,'..','run.js')
const source=fs.readFileSync(filename,'utf8')
const from=source.indexOf('function initRicochet()')
const to=source.indexOf('const pulseReducedMotion',from)
assert(from>=0&&to>from,'Cannot locate ricochet functions in run.js')

const noop=()=>{},clamp=u=>Math.min(1,Math.max(0,u)),smooth=u=>(u=clamp(u))*u*(3-2*u)
let seed=20071,draws=0
const randomMath=Object.create(Math)
randomMath.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const game={
 Math:randomMath,pi:Math.PI,TAU:2*Math.PI,clamp,smooth,
 c:new Proxy({},{get:()=>noop}),tone:noop,burst:noop,glow:noop,spark:noop,sprite:noop,
 phase(key){game.s.phase=key},
 bat(x,y,h,a,mark,mode){
  assert(x===0&&y===h/2&&h>=161&&h<=234&&a===0&&mark&&mode==='hit')
  draws++
 }
}
vm.runInNewContext(source.slice(from,to),game,{filename,lineOffset:source.slice(0,from).split('\n').length-1})
const {initRicochet,stepRicochet,ricochetPose,drawRicochet}=game
for(const fn of [initRicochet,stepRicochet,ricochetPose,drawRicochet])assert.equal(typeof fn,'function')

const times={3:[],4:[]},near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
// Opaque boundary samples of the bat's hammer, ears, wings and feet.
const outline=[[17,471],[17,438],[18,431],[19,425],[41,373],[81,339],[427,146],[978,172],
 [1010,211],[1234,737],[1235,742],[1235,743],[1231,750],[869,1017],[465,1087],[44,853],[40,846]]
function point(p,[x,y]){
 const cos=Math.cos(p.a)*p.h/945,sin=Math.sin(p.a)*p.h/945
 return [p.x+((x-627)*cos-(y-617.5)*sin)*p.sx,p.y+((x-627)*sin+(y-617.5)*cos)*p.sy]
}
let minY=Infinity,minLeftY=Infinity
for(const floor of [409,434,451,464,465,471,492]){
 for(let round=0;round<80;round++){
  const s=game.s={floor,age:0,phase:'slap'}
  initRicochet()
  const r=s.ricochet,legs=r.path
  assert([4,5].includes(legs.length))
  assert.equal(legs[0].end,38)
  for(let i=0;i<legs.length-1;i++){
   const leg=legs[i],side=i%2===0?1:-1
   assert.equal(leg.side,side)
   for(let frame=leg.end;frame<=leg.end+7;frame++){
    const p=ricochetPose(r,frame)
    const [x,y]=point(p,side===1?[1236,742]:[17,432])
    near(x,side===1?1200:0);near(y,leg.edgeY)
    assert(outline.some(pt=>Math.abs(point(p,pt)[0]-x)<.5))
   }
  }
  for(let frame=0;frame<=legs.at(-1).end;frame++){
   const p=ricochetPose(r,frame)
   if(frame<=12){near(p.x,945);near(p.y+p.h/2,floor-19);near(p.h,234);near(p.a,0)}
   for(const pt of outline){
    const [x,y]=point(p,pt)
    minY=Math.min(y,minY)
    if(x<234)minLeftY=Math.min(y,minLeftY)
    assert(x>=0&&x<=1200&&y>=80&&y<675)
   }
  }
  const land=ricochetPose(r,legs.at(-1).end)
  near(land.a,Math.PI/2);near(land.h,161);near(land.x,r.downX);near(land.y+land.h/2,floor)
  let duration=0
  const fps=[30,60,90,120,144][round%5]
  while(s.phase==='slap'&&duration<4){
   if(round<5)drawRicochet()
   s.age+=1/fps;duration+=1/fps;stepRicochet(1/fps)
  }
  assert.equal(s.phase,'down');assert.equal(r.hits,legs.length-1)
  assert.equal(s.downX,r.downX);assert(s.downX>=716&&s.downX<=866)
  near(r.frame,legs.at(-1).end);assert(Math.abs(duration-r.frame/120)<1/fps+1e-7)
  times[r.hits].push(r.frame/120)
 }
}
for(const [hits,durations] of Object.entries(times)){
 assert(durations.length>100)
 console.log(hits+' hits',durations.length+' runs',Math.min(...durations).toFixed(3)+'-'+Math.max(...durations).toFixed(3)+' s')
}
assert(draws>0)
console.log('Min bat bounds Y',minY.toFixed(1),'left of 234',minLeftY.toFixed(1),'bat draws',draws)
