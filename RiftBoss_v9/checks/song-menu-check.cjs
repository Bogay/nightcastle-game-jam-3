'use strict'
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
const ctx=new Proxy({},{get:()=>()=>ctx})
const nodes={},element=id=>nodes[id]??={style:{},getContext:()=>ctx}
const inputs=[],env={console,assert,inputs,localStorage:{},Path2D:class{},
 window:{RIFT_BOUNDS:JSON.parse(read('bounds.json'))},
 document:{hidden:false,getElementById:element,querySelector:element,createElement(type){
  if(type==='input')return {click(){inputs.push(this)}}
  return element(type)
 }}}
const source=read('music.js')+'\n;'+read('vortex.js')+'\n;'+read('run.js').split('boot().catch')[0]
vm.runInNewContext(source+'\n;('+check.toString()+')()\n})()',env)

function check(){
 for(const key in bounds)im[key]={src:key}
 const choose=(key,expected)=>{
  assert(ui.innerHTML.includes('data-key="'+key+'"'),'missing '+key+' in '+screen)
  action(key);assert.equal(screen,expected)
 }
 const keys=['stage3a.mp3','stage3b.mp3','change.mp3']
 const links=['I6YUJ6KgjLje1psP','V2uySb1uLJYFJTe6','QQkJ4jAJrgtKmy1U']
 const removed=['arena','practice','trial','trial4','trial5','songTrial','watchNext','film','space','cake']
 const noShortcuts=()=>{
  const was=screen,before=s,stage=level,player=hero,place=world
  for(const key of removed){
   assert(!ui.innerHTML.includes('data-key="'+key+'"'),'unexpected shortcut '+key)
   action(key)
   assert.equal(screen,was,'stale button opened '+key)
   assert.equal(s,before);assert.equal(level,stage);assert.equal(hero,player);assert.equal(world,place)
  }
 }
 assert.deepEqual(people,['blue','red','fox','cat'])
 assert.deepEqual(names,['星翼','赤焰','小雪','鈴鈴'])
 assert.deepEqual(themes,['星河基地','草莓蛋糕城'])
 for(const [player,i] of [['blue',0],['fox',1],['red',0],['cat',1]]){
  show('home')
  choose(player,'home')
  assert.equal(world,i);assert.equal(hero,player)
  const preview=ui.innerHTML.match(/<div id="dest"[^>]*>(.*?)<\/div>/)?.[1]
  assert(preview&&preview.includes(themes[i]))
  assert(preview.includes('src="'+(i?'cake':'space')+'"'))
  assert(!preview.includes('<button'),'destination preview must be read-only')
  noShortcuts()
  choose('soundRoom','soundRoom')
  noShortcuts()
  for(let n=0;n<keys.length;n++){
   assert(ui.innerHTML.includes('https://suno.com/s/'+links[n]))
   choose('pick'+n,'soundRoom')
   const file=inputs.pop()
   assert.equal(file.type,'file');assert(file.accept.includes('audio/'))
   const name='Test <audio> '+i+'_'+n+'.mp3'
   file.files=[{name}];file.onchange()
   assert.equal(window.RiftMusic.name(keys[n]),name)
   assert.equal($('songName'+n).textContent,name)
   assert(!ui.innerHTML.includes(name),'file name must only be rendered as text')
  }
  if(i)window.onkeydown({code:'Escape'});else choose('home','home')
  assert.equal(screen,'home');assert.equal(world,i);assert.equal(hero,player)
  choose('dream','intro');choose('skip','play')
  for(let stage=1;stage<=8;stage++){
   assert.equal(level,stage);assert.equal(world,i);assert.equal(hero,player)
   assert.equal(s.d,0);assert.equal(s.lives,3);assert.equal(s.score,0);assert(!s.practice)
   assert.equal(s.phase,'');assert($('distance').textContent.includes(themes[i]))
   const session=s
   noShortcuts()
   for(const oldKey of ['next','pick0','pick1','pick2','soundRoom','dream','skip','retry',...people]){
    action(oldKey);assert.equal(screen,'play');assert.equal(s,session);assert.equal(inputs.length,0)
    assert.equal(hero,player);assert.equal(world,i);assert.equal(level,stage)
   }
   choose('pause','pause');choose('retry','play')
   assert.notEqual(s,session);assert.equal(level,stage);assert.equal(world,i);assert.equal(hero,player)
   if(stage<8){
    s.won=true;s.dodges=2;crossLine();celebrate(2)
    assert.equal(screen,'end');assert(ui.innerHTML.includes(themes[i]))
    noShortcuts();choose('next','play')
   }
  }
  choose('pause','pause');choose('home','home')
 }
 console.log('PASS: music, safe file labels, back and Escape, 4 hero maps through 8 stages, retries and blocked shortcuts')
}
