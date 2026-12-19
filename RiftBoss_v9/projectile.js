// Canvas-space VFX for a leftward throw. Centre and radius stay independent of the tail.
;(()=>{
'use strict'
const tau=Math.PI*2, sin=Math.sin, cos=Math.cos
const inks={
 2:['#1583ec','#55faff','#efffff','#142958'],
 3:['#ff3c11','#ff9e0e','#fff7ac','#6a142a'],
 4:['#8207e1','#e140ff','#ffccfc','#16092e']
}
function paint(c,fill,outline,width){
 if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke()}
 if(fill){c.fillStyle=fill;c.fill()}
}
function poly(c,fill,...v){
 c.beginPath();c.moveTo(v[0],v[1])
 for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1])
 c.closePath();paint(c,fill)
}
function gloss(c,x,y,w,h,angle,color='#fff'){
 c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);paint(c,color)
}
function star(c,x,y,r,color){
 c.beginPath();c.moveTo(x,y-r)
 c.quadraticCurveTo(x+.12*r,y-.11*r,x+.72*r,y)
 c.quadraticCurveTo(x+.12*r,y+.11*r,x,y+r)
 c.quadraticCurveTo(x-.12*r,y+.11*r,x-.72*r,y)
 c.quadraticCurveTo(x-.12*r,y-.11*r,x,y-r)
 paint(c,color)
}
function rim(c,fill,ink){
 paint(c,null,'#fff6fe',8)
 paint(c,fill,ink,5)
}
function shine(c,x,y,r,color){
 const a=c.createRadialGradient(x,y,0,x,y,r)
 a.addColorStop(0,color+'ed');a.addColorStop(.48,color+'77');a.addColorStop(1,color+'00')
 c.fillStyle=a;c.fillRect(x-r,y-r,2*r,2*r)
}
function wake(c,tier,t,f,p){
 if(f<=0)return
 const d=40+139*f
 c.save()
 const base=c.globalAlpha*f
 c.globalAlpha=base
 const g=c.createLinearGradient(0,0,d,0)
 g.addColorStop(0,p[0]+'fa');g.addColorStop(.37,p[1]+'ad');g.addColorStop(1,p[0]+'00')
 c.beginPath();c.moveTo(0,-27)
 c.bezierCurveTo(.43*d,-27,.57*d,-10,d,0)
 c.bezierCurveTo(.71*d,6,.38*d,25,0,27)
 c.closePath();paint(c,g)
 for(let i=-1;i<=1;i++){
  const v=18*i+4*sin(t*13+i*2),x=d*(.8+.13*cos(t*12+i*1.6))
  c.globalAlpha=base*(i?.63:.82)
  c.beginPath();c.moveTo(5,17*i-5)
  c.quadraticCurveTo(68,v-4,x,v*.63)
  c.quadraticCurveTo(50,v+4,5,17*i+5)
  paint(c,i?p[1]:p[2])
 }
 for(let i=0;i<12;i++){
  const u=(t*1.89+i*.618)%1,x=29+u*(d-29),y=(i%2?-1:1)*(16+i%5*5+u*7)+sin(t*8+i)*3
  const k=(1-u)*(4+i%4),color=i%2?p[2]:p[1]
  c.globalAlpha=base*(1-u*u)
  if(i%3===0)star(c,x,y,k*1.3,color)
  else if(tier===3)gloss(c,x,y,1.4*k,.47*k,i%2?.23:-.23,color)
  else poly(c,color,x-k,y,x,y-k*.41,x+k*2.2,y,x,y+k*.41)
 }
 c.restore()
}
// A short crescent and splinters follow the release, leaving the leading edge readable.
function flash(c,t,cast,p){
 if(cast<=0)return
 c.save()
 c.globalAlpha*=cast
 const r=53+(1-cast)*38
 c.translate(12,0)
 c.beginPath();c.arc(0,0,r,-1.46,1.46)
 c.quadraticCurveTo(r*(1.65-.19*cast),0,r*cos(1.46),-r*sin(1.46))
 c.closePath();paint(c,p[2],p[1],6)
 c.beginPath();c.arc(0,0,r+6,-1.14,.85)
 paint(c,null,'#fff',2)
 for(let i=0;i<9;i++){
  c.save();c.rotate(i*.36-1.44)
  const v=r+10+9*sin(4*i),d=v+cast*(14+i%4*6)
  poly(c,i%2?p[2]:p[1],v,-1,v+5,-4,d,1,v+5,3)
  if(i%3===1)star(c,v+6,11,7+sin(t*8),'#fff')
  c.restore()
 }
 c.restore()
}
function frost(c,t){
 c.save()
 c.rotate(-.11+.11*sin(3*t))
 // Bevelled crystal, with its four edges catching different light.
 c.beginPath();c.moveTo(-46,0);c.lineTo(-6,-36);c.lineTo(23,-25);c.lineTo(40,0)
 c.lineTo(23,25);c.lineTo(-6,36);c.closePath()
 rim(c,'#85faff','#16265c')
 poly(c,'#13b1ff',-46,0,-6,36,23,25,40,0)
 poly(c,'#2174d1',-46,0,-6,36,-10,21)
 poly(c,'#e8ffff',-46,0,-6,-36,-11,-19)
 poly(c,'#17b4f2',-6,-36,-11,-19,16,-14,23,-25)
 poly(c,'#50ddff',23,-25,16,-14,40,0)
 poly(c,'#1373eb',23,25,16,14,40,0)
 poly(c,'#3feafb',-6,36,-10,21,16,14,23,25)
 poly(c,'#07b1e6',-39,0,-11,-19,16,-14,33,0,16,14,-10,21)
 poly(c,'#1254b6',-39,0,33,0,16,14,-10,21)
 poly(c,'#bcffff',-11,-19,-6,-36,-7,-18,15,-14)
 poly(c,'#d4ffff',-46,0,-11,-19,-18,-12)
 // Spinning six-spoke frost seal.
 c.save();c.translate(-3,0);c.rotate(t*1.23)
 c.beginPath()
 for(let i=0;i<6;i++){
  c.rotate(tau/6)
  c.moveTo(0,0);c.lineTo(0,-15)
  c.moveTo(-4,-10);c.lineTo(0,-7);c.lineTo(4,-10)
 }
 paint(c,null,'#fff',2.8);c.restore()
 star(c,-19,-18,8+sin(t*6)*3,'#fff')
 star(c,22,18,5+cos(t*6)*3,'#fff')
 c.restore()
 for(let i=0;i<3;i++){
  const a=t*1.7+i*tau/3
  star(c,cos(a)*48,sin(a)*43,5+2*sin(t*5+i),'#e9ffff')
 }
}
function inferno(c,t,f){
 c.save()
 // Torch upwards in the palm, trail behind in flight.
 c.rotate(-1.36*(1-f))
 const a=6*sin(t*12),b=6*sin(t*11+.64)
 const g=c.createLinearGradient(-41,0,74,0)
 g.addColorStop(0,'#ff9d00');g.addColorStop(.43,'#ff5600');g.addColorStop(1,'#d80c0a')
 c.beginPath();c.moveTo(-45,0)
 c.bezierCurveTo(-46,-26,-22,-42,1,-37)
 c.bezierCurveTo(19,-34,26,-41,39+a,-38)
 c.quadraticCurveTo(32,-34,28,-24)
 c.bezierCurveTo(57,-29,58+a,-10,79+b,-16+a)
 c.quadraticCurveTo(70+a,-3,49,0)
 c.quadraticCurveTo(51,8,64+a,8+b)
 c.quadraticCurveTo(60,22,32,22)
 c.quadraticCurveTo(43,35,48+a,33)
 c.bezierCurveTo(35,42,20,32,6,37)
 c.bezierCurveTo(-25,44,-45,24,-45,0)
 c.closePath();rim(c,g,'#691427')
 c.beginPath();c.moveTo(-39,0)
 c.bezierCurveTo(-35,-41,3,-25,18,-32)
 c.quadraticCurveTo(14,-20,8,-19)
 c.bezierCurveTo(25,-22,30,-11,54+b,-13+a)
 c.quadraticCurveTo(39,-1,26,-4)
 c.quadraticCurveTo(26,10,43+b,12)
 c.quadraticCurveTo(35,17,15,14)
 c.quadraticCurveTo(21,27,25,28)
 c.bezierCurveTo(7,23,-30,49,-39,0)
 paint(c,'#ffca13')
 c.restore()
 const gold=c.createRadialGradient(-14,-12,1,-4,0,33)
 gold.addColorStop(0,'#ffffed');gold.addColorStop(.55,'#ffef5a');gold.addColorStop(1,'#ff9a00')
 gloss(c,-4,0,29,28,0,gold)
 gloss(c,-17,-17,8,3,-.51)
 gloss(c,-6,-21,2.7,2.1,0)
 for(const side of [-1,1]){
  c.save();c.translate(-6,0);c.scale(side,1)
  c.beginPath();c.moveTo(4,-2);c.lineTo(18,-9);c.quadraticCurveTo(16,7,6,5);c.closePath();paint(c,'#7e1609')
  c.restore()
 }
 c.beginPath();c.moveTo(-12,9);c.quadraticCurveTo(-6,14,1,9);paint(c,null,'#a11f0e',2.7)
}
function abyss(c,t){
 // Shoulder rotation, elbow sweep and wrist fold are deliberately out of phase.
 const a=t*18.5,beat=sin(a),bend=sin(a-.82)
 for(const side of [-1,1]){
  c.save();c.scale(side,1);c.translate(13,-1)
  c.rotate(-.38*beat-.12)
  const ex=18+2*beat,ey=-11-7*bend,wx=42-4*bend*bend,wy=-7-11*bend
  const tip=wy+13+4*cos(a)
  c.beginPath();c.moveTo(-3,-5)
  c.quadraticCurveTo(ex-5,ey-10,ex,ey-6)
  c.quadraticCurveTo(ex+14,ey-11,wx,tip)
  c.quadraticCurveTo(wx-14,tip-8,28,wy+20)
  c.quadraticCurveTo(18,ey+14,12,ey+30)
  c.quadraticCurveTo(5,7,-3,13)
  c.closePath();rim(c,'#391451','#1b092e')
  c.beginPath();c.moveTo(3,0)
  c.quadraticCurveTo(ex-3,ey-6,ex,ey)
  c.quadraticCurveTo(ex+10,ey-4,wx-4,tip-5)
  c.quadraticCurveTo(wx-11,tip-9,28,wy+14)
  c.quadraticCurveTo(22,ey+11,12,ey+22)
  c.quadraticCurveTo(9,5,3,5)
  c.closePath();paint(c,'#ad29ea')
  c.beginPath();c.moveTo(ex,ey);c.lineTo(27,wy+16)
  c.moveTo(ex,ey);c.lineTo(12,ey+22)
  paint(c,null,'#521961',2.4)
  gloss(c,ex+2,ey-3,6,1.6,-.13,'#ed93ff')
  c.restore()
 }
 const g=c.createLinearGradient(-3,-32,4,30)
 g.addColorStop(0,'#703481');g.addColorStop(.47,'#351244');g.addColorStop(1,'#120b25')
 c.beginPath();c.moveTo(-11,-19)
 c.quadraticCurveTo(-18,-35,-26,-33)
 c.quadraticCurveTo(-30,-24,-23,-8)
 c.bezierCurveTo(-37,32,32,35,23,-8)
 c.quadraticCurveTo(32,-25,25,-34)
 c.quadraticCurveTo(18,-34,11,-19)
 c.quadraticCurveTo(0,-23,-11,-19)
 c.closePath();rim(c,g,'#150726')
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  poly(c,'#e332a9',16,-17,24,-28,21,-12)
  c.beginPath();c.moveTo(4,0);c.lineTo(18,-7)
  c.quadraticCurveTo(18,7,6,5);c.closePath();paint(c,'#ff2d92','#e8196a',1.9)
  gloss(c,12,0,2.8,2.8,0,'#ffe29e')
  c.restore()
 }
 poly(c,'#ff1662',0,-20,6,-14,0,-8,-6,-14)
 poly(c,'#ffbaf3',0,-20,0,-13,-6,-14)
 c.beginPath();c.moveTo(-8,9);c.quadraticCurveTo(0,17,8,9);paint(c,null,'#ea5bce',2.5)
 for(const h of [-6,6])poly(c,'#fff',h-2.7,9,h,15,h+2.7,10)
 gloss(c,-12,-13,4,1.8,-.4,'#bb81ec')
}
function draw(c,tier,x,y,r,t,travel,cast=0,angle=0){
 const p=inks[tier]
 if(!p||!(r>0)||!Number.isFinite(r+x+y+t))return
 const f=Math.min(1,Math.max(0,(travel||0)*9))
 c.save()
 c.translate(x,y);c.scale(r/50,r/50)
 c.lineJoin='round';c.lineCap='round'
 c.shadowBlur=0;c.shadowOffsetX=0;c.shadowOffsetY=0;c.shadowColor='transparent'
 shine(c,0,0,72+3*sin(t*8),p[1])
 c.save();c.rotate(angle*f)
 wake(c,tier,t,f,p)
 flash(c,t,Math.min(1,Math.max(0,cast)),p)
 c.restore()
 c.rotate(angle*f*(tier===4?.26:1))
 if(tier===2)frost(c,t)
 else if(tier===3)inferno(c,t,f)
 else abyss(c,t)
 c.restore()
}
window.RiftThrows={draw}
})()

