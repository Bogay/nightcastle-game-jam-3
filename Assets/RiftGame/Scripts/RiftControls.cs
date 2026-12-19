using UnityEngine;

namespace RiftV9
{
    public sealed partial class RiftGame
    {
        void Tap(Vector2 p)
        {
            bool In(float x,float y,float w,float h) => new Rect(x,y,w,h).Contains(p);
            switch(mode){
                case "movie": EndFilm(opening && !In(1019,24,154,49));break;
                case "title": Switch("shrink");music.Tone(660);break;
                case "room":
                    for(int i=0;i<4;i++)if(In(42+153*i,i==hero?496:506,138,150)){Choose(i);return;}
                    if(In(776,552,378,87))Begin(1,true);
                    else if(In(1049,17,62,65))Mute();
                    else if(In(1120,17,64,65)){roomWait=0;Switch("help");}
                    else if(In(961,23,84,56)){roomWait=0;Switch("music");}
                    else if(In(210,26,97,49)){roomWait=0;PlayFilm(0);}
                    else if(In(800,26,150,51))roomWait=0;
                    break;
                case "intro": if(In(1005,12,183,76))EndDream();break;
                case "help":case "music":if(In(459,470,282,68))Room(false);break;
                case "demo":Switch("pause");break;
                case "play":
                    if(In(1044,21,62,66))Mute();
                    else if(In(1116,21,62,66))Switch("pause");
                    else s.Jump();
                    break;
                case "pause":
                    for(int i=0;i<3;i++)if(In(379+151*i,252,139,64)){
                        shake=i;SetPref("shake",i);music.Tone(625);return;
                    }
                    if(In(373,342,215,63)){demoTime=0;Switch("demo");}
                    else if(In(611,342,215,63))Mute();
                    else if(In(281,461,192,71)) Room(false);
                    else if(In(504,461,192,71)) Begin(level);
                    else if(In(727,461,192,71)) Switch("play");
                    break;
                case "result":
                    if(In(328,425,236,73))Room(false);
                    else if(In(629,425,245,73))Begin(level+1);
                    break;
            }
        }
    }
}
