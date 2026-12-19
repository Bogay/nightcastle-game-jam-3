using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace RiftV9
{
    public sealed partial class RiftGame
    {
        static readonly int[,,] poses={
            {{75,37,368,400},{586,37,320,406},{1090,37,374,404},{86,505,326,450},{589,536,312,414},{1048,548,451,398}},
            {{90,17,350,415},{630,16,259,417},{1092,16,350,400},{138,475,282,450},{578,523,330,409},{1039,544,458,393}},
            {{45,13,424,435},{579,16,349,444},{1081,16,410,429},{84,481,340,413},{572,521,354,438},{1060,522,445,416}},
            {{68,16,383,408},{567,15,337,435},{1076,16,380,413},{73,467,313,430},{551,508,350,439},{1055,525,430,425}}
        };
        static readonly string[] streaks={"#32dfff","#ff8757","#ff8baa","#bb8cff"};
        struct Mote{public float x,y,dx,dy,life; public Color tint;}
        readonly List<Mote> sparks=new List<Mote>(125);
        void Burst(float x,float y,string hex,int amount)
        {
            for(int i=0;i<amount;i++){
                float a=2*PI*i/amount,v=50+220*Abs(Sin((i+1)*23.456f+s.age*3));
                sparks.Add(new Mote{x=x,y=y,dx=Cos(a)*v,dy=Sin(a)*v,life=.58f,tint=C(hex)});
            }
        }
        void AdvanceSparks(float dt)
        {
            for(int i=sparks.Count-1;i>=0;i--){
                var p=sparks[i];p.life-=dt;
                if(p.life<=0){sparks.RemoveAt(i);continue;}
                p.x+=p.dx*dt;p.y+=p.dy*dt;sparks[i]=p;
            }
        }
        void DrawRunner(float x,float bottom,float height,int pose,float deg=0,float alpha=1)
        {
            pose=Clamp(pose,0,5);
            Rect r=new Rect(poses[hero,pose,0],poses[hero,pose,1],poses[hero,pose,2],poses[hero,pose,3]);
            Cut(HeroKey+"Run",r,x,bottom-height*.5f,height*r.width/r.height,height,deg,alpha);
        }
        void StrideFrame(float x,float y,int frame)
        {
            Rect r=new Rect(frame%7*288,frame/7*312,288,312);
            if(frame<40)Cut(HeroKey+"Stride",r,x-8,y-90,192,208);
            else Cut(HeroKey+"Stride",r,x-20,y-90,240,260);
        }
        void RunAt(float x,float bottom,float distance)=>StrideFrame(x,bottom,Abs(FloorToInt(distance/4))%40);
        void Shield(float x,float bottom,float h,bool front)
        {
            if(s.guard<=0&&s.inv<=0)return;
            bool powered=s.guard>0;
            float a=powered?Min(1,s.guard*3):Min(.55f,s.inv*2);
            float y=bottom-.5f*h,r=h*(.64f+.025f*Sin(11*s.age));
            if(!front){Glow(x,y,r*1.45f,C(powered?"#fff540":"#7eeaff",a));return;}
            Ring(x,y,r,5,C(powered?"#ffcb41":"#74f4ff",a));
            Ring(x,y,r-4,2,C("#fffde9",a));
            for(int i=0;i<10;i++){
                float t=i*.62832f+s.age*2;
                Spark(x+r*Cos(t),y+r*Sin(t),6+3*Sin(t*5),C("#ffffff",a));
            }
        }
        void DrawPlayer()
        {
            float x=RunModel.X+RunModel.FinishStride(s.arrived),y=s.y;
            if(s.on>=0){Push(x,y,0,1,.17f);Dot(0,0,64,C("#180841",.29f));Pop();}
            Shield(x,y,174,false);
            if(s.power>0)DrawDash(x,y,RunModel.DashSeconds-s.power,false);
            else if(s.landing!=null){
                var land=s.landing;
                Glow(x,y-88,133,C(land.rescue?"#fff28c":"#c4ffff",.83f));
                if(land.rescue) DrawRunner(x,y,177,s.d-land.start<.43f*(land.end-land.start)?3:4);
                else DrawDash(x,y,RunModel.DashSeconds+(s.d-land.start)/s.speed,true);
            }
            else if(s.arrived>.77f)RunAt(x,y,24);
            else if(s.on>=0)RunAt(x,y,s.d+RunModel.FinishStride(s.arrived));
            else DrawRunner(x,y,s.vy<0?191:158,s.vy<0?3:4);
            float sinceLanding=s.age-s.dashLandedAt;
            if(sinceLanding<.16f){
                float k=sinceLanding/.16f;
                Glow(x,y-91,145,C("#fff9ed",.91f*(1-k)));
                Push(x,y-2,0,1,.22f);
                Ring(0,0,30+90*k,7*(1-k),C(streaks[hero],1-k));
                Pop();
            }
            Shield(x,y,174,true);
        }
        void Background()
        {
            float d=s.d;
            Pic(world==1?"cake":"space",600-48*Sin(d/1280),345,1314,739);
            for(int i=0;i<6;i++){
                Push(1500-(i*479+d*.21f+clock*12)%1800,340+105*Sin(i*5+clock*.3f),0,1,.33f);
                Glow(0,0,335,C(world==1?"#fff8ef":"#bbeaff",.29f));Pop();
            }
            for(int j=0;j<37;j++){
                float x=1240-(j*379+d*.48f+clock*14)%1280,y=35+j*79%525+11*Sin(clock+j);
                if(world==1&&j%3==0){Push(x,y,(clock+j)*57,1,.43f);Dot(0,0,10,C("#ff679d",.49f));Pop();}
                else Spark(x,y,6+4*Cos(clock*3+j),C("#ffffff",.86f));
            }
            if(s.power>0)for(int j=0;j<38;j++){
                float q=1-(s.age*1.46f+j*.787f)%1,x=1410*q-145,y=(j*199)%670;
                Line(x,y,x+60+157*Abs(Sin(j)),y,1.5f+j%3,C("#fff9e9",.28f));
            }
        }
        void Critters()
        {
            foreach(var a in s.bats){
                float x=RunModel.X+a.x-s.d;
                if(a.gone||x<-100||x>1310)continue;
                float t=s.age*a.rate+a.phase, y=s.BatHeight(a), floor=s.roads[a.road].y;
                Push(x,floor-1,0,1,.17f);Dot(0,0,32,C("#241144",.35f));Pop();
                if(a.hover)Cut("sleepy",new Rect(672,98,1093,667),x,y,113,69,4*Sin(t+.5f));
                else{
                    float h=72+2.2f*Sin(t);
                    Cut("sleepy",new Rect(58,132,597,677),x,floor-h/2,h*.882f,h);
                    for(int i=0;i<2;i++){
                        float q=(s.age*.65f+i*.5f)%1,dx=x+21+20*q,dy=floor-75-q*42;
                        Label("z",dx,dy,(int)(17+10*q),C("#3d145e",Sin(q*PI)));
                        Label("z",dx,dy-2,(int)(14+10*q),C("#ffffff",Sin(q*PI)));
                    }
                }
            }
        }
        void FinishLine(float x,float g)
        {
            Box(x-49,g-7,107,38,C("#341546"),4);
            for(int row=0;row<3;row++)for(int col=0;col<8;col++)
                if((row+col)%2==0) Box(x-46+col*12-row*3,g-5+row*11,12,11,Color.white);
            Box(x+52,g-218,9,218,C("#5c2753"),4);
            Box(x+53,g-218,5,218,C("#ffe899"),2);
            Dot(x+56,g-218,10,C("#ffc62a"));
            for(int j=0;j<8;j++)for(int i=0;i<5;i++)
                Box(x+60+j*13,g-207+i*13+3*Sin(s.age*6+j*.6f),13.2f,14,(i+j)%2==0?Paper:C("#281438"));
        }
        void Badge(float lastY,float offset,bool intro)
        {
            float t=intro?timer-9.98f:s.age+s.entryTime,enter=SmoothStep(0,1,t/1.55f);
            float beat=Max(t-2.2f,0)%7.2f;
            float off=Max(SmoothStep(0,1,(beat-4.18f)/1.38f)*(1-SmoothStep(0,1,(beat-5.9f)/1.3f)),s.evade);
            float left=s.target-s.d, settle=1-SmoothStep(0,1,(left-625)/440);
            float x=Lerp(786+enter*(194+32*Sin(2.15f*t)+342*off)-offset,RunModel.X+left,settle);
            float y=Lerp(241-74*enter+11*Sin(t*3.4f)+23*Sin(PI*enter)+31*off,lastY-265,settle);
            float h=(88+33*settle)*SmoothStep(0,1,t/.5f);
            if(s.arrived>0){
                float p=SmoothStep(0,1,s.arrived/.54f);
                x=RunModel.X+(RunModel.FinishStride(s.arrived)+19)*p;
                y=Lerp(lastY-265,s.y-110,p);h*=1-p;
                if(s.arrived>=.54f){
                    float u=Clamp01((s.arrived-.54f)/.45f);
                    Ring(x,y,20+u*108,5,C("#fff4b2",1-u));
                    Label("+1000",RunModel.X+103,lastY-230,38,C("#59254d"));
                    Label("+1000",RunModel.X+103,lastY-233,36,C("#fff063"));
                    for(int i=0;i<38;i++){
                        float a=i*2.4f,b=(s.arrived-.54f);
                        Spark(x+Cos(a)*b*366,y-b*(220+230*Sin(a))+b*b*260,7,C(i%2==0?"#ffdd57":"#ff80c2"));
                    }
                    return;
                }
            }
            if(h<1||x>1400)return;
            for(int i=0;i<12;i++){
                float f=(t*1.3f+i/12f)%1;
                Spark(x-h*.5f-139*f,y+12*Sin(31*i+3*t),3+3*f,C("#fff792",(1-f)*(1-settle)));
            }
            Glow(x,y,h*1.19f,C("#ffdc67",.78f));
            Sprite("logo",x,y+h*.5f,h,0,4*Sin(3.4f*t));
            for(int j=0;j<3;j++)Spark(x+Sin(t*2.45f+j*2.09f)*h*.77f,y+Cos(t*2.45f+j*2.09f)*h*.46f,6,Paper);
        }
        Vector2 jitter;
        void DrawRoad(bool intro=false)
        {
            float a=mode=="demo"?demoTime:s.phase=="pulse"&&mode=="play"?s.timer:0;
            float q=(shake==2?1:shake==1?.36f:0)*SmoothStep(0,1,a/.45f)*(1-SmoothStep(0,1,(a-1.05f)/.38f));
            jitter=new Vector2(25*q*Sin(49*a),21*q*Sin(54*a+1));
            float zoom=1+.11f*q;
            Push(600+jitter.x,337.5f+jitter.y,q*.6f*Sin(51*a),zoom,zoom);Push(-600,-337.5f,0);
            float punch=s.phase=="slap"?1-SmoothStep(0,1,(s.timer-.04f)/.16f):
                s.phase=="cross"?SmoothStep(0,1,(s.timer-.6f)/.44f):0;
            if(punch>0){float scale=1+.46f*punch;Push(880-124*punch,s.floor-146,0,scale,scale);Push(-880,146-s.floor,0);}
            Background();
            float t=RunModel.DashSeconds-s.power;
            float dash=s.power>0?124*SmoothStep(0,1,t/.73f)*(1-SmoothStep(0,1,(t-RunModel.DashSeconds+.48f)/.48f)):0;
            float offset=s.phase==""?205*(1-SmoothStep(0,1,(s.target-s.d)/850))+dash:0;
            Push(offset,0,0);
            string bridge=world==1?"cakeBridge":"spaceBridge";
            if(s.phase!="") Sprite(bridge,600,s.floor+252,272,1230);
            else{
                foreach(var r in s.roads){
                    float x=RunModel.X+r.x-s.d;
                    if(x+offset>1200||x+r.w+offset<0)continue;
                    Sprite(bridge,x+r.w*.5f,r.y+252,272,r.w);
                    if(r==s.roads[s.roads.Count-1]) FinishLine(RunModel.X+s.target-s.d,r.y);
                }
                if(s.arrived<=0)Critters();
                foreach(var star in s.stars){
                    float x=star.x-s.d+RunModel.X;
                    if(star.got||x+offset< -50||x+offset>1260)continue;
                    Glow(x,star.y,54,C("#ffe987",.87f));
                    Sprite("star",x,star.y+25+3*Sin(clock*5+star.x),54);
                }
            }
            Badge(s.roads[s.roads.Count-1].y,dash,intro);
            if(!intro){
                if(s.phase!="")DrawBattle();else DrawPlayer();
                foreach(var p in sparks)Spark(p.x,p.y,p.life*23,p.tint);
                foreach(var p in s.starPops){
                    float u=(s.age-p.when)/.58f;
                    Label("+25",p.x+22-115*u,p.y-41-63*u,25,C("#622162",1-u*u));
                    Label("+25",p.x+22-115*u,p.y-44-63*u,24,C("#fffd92",1-u*u));
                }
            }
            Pop();if(punch>0){Pop();Pop();}Pop();Pop();
        }
    }
}
