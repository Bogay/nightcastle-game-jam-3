using UnityEngine;
using static UnityEngine.Mathf;

namespace RiftV9
{
    public sealed partial class RiftGame
    {
        // 56 transparent frames at 25 fps. The original transformation, speed
        // trails and return are already composited in each character's WebP.
        const int DashColumns=7, DashWidth=576, DashHeight=324, DashFrames=56;
        const float DashFps=25f;
        static readonly string[] dashSheets={"blueDash","redDash","foxDash","catDash"};

        // Frame numbers are zero-based. The cars repeat [27,36), the running
        // animals [30,41). Fit whole strides into the middle of the boost so
        // the transition out begins on the authored frame, without a jump.
        static int DashFrame(int character,float elapsed)
        {
            int first=character<2?27:30, end=character<2?36:41;
            float start=first/DashFps;
            float finish=RunModel.DashSeconds-(DashFrames-end)/DashFps;
            if(elapsed<start)return Clamp(FloorToInt(elapsed*DashFps),0,first-1);
            if(elapsed>=finish)return Min(DashFrames-1,end+FloorToInt((elapsed-finish)*DashFps));
            int length=end-first;
            int loops=Max(1,RoundToInt((finish-start)*DashFps/length));
            int step=FloorToInt((elapsed-start)/(finish-start)*loops*length);
            return first+Min(step,loops*length-1)%length;
        }

        void DrawDash(float x,float y,float t,bool landing)
        {
            // A long gap can extend the landing glide. Only use the first
            // untransformed steps here, never start another transformation.
            int frame=landing?FloorToInt(Max(0,t-RunModel.DashSeconds)*DashFps)%7:DashFrame(hero,t);
            if(!landing)y=Lerp(s.dashLaunchY,y,SmoothStep(0,1,t/.22f));

            // Track the body, not the transparent canvas or the moving trail.
            // Preserve a little forward motion as the original pose opens up.
            float shift=SmoothStep(0,1,(frame-17)/9f)*(1-SmoothStep(0,1,(frame-42)/7f));
            float pivotX=Lerp(hero<2?428:439,hero<2?539:555,shift);
            float pivotY=Lerp(249,hero<2?331:277,shift);
            const float scale=.56f;
            float cx=x+(480-pivotX)*scale,cy=y-90+(270-pivotY)*scale;
            if(!landing){
                float pulse=1-SmoothStep(0,1,t/.3f);
                if(pulse>0)Ring(x,y-90,34+135*(1-pulse),9*pulse,C("#fff7c3",pulse));
                Glow(x+18*shift,y-90,152,C(streaks[hero],.24f+.3f*pulse));
            }
            Rect src=new Rect(frame%DashColumns*DashWidth,frame/DashColumns*DashHeight,DashWidth,DashHeight);
            Cut(dashSheets[hero],src,cx,cy,960*scale,540*scale);
        }
    }
}
