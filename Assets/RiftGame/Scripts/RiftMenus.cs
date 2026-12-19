using UnityEngine;
using static UnityEngine.Mathf;

namespace RiftV9
{
    public sealed partial class RiftGame
    {
        void Caption(string str,float x,float y,int size,Color color)
        {
            Label(str,x,y+2,size,C("#241139",.83f));
            Label(str,x,y,size,color);
        }
        void Pill(float x,float y,float w,float h,string text,bool gold=false,int fontSize=23)
        {
            float r=h*.5f;
            Box(x,y+5,w,h,C("#281341",.88f),r);
            Box(x,y,w,h,C("#fff9ed"),r);
            Box(x+3,y+3,w-6,h-6,C(gold?"#eb8936":"#35216a"),r-3);
            Box(x+4,y+4,w-8,h-12,C(gold?"#ffdc5c":"#5743a6"),r-6);
            if(gold)Label(text,x+w/2,y+h/2-1,fontSize,C("#52234a"));
            else Caption(text,x+w/2,y+h/2-1,fontSize,Paper);
        }
        void IconButton(float cx,float cy,string item)
        {
            Dot(cx,cy+4,28,C("#2c184f"));Dot(cx,cy,28,Paper);Dot(cx,cy,25,C("#34256c"));
            if(item=="help")Label("?",cx,cy-2,33,Paper);
            else if(item=="pause"){
                Box(cx-9,cy-10,6,21,Paper,1);Box(cx+3,cy-10,6,21,Paper,1);
            } else {
                Box(cx-14,cy-5,7,10,Paper);
                Triangle(cx-10,cy-4,cx-2,cy-11,cx-2,cy+11,Paper);
                Triangle(cx-10,cy-4,cx-10,cy+5,cx-2,cy+11,Paper);
                if(!sound) {
                    Line(cx+4,cy-6,cx+15,cy+6,3,Paper);Line(cx+4,cy+6,cx+15,cy-6,3,Paper);
                }else for(int j=0;j<2;j++)for(int i=0;i<9;i++){
                    float a=(i-4.5f)*.18f,r=8+6*j;
                    Line(cx+r*Cos(a),cy+r*Sin(a),cx+r*Cos(a+.18f),cy+r*Sin(a+.18f),2.7f,Paper);
                }
            }
        }
        void SkipButton()=>Pill(1019,24,154,49,"跳過動畫",false,21);
        void DrawRoom()
        {
            DrawBedroom(0,true);
            Box(21,28,177,45,C("#251946",.76f),22);
            Sprite("star",43,68,37);Label("最高分 "+high,126,50,18,Paper);
            Pill(210,26,97,46,"片頭",false,20);
            if(sessionOnly){
                Box(320,28,354,43,C("#251946",.88f),21);
                Label("設定與分數只保留到遊戲關閉",497,49,19,Paper);
            }
            Pill(966,26,76,46,"配樂",false,19);
            IconButton(1081,49,"sound");IconButton(1152,49,"help");
            if(roomWait>0)Pill(800,26,150,46,"暫停 "+CeilToInt(roomWait)+" 秒",false,19);
            Push(353,159,-4);
            Box(-205,-47,410,94,C("#210d54",.52f),36);
            Label("今晚的冒險",0,7,70,C("#2a1641"));
            Label("今晚的冒險",0,3,70,C("#db734f"));
            Label("今晚的冒險",0,-3,70,C("#fff499"));
            Box(-123,46,246,47,C("#44175f"),24);
            Box(-122,42,244,46,C("#d53671"),23);
            Label("選擇你的角色",0,64,25,Paper);Pop();
            for(int i=0;i<4;i++){
                float x=42+i*153,y=506+(hero==i?-10:0);
                bool picked=i==hero;
                if(picked)Glow(x+69,y+64,125,C("#ffe04e",.84f));
                Box(x,y+6,138,145,C("#200e47",.83f),20);
                Box(x,y,138,145,picked?C("#ffe66a"):C("#d7cdff"),20);
                Box(x+4,y+4,130,137,picked?C("#6552b5"):C("#362c70",.98f),16);
                Box(x+7,y+7,124,95,C("#a6aeff",.21f),13);
                Sprite(heroKeys[i],x+69,y+100+(picked?3*Sin(clock*4):0),91);
                Caption(heroNames[i],x+69,y+120,22,Paper);
                if(picked){
                    Dot(x+127,y+7,17,C("#ffdc47"));
                    Line(x+119,y+6,x+125,y+13,4,C("#422266"));Line(x+125,y+13,x+135,y-2,4,C("#422266"));
                }
            }
            Box(776,312,378,215,C("#1f124b",.8f),25);
            Box(776,307,378,214,C("#fff2c6"),24);
            Box(780,311,370,206,C("#362b78"),21);
            Pic(world==1?"cake":"space",965,396,346,147);
            Caption(MapName,965,494,25,Paper);
            Pill(776,552,378,83,"上床睡覺",true,33);
            Triangle(1068,580,1068,607,1089,593,C("#632457"));
        }
        void DrawPanel()
        {
            bool help=mode=="help",songs=mode=="music",pause=mode=="pause";
            Box(0,0,1200,675,C("#120d34",.57f));
            Box(223,106,754,479,C("#200d43",.86f),44);
            Box(224,97,752,479,C("#fff0cb"),43);
            Box(229,102,742,469,C("#251754",.98f),40);
            Box(240,113,720,447,C("#39286c"),33);
            Sprite("star",368,181,54);Sprite("star",832,181,54);
            Caption(help?"怎麼玩？":songs?"遊戲配樂":pause?"暫停":"抵達終點！",600,155,42,C("#ffe379"));
            if(help){
                string[] lines={
                    "按空白鍵或點畫面跳躍，空中還能再跳一次。",
                    "集滿 6 顆星，自動變身衝刺 4.5 秒。",
                    "火球落下就跳，蝙蝠飛高時留在地面。",
                    "躲過兩次攻擊，黑洞出現時連按四下。",
                    "愛心用完會原地復活，按 Esc 回房間。"
                };
                for(int j=0;j<lines.Length;j++)Label(lines[j],600,228+45*j,24,Paper);
                Pill(459,470,282,63,"回房間",true,26);
            }else if(songs){
                string[] slots={"stage3a","stage3b","change"},names={"第三關前段","第三關後段","女王變身"};
                for(int i=0;i<3;i++){
                    Box(321,212+65*i,558,55,C("#201340",.65f),16);
                    Label(names[i],464,239+65*i,24,Paper);
                    string status="內建配樂";
                    if(slots[i]=="change"&&music.HasQueenThemes())status="已載入三段";
                    else if(music.HasMusic(slots[i]))status="已載入原曲";
                    else if(i<2&&music.HasMusic(slots[1-i]))status=i==0?"沿用後段":"沿用前段";
                    else if(i<2&&music.HasMusic(RiftAudio.ChristmasTheme))status="聖誕節版";
                    Label(status,744,239+65*i,22,C("#ffde78"));
                }
                Label("變身配樂依序對應冰霜、烈焰與深淵女王",600,437,21,Paper);
                Pill(459,470,282,63,"回房間",true,26);
            }else if(pause){
                Label("畫面震動",600,219,24,Paper);
                for(int i=0;i<3;i++)Pill(379+151*i,252,139,59,i==0?"關":i==1?"輕":"強",shake==i,24);
                Pill(373,342,215,58,"試看震動",false,22);
                Pill(611,342,215,58,sound?"音效已開":"音效已關",false,22);
                Pill(281,461,192,66,"回房間");
                Pill(504,461,192,66,"再玩一次");
                Pill(727,461,192,66,"繼續",true,27);
            }else{
                Label("第 "+level+" 關    "+MapName,600,224,27,Paper);
                Caption(s.score+" 分",600,294,54,C("#ffe34e"));
                Label("越過 "+s.cleared+" 個缺口     衝刺 "+s.transforms+" 次",600,365,26,Paper);
                Pill(328,425,236,68,"回房間");Pill(629,425,245,68,"下一關",true,28);
                Label("空白鍵前往下一關     Esc 回房間",600,528,20,C("#ddd2ff"));
            }
        }
        void Heart(float x,float y,bool filled)
        {
            var c=C(filled?"#ff5076":"#766589");
            Dot(x-5,y-3,6.5f,c);Dot(x+5,y-3,6.5f,c);
            Triangle(x-11,y,x+11,y,x,y+12,c);if(filled)Dot(x-6,y-5,2,Paper);
        }
        void DrawHud()
        {
            Push(jitter.x*.46f,jitter.y*.46f,0);
            var ink=C("#20164c",.89f);
            Box(50,32,270,48,ink,24);
            if(s.power>0) {
                Box(92,43,210,26,C("#715698"),13);
                Box(92,43,210*s.power/RunModel.DashSeconds,26,C("#ffdf48"),13);
                for(int k=1;k<6;k++)Box(91+35*k,43,3,26,C("#3a2869",.45f));
            }else for(int k=0;k<6;k++){
                float x=106+k*38;
                Dot(x,55,15,Paper);Dot(x,55,12.5f,C("#584675"));
                if(k<s.charge)Sprite("star",x,72,33);
            }
            Sprite("star",59,88,69);
            Box(22,91,209,36,ink,18);
            for(int i=0;i<3;i++)Heart(45+26*i,108,i<s.lives);
            Label(s.score+" 分",168,108,21,Paper);
            if(s.phase!="cross"){
                Box(395,25,413,53,ink,26);
                Label("第 "+level+" 關  "+MapName+"    "+FloorToInt(s.d/10)+" m",603,44,19,Paper);
                Box(420,62,365,7,C("#8977a4"),4);Box(420,62,365*Clamp01(s.d/s.target),7,C("#ffdf3d"),4);
                for(int j=0;j<2;j++){
                    float x=420+365*(j==0?.55f:.8f);
                    Push(x,65,45);
                    Box(-6,-6,12,12,Paper,1);
                    Box(-5,-5,10,10,C(j<s.dodges?"#36f1dc":"#fb4e8c"),1);Pop();
                }
            }
            string prompt=mode=="demo"?"震動試看":s.Prompt();
            if(prompt.Length>0){
                float w=Max(155,prompt.Length*23+42);
                Box(600-w/2,113,w,45,ink,22);
                Label(prompt,600,135,22,Paper);
            }
            IconButton(1075,54,"sound");IconButton(1147,54,"pause");
            Pop();
            if(s.arrived>0||s.power>0||s.landing!=null||mode=="demo")return;
            bool stay=(s.phase=="ready"||s.phase=="throw")&&s.tier==4&&s.dodges==0;
            if(s.phase!=""&&s.phase!="ready"&&s.phase!="throw"&&s.phase!="rush"&&s.phase!="pull")return;
            Sprite(world==1?"pink":"blueKey",1080,649,173,0,0,stay?.6f:1);
            if(stay)Line(1028,623,1132,502,9,C("#ff4351"));
            if(s.phase=="pull"){
                Ring(1080,562,91+6*Sin(clock*19),5,C("#fff995"));
                for(int i=0;i<4;i++)Dot(1032+i*32,447,10,i<s.escape?C("#ffe953"):C("#322263"));
            }
        }
    }
}
