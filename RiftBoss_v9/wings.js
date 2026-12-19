(function(){
'use strict'
const pi=Math.PI,TAU=2*pi, clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const smooth=x=>(x=clamp(x))*x*(3-2*x)
const ramp=(x,a,b)=>smooth((x-a)/(b-a)), lerp=(a,b,x)=>a+(b-a)*x
let c,im
const paints=[
 {light:'#85ffff',dark:'#12349e',main:'#1087ff',rim:'#fdfdff',ink:'#201046',shade:'#092476',mist:'#59dcff'},
 {light:'#fff699',dark:'#a30028',main:'#ff3042',rim:'#fff0ab',ink:'#440e27',shade:'#660d32',mist:'#ff9832'},
 {light:'#fff1ce',dark:'#e54171',main:'#ff899e',rim:'#fffaf5',ink:'#84204c',shade:'#fd6e74',mist:'#ff9f93'},
 {light:'#95faff',dark:'#6134ba',main:'#a469ff',rim:'#fffaff',ink:'#3b1b73',shade:'#703cd2',mist:'#c5abff'}]
const crops=[
 [[476,20,376,402],[496,15,319,425],[475,456,375,395],[462,491,414,359]],
 [[43,22,369,401],[84,10,298,430],[76,454,343,398],[24,476,410,371]],
 [[904,8,386,422],[892,9,365,432],[891,455,426,402],[897,476,425,376]],
 [[1360,10,377,419],[1351,10,377,431],[1328,454,430,408],[1346,473,425,374]]]
const atlas=k=>k===0||k===3?im.poses:im.turn
const ghosts=[]
function ghostImage(h){
 const [sx,sy,w,q]=crops[h][3], a=document.createElement('canvas')
 a.width=w+10;a.height=q+10
 let g=a.getContext('2d')
 for(let j=0;j<8;j++)g.drawImage(atlas(3),sx,sy,w,q,5+4*Math.sin(.7854*j),5+4*Math.cos(.7854*j),w,q)
 g.globalCompositeOperation='source-in'
 let f=g.createLinearGradient(0,0,w,q)
 f.addColorStop(0,paints[h].main);f.addColorStop(.56,'#fffdb6');f.addColorStop(1,'#ffb73f')
 g.fillStyle=f;g.fillRect(0,0,w+10,q+10)
 g.globalCompositeOperation='source-over';g.globalAlpha=.71;g.drawImage(atlas(3),sx,sy,w,q,5,5,w,q)
 return a
}
function fillPath(path,fill,stroke,w=2){
 const a=typeof path==='string'?new Path2D(path):path
 if(fill){c.fillStyle=fill;c.fill(a)}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(a)}
 return a
}
function shade(x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v)
 colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
 return g
}
function plate(p,path,paint,w=3){
 const a=new Path2D(path)
 fillPath(a,null,'#fffef5',w+3)
 fillPath(a,paint,p.ink,w)
}
function flare(x,y,r,col,alpha=1){
 c.save();c.globalAlpha*=alpha
 glow(x,y,r,col);c.restore()
}
function steelFeather(p,i){
 const shape='M0 -10 L52 -21 L116 -17 L167 -27 L142 0 L114 11 L36 18 L0 11 Z'
 const tone=i%2
 plate(p,shape,shade(0,-24,0,20,'#fbfcff',tone?p.light:'#ffffeb',tone?p.main:'#bbc4f2',tone?p.dark:'#7b80b6'),2.8)
 fillPath('M14 -8 L54 -19 L115 -15 L154 -22 L131 -12 L67 -10 L42 -2 Z','#ffffffcb')
 fillPath('M32 8 L61 -4 L125 -9 L100 3 L51 11 Z',shade(36,0,124,0,p.dark,p.main,p.light),p.ink,1.9)
 fillPath('M44 11 L114 6 L140 -2 L114 9 Z','#30204e77')
 fillPath('M125 -14 L161 -24 L141 -3 L124 3 L143 -14 Z',shade(121,-8,161,-21,'#ff9610','#fff799','#ffd13b'),p.ink,1.35)
}
function steelCrest(p){
 plate(p,'M0 0 L29 -43 L80 -50 L97 -39 L151 -46 L227 -85 L213 -50 L173 -19 L97 -3 L58 13 Z',shade(0,-76,12,13,'#fff394','#ffca2d','#fffbb7','#ffb007','#bf5304'))
 fillPath('M63 -25 L95 -32 L150 -40 L212 -72 L175 -31 L95 -14 L64 -10 Z',shade(75,-14,176,-46,p.dark,p.main,p.dark,p.light),p.ink,2.5)
 fillPath('M95 -31 L149 -40 L203 -65 L168 -39 L153 -35 L102 -26Z','#ffffffbb')
 fillPath('M156 -17 L177 -27 L207 -55 L220 -75 L211 -51 L171 -21 Z','#a34315')
 fillPath('M23 -19 L35 -39 L79 -46 L84 -41 L68 -16 L41 -2Z','#fffef8')
 plate(p,'M-7 1 L21 -43 L57 -57 L81 -46 L76 -13 L47 22 L20 20 Z',shade(10,-42,70,13,'#ffac0b','#fffac3','#ffcc19','#ff8a04','#fff6ad'),3.6)
 fillPath('M-1 0 L27 -34 L54 -47 L61 -45 L45 -26 L23 10Z','#ffffffce')
 fillPath('M72 -37 L66 -13 L47 12 L25 13 L50 2Z','#da6f0e')
 fillPath('M17 -7 L46 -38 L62 -32 L58 -12 L31 6Z',shade(14,0,53,-32,p.light,p.main,p.dark,p.main),p.ink,2.8)
 fillPath('M25 -6 L47 -31 L55 -29 L37 -18Z','#fffdf5')
 fillPath('M87 -8 L94 -14 L102 -17 L99 -6Z','#fff9b5')
}
function lightFeather(p,i){
 const shape='M0 -4 Q45 -33 92 -21 Q139 -13 171 -39 Q162 0 116 10 Q57 28 0 11 Z'
 fillPath(shape,shade(0,-28,3,20,p.main,'#ffffff',p.rim,p.mist,p.main),p.ink,2.6)
 fillPath('M8 0 Q48 -25 93 -16 Q141 -9 166 -32 Q145 -4 95 -7 Q42 -9 8 0Z','#ffffffdf')
 fillPath('M20 8 Q80 18 143 -7 Q100 21 20 8Z',i%2?p.light:'#fff4b2')
 fillPath('M54 10 Q137 8 163 -23 Q135 14 54 10Z','#fff')
 fillPath('M129 -9 L154 -22 L149 -12 L137 -7Z',p.light)
}
function magicCrest(p){
 const plume='M0 0 Q15 -53 86 -56 Q177 -59 224 -107 Q214 -58 178 -42 Q153 -20 114 -15 L61 3 Q29 16 0 0Z'
 fillPath(plume,shade(12,-79,48,5,p.main,p.rim,p.light,p.main),p.ink,3.2)
 fillPath('M21 -13 Q35 -44 92 -49 Q183 -57 214 -94 Q191 -52 111 -40 Q54 -33 21 -13Z','#ffffff')
 fillPath('M67 -24 Q141 -23 201 -67 Q156 -17 67 -24Z','#fffbc8','#e5924e',1.5)
 for(let j=2;j>=0;j--){
  c.save();c.translate(15+j*2,-12+j*5);c.rotate(-.41+.36*j);c.scale(.64-j*.09,.71-j*.05);lightFeather(p,j);c.restore()
 }
 fillPath('M0 10 Q0 -32 41 -43 L74 -44 Q57 -29 58 -4 Q53 19 0 10Z',shade(23,-36,56,11,'#ffe478','#fffcbd','#eda136','#fff2ab'),'#833e54',2.6)
 fillPath('M18 2 L33 -24 L58 -35 L46 -7 L31 4Z',shade(27,-19,52,-7,p.light,p.main,p.dark),p.ink,2.1)
 spark(39,-18,11,'white')
}
function anchoredLines(p,h,time,pt,far){
 let e=ramp(time,.81,1.08)*(1-ramp(time,4.18,4.48))
 if(!e)return
 c.save()
 c.translate(pt.x,pt.y)
 const d=245+Math.sin(time*7.5+far)*28
 const swing=Math.sin(time*6.2+far)*6
 for(let j=-1;j<=1;j++){
   const len=(d-30*Math.abs(j))*e
   const dz=j*(12+3*Math.cos(time*8.2+far))
   c.globalAlpha=e*(j?.44:.86)
   const line=new Path2D()
   line.moveTo(0,0);line.bezierCurveTo(-42,0,-.56*len,swing+dz,-len,dz+swing-5)
   line.quadraticCurveTo(-.4*len,swing+dz+5,0,0)
   fillPath(line,shade(-len,0,0,0,'#ffab1b00','#ffc42c','#ffffac','#fffefe'))
 }
 c.globalAlpha=.78*e
 for(let j=0;j<5;j++){
  const t=(time*2.3+j*.216+far*.18)%1
  spark(-t*d,Math.sin(11*j)*t*14+swing*t,Math.sin(pi*t)*(j%2?5:2),'#ffffc9')
 }
 c.restore()
}
function featherGroup(h,time,far,open,turn,shut,spread,trail=false){
 const p=paints[h],fairy=h>1
 let beat= Math.sin(time*5.7+far*.93)*.034+Math.sin(time*9.5)*.012
 const baseAngle=-1.09*(1-open)+.052*Math.sin(open*pi)-turn*(far?.565:.11)+beat*(.25+turn)+shut*.48
 const x=lerp(far?35:-35,far?-18:-32,turn),y=-7-10*turn+15*shut
 const yaw=far?Math.cos(pi*.89*turn):-1
 const lift=lerp(.586,1,ramp(time,.248,.446))
 const leng=spread*(1-.4*shut)*lift*(1-turn*(far?.13:.05))
 const scaleX=yaw*leng, scaleY=spread*(1-.29*turn)*(1-.62*shut)*lift
 if(Math.abs(scaleX)<.017||scaleY<.017)return
 const tipX=fairy?222:225,tipY=fairy?-105:-84
 if(trail){
   let cx=Math.cos(baseAngle),sn=Math.sin(baseAngle)
   anchoredLines(p,h,time,{x:x+scaleX*(cx*tipX-sn*tipY),y:y+scaleY*(sn*tipX+cx*tipY)},far)
   return
 }
 c.save()
 c.translate(x,y)
 c.scale(scaleX,scaleY)
 c.rotate(baseAngle)
 if(far)c.globalAlpha*=1-.16*turn
 const ink=c.globalAlpha
 const stretch=turn*ramp(time,.75,1.14)*(1-shut)
 for(let i=4;i>=0;i--){
  c.save()
  let delay=ramp(time,.13+.022*i,.405+.033*i)
  c.translate(41-i*2,-17+i*3)
  c.rotate(-.05+i*(.038+.177*delay)*(1-turn*.34)+beat*Math.sin(i*1.4)+shut*.16*i)
  c.scale(1-i*.103+stretch*(.06+i*.015),1-i*.044)
  if(fairy)lightFeather(p,i)
  else steelFeather(p,i)
  c.restore()
 }
 if(fairy)magicCrest(p)
 else steelCrest(p)
 // Energy grows beyond each primary, attached to the moving wing, not to the camera.
 if(stretch>0){
  c.save();c.translate(tipX,tipY)
  c.globalAlpha=ink*.85
  let b=stretch*(66+9*Math.cos(time*12+far))
  let path=new Path2D();path.moveTo(-33,21);path.lineTo(1,-2);path.quadraticCurveTo(.4*b,-.15*b,b,-.18*b);path.lineTo(.25*b,.06*b);path.closePath()
  fillPath(path,shade(0,0,b,0,'#fffbe5',p.light,p.mist+'00'));c.restore()
 }
 flare(tipX,tipY,34,p.light,.66+.28*Math.cos(time*8+far))
 spark(tipX,tipY,8+4*Math.cos(time*13+far),'#fffef3')
 c.restore()
}
function wingPose(h,u,glide=0){
 const open=ramp(u,.14,.46),launch=ramp(u,.54,.805)
 const flying=ramp(u,.725,1.07)
 const shut=Math.max(glide,ramp(u,4.19,4.7)*.36)
 const spread=ramp(u,.02,.265)*(1+.075*Math.sin(open*pi)-.19*launch+.15*flying)*(1-smooth(glide))
 c.save();c.lineJoin='round';c.lineCap='round'
 featherGroup(h,u,1,open,launch,shut,spread,true)
 featherGroup(h,u,0,open,launch,shut,spread,true)
 featherGroup(h,u,1,open,launch,shut,spread)
 featherGroup(h,u,0,open,launch,shut,spread)
 c.restore()
}
function flightFrame(h,u){
 const k=u<.105?1:u<.55?0:u<.637?1:u<.752?2:3
 const [x,y,w,q]=crops[h][k]
 const target=[207,206,195,181][k]*(h>=2?1.045:1)
 const lean= k===0?0:k===1?-.05:k===2?-.07:.113+Math.sin(u*4)*.018
 const scale=target/q
 c.save();c.rotate(lean)
 c.drawImage(atlas(k),x,y,w,q,-w*scale/2,-target/2,w*scale,target)
 c.restore()
}
function shadows(h,u,glide){
 const power=ramp(u,.72,.96)*(1-ramp(u,4.2,4.53))*(1-glide)
 if(power<.01)return
 const [x,y,w,hgt]=crops[h][3],ht=181*(h>1?1.045:1),z=ht/hgt
 for(let i=3;i>0;i--){
   const delay=i*.068, lag=(.84+.16*power)*i*(94+4*Math.sin(11*u-i*.56))*power
   if(u-delay<.746)continue
   c.save();c.translate(-lag,7*i)
   c.rotate(.113+.018*Math.sin((u-delay)*4))
   c.globalAlpha*=power*[0,.56,.36,.2][i]
   c.drawImage(ghosts[h],-(w+10)*z/2,-(hgt+10)*z/2,(w+10)*z,(hgt+10)*z)
   c.restore()
 }
}
function streak(x,y,len,thick,col,angle=0){
 c.save();c.translate(x,y);c.rotate(angle)
 const s=new Path2D();s.moveTo(-len,0);s.lineTo(-.17*len,-thick*.57);s.lineTo(0,0);s.lineTo(-.22*len,thick*.58);s.closePath()
 fillPath(s,shade(-len,0,0,0,col+'00',col+'b8',col,'#fffde9'))
 c.restore()
}
function air(u,px,py){
 let k=ramp(u,.56,.92)*(1-ramp(u,4.21,4.55))
 if(!k)return
 c.save();c.globalAlpha=.68*k
 for(let j=0;j<23;j++){
   let v=1090+j*103%630
   let x=1570-(u*v+571*j)%1640, y=75+j*83%517
   c.globalAlpha=k*(.11+.47*Math.min(1,Math.abs(y-py)/225))
   streak(x,y,52+j*39%226,1.5+(j%3),j%3===1?'#fffad7':'#ffdc65')
 }
 c.translate(px,py)
 for(let j=0;j<22;j++){
  let p=(j*.617+u*(1.21+.156*(j%8)))%1
  let y=(j*83%218-109)*(1+p*.19)
  let x=50-455*p
  c.globalAlpha=k*Math.pow(Math.sin(p*pi),.44)*.92
  if(j%2===1)flare(x-29,y,26,'#ffae23',.54)
  streak(x,y,89+21*(j%7),1.5+j%5,j%4?'#ffc727':'#fff68f',y*-.00027)
  if(j%4===0)spark(x,y,3+4*Math.sin(p*pi),'#fff9b8')
 }
 c.restore()
}
function ring(x,y,rx,ry,alpha,color,w,rotation=0){
 if(rx<=0||ry<=0||alpha<=0)return
 c.save();c.translate(x,y);c.rotate(rotation);c.globalAlpha*=alpha;c.strokeStyle=color;c.lineWidth=w
 c.beginPath();c.ellipse(0,0,rx,ry,0,0,TAU);c.stroke();c.restore()
}
function shimmer(h,u,glide){
 if(u<0)return
 const p=paints[h],pop=ramp(u,.075,.56),b=ramp(u,.6,1.12)
 c.save()
 if(u<.56){
  c.save();c.globalAlpha=(1-pop)*.8
  for(let i=0;i<14;i++){
   c.rotate(2.39996)
   streak(56+pop*(212+19*(i%4)),0,116+4*i,4+(i%3)*3,i%2?p.light:'#ffe263')
  }
  c.restore()
  ring(0,0,19+247*pop,19+247*pop,(1-pop)*.64,'#fffed1',4+7*(1-pop))
 }
 if(u>.60&&u<1.12){
  for(let j=0;j<2;j++){
   let f=ramp(u,.60+.115*j,1.10)
   ring(-55-337*f,0,24+65*f,60+163*f,(1-f)*.72,'#ffce32',14-10*f,-.19)
   ring(-50-337*f,0,24+65*f,60+163*f,(1-f)*.95,'#ffffe5',6-4*f,-.19)
  }
 }
 if(u>.17&&u<1.45)for(let i=0;i<40;i++){
  let f=clamp((u-.17-i*.007)/(.57+(i%7)*.055))
  if(f>=1||!f)continue
  let a=i*2.39996,r=80+f*(211+i%5*20)
  let x=r*Math.cos(a)-250*b*b,y=.64*r*Math.sin(a)
  c.globalAlpha=Math.sin(f*pi)
  flare(x,y,19,'#ffc344',.56)
  spark(x,y,3+(i%5)*2,i%2?'#ffe151':'#ffffff')
 }
 c.restore()
}
function wingActor(h,x,y,time,size=1,glide=0){
 c.save()
 c.translate(x,y);c.scale(size,size)
 const p=paints[h]
 let flash=Math.max(0,1-Math.abs(time-.085)/.135)
 let shine=ramp(time,.04,.25)*(1-ramp(time,.46,.84))
 flare(0,-21,202+shine*87,p.light,.44+shine*.36)
 flare(-51,6,135,'#fff18d',.38)
 shimmer(h,time,glide)
 shadows(h,time,glide)
 wingPose(h,time,glide)
 flightFrame(h,time)
 if(flash>0)flare(0,-10,185,'#fff9d9',flash*.94)
 c.restore()
}


function glow(x,y,r,color){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color[0]==='#'&&color.length>=7?color.slice(0,7)+'00':'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function spark(x,y,r,col){
 c.fillStyle=col;c.beginPath();c.moveTo(x,y-r)
 for(let i=0;i<4;i++){let a=i*pi/2;c.quadraticCurveTo(x,y,x+Math.cos(a)*r,y+Math.sin(a)*r)}c.fill()
}

window.RiftWings={
 init(ctx,images){c=ctx;im={turn:images.wingTurn,poses:images.wingPoses};for(let i=0;i<4;i++)ghosts[i]=ghostImage(i)},
 draw(h,x,y,t){const focus=ramp(t,.01,.33)*(1-ramp(t,.51,.895));air(t,x,y);wingActor(h,x,y,t,.9+.105*focus)},
 land(h,x,y,g){c.save();c.translate(x,y);c.scale(.9,.9);wingPose(h,4.5+.5*g,Math.min(1,g*1.65));flightFrame(h,g<.12?4.5:g<.34?.68:.58);c.restore()}
}
})()
