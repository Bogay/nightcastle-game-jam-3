const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'..')
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
const ctx=new Proxy({},{get:()=>()=>ctx})
const cache={queenFilm:{play(){return Promise.resolve()},pause(){}}}
const element=id=>cache[id]??={getContext:()=>ctx}
const document={hidden:false,createElement:()=>element('box'),getElementById:element,querySelector:element}
const env={console,assert,document,localStorage:{},window:{RIFT_BOUNDS:JSON.parse(read('bounds.json'))},Path2D:class{},requestAnimationFrame:()=>{}}
vm.runInNewContext(read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]+`
for(let k in bounds)im[k]={src:k}
assert.equal(bounds.logo.ext,'webp')
for(let fps of [24,30,60,120]){
 let ms=prev,advance=seconds=>{for(let i=0;i<Math.ceil(seconds*fps);i++)frame(ms+=1000/fps)}
 show('splash');advance(1.2);assert.equal(screen,'splash')
 document.onclick({target:{closest:()=>null}});assert.equal(screen,'shrink')
 advance(.41);action('enter');assert(titleTime>=.4,'repeat touch must not restart the tween')
 advance(.5);assert.equal(screen,'home')
 advance(1.1);action('cat');assert.equal(world,1);assert.equal(roomWait,6)
 advance(.4);action('hold');advance(6.4);assert.equal(screen,'home')
 action('splash');assert.equal(screen,'film');assert.equal($('queenFilm').src,'assets/opening.mp4')
 action('leaveFilm');document.onclick({target:{closest:()=>({})}});assert.equal(screen,'splash')
 window.onkeydown({code:'Enter',preventDefault(){}})
 advance(7);assert.equal(screen,'intro');assert(movie<.3)
 advance(5.05);assert(still);assert.equal(screen,'intro')
 advance(7.29);assert.equal(screen,'play')
 assert.equal(s.entryTime,2.12);assert.equal(world,1);assert.equal(hero,'cat')
 assert.equal(still,null)
 const a=guidePose(2.12,1600,451,0),b=guidePose(7.93,1600,451,0),d=guidePose(10.4,1600,451,0)
 assert(a.x>900&&a.x<1080&&b.x>1268&&d.x<1120)
 const stop=guidePose(8,0,451,0)
 assert.deepEqual(stop,guidePose(10.5,0,451,0));assert.equal(stop.x,X);assert.equal(stop.y,186)
 for(let i=0;i<2;i++){
  const chosen=i?'cat':'blue'
  action('home');action(chosen);action('dream');action('skip')
  assert.equal(hero,chosen);assert.equal(world,i);assert.equal(level,1);assert.equal(s.arrived,0)
  let end=s.roads.at(-1)
  Object.assign(s,{won:true,d:s.target-.8,y:end.y-60,stall:0,on:-1,power:1.7,cleared:s.roads.length-1,score:200})
  advance(.14);assert(s.arrived>0);assert.equal(screen,'play')
  assert.equal(s.score,1200);assert.equal(s.d,s.target)
  let at=s.arrived;action('pause');advance(1);assert.equal(at,s.arrived)
  action('play');action('jump');assert.equal(s.vy,0);advance(.6);assert.equal(s.y,end.y)
  advance(1.4);assert.equal(screen,'end');assert.equal(s.score,1200)
  action('next');assert(!s.arrived);assert.equal(screen,'play');assert.equal(s.score,0)
  assert.equal(level,2);assert.equal(hero,chosen);assert.equal(world,i)
 }
 console.log('PASS: '+fps+' fps, title, one-touch auto demo, opt-in hold, cracks, guide, both finish lines and next level')
}
Math.random=()=>.08
level=1;start();s.bats=[]
s.on=s.last=s.cleared=s.dodges=1
s.d=s.roads[1].end-45;s.y=s.roads[1].y;s.stall=0
for(let n=0;n<250&&s.lives===3;n++)step(1/120)
assert.equal(screen,'play');assert.equal(s.lives,2);assert(s.landing&&!s.death)
assert.equal(s.cleared,1);assert.equal(s.score,25)
console.log('PASS: missing the landing awards no points for the gap')
})()`,env)
