using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using static UnityEngine.Mathf;

namespace RiftV9
{
    public sealed partial class RiftGame
    {
        static readonly Dictionary<string,Rect> crops = new Dictionary<string,Rect> {
            ["star"] = new Rect(54,82,1141,1105),
            ["cakeBridge"] = new Rect(54,102,1873,633),
            ["pink"] = new Rect(86,78,1069,1109),
            ["space"] = new Rect(0,0,1672,941),
            ["ascend"] = new Rect(42,10,1453,985),
            ["blueKey"] = new Rect(62,66,1109,1133),
            ["cat"] = new Rect(42,34,1057,1221),
            ["spaceBridge"] = new Rect(58,142,1865,557),
            ["fox"] = new Rect(106,6,1081,1173),
            ["blue"] = new Rect(150,54,1009,1101),
            ["red"] = new Rect(142,34,985,1185),
            ["cake"] = new Rect(0,0,1672,941),
            ["room"] = new Rect(0,0,1672,941),
            ["kids"] = new Rect(0,0,1536,1024),
            ["catRun"] = new Rect(0,0,1536,1024),
            ["blueRun"] = new Rect(0,0,1536,1024),
            ["foxRun"] = new Rect(0,0,1536,1024),
            ["redRun"] = new Rect(0,0,1536,1024),
            ["logo"] = new Rect(0,0,1536,1024),
            ["bat"] = new Rect(16,145,1222,945),
            ["violet"] = new Rect(162,24,932,1198),
            ["frost"] = new Rect(146,4,951,1241),
            ["inferno"] = new Rect(0,0,1254,1252),
            ["abyss"] = new Rect(0,0,1254,1254),
            ["wingPoses"] = new Rect(0,0,1774,887),
            ["wingTurn"] = new Rect(0,0,1774,887),
            ["sleepy"] = new Rect(0,0,1774,887),
        };

        readonly Dictionary<string,Texture2D> textures = new Dictionary<string,Texture2D>();
        readonly List<InkLayer> pages = new List<InkLayer>(80);
        readonly List<Text> labels = new List<Text>(50);
        readonly Stack<Matrix4x4> matrices = new Stack<Matrix4x4>(16);
        Matrix4x4 matrix;
        RectTransform viewport;
        Font typeface;
        InkLayer current;
        int pageCount, textCount, sequence;
        static readonly Color Paper = new Color(1,.991f,.958f);
        static readonly Dictionary<string,Color> colors = new Dictionary<string,Color>();
        static Color C(string hex,float alpha=1)
        {
            if (!colors.TryGetValue(hex, out var value)) {
                if (!ColorUtility.TryParseHtmlString(hex.StartsWith("#") ? hex : "#" + hex, out value)) value = Color.white;
                colors[hex]=value;
            }
            value.a *= Clamp01(alpha);
            return value;
        }
        void InitScreen()
        {
            var screen = new GameObject("夢境畫面", typeof(RectTransform), typeof(Canvas));
            screen.transform.SetParent(transform,false);
            var canvas = screen.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 5;
            var port = new GameObject("16 × 9",typeof(RectTransform),typeof(RectMask2D));
            viewport=(RectTransform)port.transform;
            viewport.SetParent(canvas.transform,false);
            viewport.sizeDelta = new Vector2(1200,675);
            typeface = Resources.Load<Font>("Rift/Fonts/Huninn");
            if(!typeface) typeface=Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        }
        float Scale => Max(.001f, Min(Screen.width / 1200f, Screen.height / 675f));
        void BeginScreen()
        {
            viewport.localScale=Vector3.one * Scale;
            matrices.Clear();
            matrix=Matrix4x4.identity;
            pageCount=textCount=sequence=0;
            current=null;
        }
        void EndScreen()
        {
            for(int i=pageCount;i<pages.Count;i++) if(pages[i].gameObject.activeSelf) pages[i].gameObject.SetActive(false);
            for(int i=textCount;i<labels.Count;i++) if(labels[i].gameObject.activeSelf) labels[i].gameObject.SetActive(false);
        }
        T Make<T>() where T:Graphic
        {
            var node=new GameObject(typeof(T).Name,typeof(RectTransform),typeof(CanvasRenderer),typeof(T));
            var graphic=node.GetComponent<T>();
            var tr=graphic.rectTransform;
            tr.SetParent(viewport,false);
            tr.pivot=tr.anchorMin=tr.anchorMax=new Vector2(0,1);
            tr.sizeDelta=new Vector2(1200,675);
            tr.anchoredPosition=Vector2.zero;
            graphic.raycastTarget=false;
            return graphic;
        }
        void Order(Graphic g)
        {
            if(!g.gameObject.activeSelf)g.gameObject.SetActive(true);
            if(g.transform.GetSiblingIndex()!=sequence) g.transform.SetSiblingIndex(sequence);
            sequence++;
        }
        InkLayer Batch(Texture atlas=null)
        {
            if(!atlas) atlas=Texture2D.whiteTexture;
            if(current && current.mainTexture==atlas && current.Count<58000) return current;
            if(pageCount==pages.Count) pages.Add(Make<InkLayer>());
            current=pages[pageCount++];
            Order(current);current.Begin(atlas);
            return current;
        }
        Vector2 Pt(float x,float y) => new Vector2(matrix.m00*x+matrix.m01*y+matrix.m03,matrix.m10*x+matrix.m11*y+matrix.m13);
        void Push(float cx,float cy,float angleDeg,float scaleX=1,float scaleY=1)
        {
            matrices.Push(matrix);
            matrix*=Matrix4x4.TRS(new Vector3(cx,cy,0),Quaternion.AngleAxis(angleDeg,Vector3.forward),new Vector3(scaleX,scaleY,1));
        }
        void Pop() { matrix=matrices.Pop(); }
        void Label(string text,float cx,float cy,int size,Color color)
        {
            if(string.IsNullOrEmpty(text)||color.a<=.001f)return;
            current=null;
            if(textCount==labels.Count) {
                var nt=Make<Text>();
                nt.rectTransform.pivot = Vector2.one*.5f;
                nt.rectTransform.sizeDelta = new Vector2(2290,320);
                nt.font = typeface;
                nt.alignment = TextAnchor.MiddleCenter;
                nt.horizontalOverflow=HorizontalWrapMode.Overflow;
                nt.verticalOverflow=VerticalWrapMode.Overflow;
                nt.supportRichText=false;
                nt.fontStyle=FontStyle.Bold;
                labels.Add(nt);
            }
            var txt=labels[textCount++];
            Order(txt);
            var p=Pt(cx,cy);
            var tr=txt.rectTransform;
            tr.anchoredPosition=new Vector2(p.x,-p.y);
            tr.localScale=new Vector3(new Vector2(matrix.m00,matrix.m10).magnitude*.5f,new Vector2(matrix.m01,matrix.m11).magnitude*.5f,1);
            tr.localRotation=Quaternion.Euler(0,0,-Atan2(matrix.m10,matrix.m00)*Rad2Deg);
            txt.color=color;txt.fontSize=Max(1,size*2);
            txt.text=text.Replace('　',' ').Replace('！','!').Replace('？','?').Replace('，',',');
        }
        Texture2D Art(string key)
        {
            if(!textures.TryGetValue(key,out var res))
            {
                var path=key.EndsWith("Stride")||key.EndsWith("Wing")||key.EndsWith("Dash") ? "Motion/" :
                     key.EndsWith("0")||key.EndsWith("1") ? "Auras/" : "Art/";
                res=Resources.Load<Texture2D>("Rift/"+path+key);
                textures[key]=res;
            }
            return res;
        }
        void Sprite(string key,float x,float bottom,float height,float width=0,float deg=0,float alpha=1)
        {
            if(!crops.TryGetValue(key,out Rect cut)) {
                Pic(key,x,bottom-height*.5f,width==0?height:width,height,deg,alpha);return;
            }
            if(width==0||width==-1)width=(width<0?-1:1)*cut.width*height/cut.height;
            Cut(key,cut,x,bottom-height*.5f,width,height,deg,alpha);
        }
        void Pic(string key,float x,float y,float w,float h,float deg=0,float alpha=1)
        {
            if(key.EndsWith("Aura")) {
                int index=(int)(clock*20)%40;
                string set=key.Substring(0,key.Length-4)+(index/20);
                Cut(set,new Rect(index%5*352, index%20/5*352,352,352),x,y,w,h,deg,alpha);
            } else Pic(Art(key),x,y,w,h,deg,alpha);
        }
        void Pic(Texture tex,float x,float y,float w,float h,float deg=0,float alpha=1)
        {
            if(tex) Blit(tex,0,1,1,0,x,y,w,h,deg,alpha);
        }
        void Cut(string key,Rect source,float x,float y,float w,float h,float deg=0,float alpha=1)
        {
            Texture tex=Art(key);
            if(tex) Blit(tex,(source.xMin+.35f)/tex.width,1-(source.yMin+.35f)/tex.height,
                (source.xMax-.35f)/tex.width,1-(source.yMax-.35f)/tex.height,x,y,w,h,deg,alpha);
        }
        void Blit(Texture tex,float u0,float v0,float u1,float v1,float x,float y,float w,float h,float deg,float alpha)
        {
            if(alpha<=0||w==0||h==0)return;
            var b=Batch(tex);int n=b.Count;
            Color32 c=new Color(1,1,1,Clamp01(alpha));
            float a=deg*Deg2Rad, cs=Cos(a)*.5f,sn=Sin(a)*.5f,dx=w*cs,dy=w*sn,ex=-h*sn,ey=h*cs;
            b.Vertex(Pt(x-dx-ex,y-dy-ey),c,u0,v0);
            b.Vertex(Pt(x+dx-ex,y+dy-ey),c,u1,v0);
            b.Vertex(Pt(x+dx+ex,y+dy+ey),c,u1,v1);
            b.Vertex(Pt(x-dx+ex,y-dy+ey),c,u0,v1);
            b.Face(n,n+1,n+2);b.Face(n+2,n+3,n);
        }
        void RoomTriangle(Vector2 a, Vector2 b, Vector2 c,float alpha)
        {
            var p=Batch(Art("room")); int n=p.Count;
            Color32 tint=new Color(1,1,1,Clamp01(alpha));
            p.Vertex(Pt(a.x,a.y),tint,a.x/1200,1-a.y/675);
            p.Vertex(Pt(b.x,b.y),tint,b.x/1200,1-b.y/675);
            p.Vertex(Pt(c.x,c.y),tint,c.x/1200,1-c.y/675);
            p.Face(n,n+1,n+2);
        }
        void Triangle(float x1,float y1,float x2,float y2,float x3,float y3,Color c)
        {
            var b=Batch();int n=b.Count;
            b.Vertex(Pt(x1,y1),c);b.Vertex(Pt(x2,y2),c);b.Vertex(Pt(x3,y3),c);
            b.Face(n,n+1,n+2);
        }
        void Quad(float ax,float ay,float bx,float by,float cx,float cy,float dx,float dy,Color c)
        {
            var b=Batch();int n=b.Count;
            b.Vertex(Pt(ax,ay),c);b.Vertex(Pt(bx,by),c);b.Vertex(Pt(cx,cy),c);b.Vertex(Pt(dx,dy),c);
            b.Face(n,n+1,n+2);b.Face(n+2,n+3,n);
        }
        void Line(float x1,float y1,float x2,float y2,float thickness,Color c)
        {
            float dx=x2-x1,dy=y2-y1, k=thickness*.5f/Max(.0001f,Sqrt(dx*dx+dy*dy));
            float rx=dy*k,ry=-dx*k;
            Quad(x1+rx,y1+ry,x2+rx,y2+ry,x2-rx,y2-ry,x1-rx,y1-ry,c);
        }
        void Box(float x,float y,float w,float h,Color c,float radius=0)
        {
            if(w<=0||h<=0||c.a<=0)return;
            float r=Min(radius, Min(w,h)*.5f);
            if(r<.5f){Quad(x,y,x+w,y,x+w,y+h,x,y+h,c);return;}
            var b=Batch();int n=b.Count;
            b.Vertex(Pt(x+w*.5f,y+h*.5f),c);
            for(int i=0;i<4;i++){
                float cx=x+(i==0||i==3?w-r:r),cy=y+(i<2?h-r:r);
                for(int j=0;j<=8;j++){
                    float a=(8*i+j)*PI/16;
                    b.Vertex(Pt(cx+r*Cos(a),cy+r*Sin(a)),c);
                    b.Face(n,b.Count-1,i==3&&j==8?n+1:b.Count);
                }
            }
        }
        void Disc(float x,float y,float r,Color c,bool fade)
        {
            if(r<=0||c.a<=0)return;
            int steps=r>40?48:r>7?24:10;
            var b=Batch();int n=b.Count;b.Vertex(Pt(x,y),c);
            if(fade)c.a=0;
            for(int i=0;i<steps;i++){
                float a=i*(PI*2/steps);
                b.Vertex(Pt(x+r*Cos(a),y+r*Sin(a)),c);
                b.Face(n,n+i+1,n+1+((i+1)%steps));
            }
        }
        void Dot(float x,float y,float radius,Color c)=>Disc(x,y,radius,c,false);
        void Glow(float x,float y,float radius,Color c)=>Disc(x,y,radius,c,true);
        void Ring(float x,float y,float radius,float thickness,Color c)
        {
            if(radius<=0||thickness<=0||c.a<=0)return;
            int steps=radius>110?88:radius>28?48:24;
            var b=Batch();int n=b.Count;
            float lo=Max(0,radius-thickness*.5f),hi=radius+thickness*.5f;
            for(int i=0;i<steps;i++) {
                float a=i*(2*PI/steps),cs=Cos(a),sn=Sin(a);
                b.Vertex(Pt(x+cs*lo,y+sn*lo),c);b.Vertex(Pt(x+cs*hi,y+sn*hi),c);
                int p=n+i*2,q=n+(i+1)%steps*2;
                b.Face(p,p+1,q+1);b.Face(q+1,q,p);
            }
        }
        void Spark(float x,float y,float radius,Color c)
        {
            float r=radius,k=radius*.22f;
            Quad(x,y-r,x+k,y,x,y+r,x-k,y,c);
            Quad(x-r,y,x,y-k,x+r,y,x,y+k,c);
        }
    }
}
