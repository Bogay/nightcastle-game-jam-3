// Screen-space star streams. All motion is derived from elapsed seconds.
function drawPull(c,fromX,fromY,x,y,t,power=1){
  const p=Math.min(1,Math.max(0,power)),dx=x-fromX,dy=y-fromY,len=Math.hypot(dx,dy);
  if(!p||len<4)return;
  c.save();
  const alpha=c.globalAlpha*p*Math.min(1,len/65);
  const spread=Math.min(54,len*.17),unit=Math.min(1,len/125);
  c.translate(fromX,fromY);
  c.rotate(Math.atan2(dy,dx));
  c.globalCompositeOperation='lighter';
  c.lineCap='round';
  const ribbon=c.createLinearGradient(0,0,len,0);
  ribbon.addColorStop(0,'rgba(99,223,255,0)');
  ribbon.addColorStop(.32,'#78baef');
  ribbon.addColorStop(.74,'#ff88df');
  ribbon.addColorStop(1,'rgba(132,39,255,0)');
  for(let i=0;i<3;i++){
    const off=spread*(i-1),wave=spread*Math.sin(t*2.6+2.1*i)*.56;
    // Shared path for highlights and star particles so the stream stays coherent.
    const bend=u=>(1-u)*(off*(1+1.3*u)+wave*u*(1-2*u)*4);
    c.beginPath();
    c.moveTo(0,off);
    for(let j=1;j<=18;j++)c.lineTo(len*j/18,bend(j/18));
    c.strokeStyle=ribbon;
    c.globalAlpha=.12*alpha;c.lineWidth=6*unit;c.stroke();
    c.globalAlpha=.52*alpha;c.lineWidth=1.3*unit;c.stroke();
    for(let j=0;j<8;j++){
      const phase=(t*(.54+.086*i)+j*.125+i*.19)%1,u=.45*phase+.55*phase*phase;
      const a=Math.max(0,u-.025-.048*u);
      c.globalAlpha=alpha*Math.sin(phase*Math.PI);
      c.beginPath();c.moveTo(a*len,bend(a));c.lineTo(u*len,bend(u));
      c.strokeStyle=j%3?'#cf77e0':'#ffbf71';c.lineWidth=unit*(1+j%2);c.stroke();
      c.fillStyle='#ffeac7';c.beginPath();
      c.arc(u*len,bend(u),unit*(1.3+j%3*.6),0,6.28318531);c.fill();
    }
  }
  c.restore();
}

// r is the horizontal radius of the bright disk, excluding the diffuse bloom.
function drawVortex(c,x,y,r,t,power=1){
  if(!(r>0))return;
  const p=Math.min(1,Math.max(0,power)),tau=Math.PI*2;
  const pulse=.5+.5*Math.sin(t*3.2),alpha=c.globalAlpha;
  c.save();
  c.translate(x,y);c.rotate(-.105);c.scale(r,r);
  function radial(size,stops){
    const g=c.createRadialGradient(0,0,0,0,0,size);
    for(const [a,k] of stops)g.addColorStop(a,k);
    c.fillStyle=g;c.fillRect(-size,-size,2*size,2*size);
  }
  c.save();c.scale(1,.68);
  c.globalAlpha=alpha*(.62+.2*p+.17*pulse);
  radial(1.54+.08*pulse,[[0,'#290058'],[.32,'#6807cc'],[.55,'#ff43dfdc'],[.72,'#e31cfa64'],[1,'#910aff00']]);
  c.restore();
  c.save();c.scale(1,.51);
  c.globalAlpha=alpha;
  radial(1.03,[[0,'#09001a'],[.4,'#230046'],[.56,'#630bcd'],[.73,'#3a069f'],[.9,'#b619ed'],[1,'#e92cfa00']]);
  // Tapered arcs sweep inwards, each band rotating at its own angular velocity.
  function arm(a,outer,inner,sweep,width,k){
    c.beginPath();
    for(let j=0;j<=36;j++){
      const u=j<=18?j/18:(36-j)/18;
      const rr=outer+(inner-outer)*u+(j<=18?width:0)*Math.sin(u*Math.PI);
      const theta=a+sweep*u;
      c.lineTo(Math.cos(theta)*rr,Math.sin(theta)*rr);
    }
    c.closePath();c.fillStyle=k;c.fill();
  }
  for(let i=0;i<4;i++){
    const a=t*1.48+i*tau/4;
    arm(a,1.09,.51,2.44,.177,i%2?'#892af7':'#6f09d5');
    arm(a+.14,1.12,.48,2.42,.096,i%2?'#f45fff':'#ff3aba');
    arm(a+.48,1.04,.53,1.92,.038,'#ffd1ff');
    arm(t*2.38+i*tau/4,.79,.34,2.45,.12,i%2?'#b54fff':'#fa38d6');
    arm(t*2.38+i*tau/4+.38,.74,.39,1.75,.043,'#ffbaff');
    arm(t*.94+i*tau/4,1.22,.83,1.37,.032,i%2?'#ff82ef':'#fff9ff');
  }
  radial(.58,[[0,'#060011'],[.5,'#0b001d'],[.74,'#21003d'],[.84,'#680898'],[.89,'#ff7efa'],[1,'#b926e900']]);
  for(let i=0;i<3;i++)arm(3*t+i*tau/3,.59,.37,2.16,.04,'#ffabff');
  c.restore();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<44;i++){
    const phase=(t*(.32+.053*(i%5))+i*.618034)%1;
    const rr=1.53-1.17*phase,a=i*2.261+t*.88+phase*(1+2.8*phase);
    const xx=Math.cos(a)*rr,yy=Math.sin(a)*rr*.51;
    const fade=Math.sin(phase*Math.PI);
    c.globalAlpha=alpha*fade*(.54+.46*p);
    c.strokeStyle=i%3?'#ff91da':'#83ceff';
    c.lineWidth=.006+(i%3)*.002;c.beginPath();
    c.moveTo(Math.cos(a-.09)*(rr+.022),Math.sin(a-.09)*(rr+.022)*.51);
    c.lineTo(xx,yy);c.stroke();
    if(i%4===0){
      const s=(.028+.027*p+.014*Math.sin(3*t+i))*fade;
      c.fillStyle='#fff1bc';c.beginPath();
      c.moveTo(xx,yy-s*1.4);c.lineTo(xx+s*.24,yy-s*.25);
      c.lineTo(xx+s,yy);c.lineTo(xx+s*.24,yy+s*.25);
      c.lineTo(xx,yy+s*1.4);c.lineTo(xx-s*.24,yy+s*.25);
      c.lineTo(xx-s,yy);c.lineTo(xx-s*.24,yy-s*.25);
      c.closePath();c.fill();
    }
  }
  c.restore();
}
