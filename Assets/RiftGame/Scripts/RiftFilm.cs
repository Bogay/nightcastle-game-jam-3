using System;
using System.Collections.Generic;
using UnityEngine;

namespace RiftV9
{
    // Original silent films, decoded one JPEG at a time. The packed frames work
    // in native and Web players without depending on a platform video codec.
    internal sealed class RiftFilm : IDisposable
    {
        byte[] data;
        int frameCount, shown;
        readonly Dictionary<int,byte[]> buffers=new Dictionary<int,byte[]>();
        public Texture2D Frame { get; private set; }

        internal bool Open(string key)
        {
            Close();
            var clip=Resources.Load<TextAsset>("Rift/Films/"+key);
            if(!clip)return false;
            data=clip.bytes;
            Resources.UnloadAsset(clip);
            if(data==null||data.Length<12)return false;
            frameCount=BitConverter.ToInt32(data,0);
            if(frameCount<1||frameCount>1200||data.Length<(frameCount+2)*4)return false;
            Frame=new Texture2D(2,2,TextureFormat.RGB24,false);
            Frame.wrapMode=TextureWrapMode.Clamp;
            shown=-1;
            return Sample(0);
        }
        internal bool Sample(float time)
        {
            int n=(int)(time*20);
            if(n<0||n>=frameCount||data==null)return false;
            if(shown==n)return true;
            int a=BitConverter.ToInt32(data,4*n+4), b=BitConverter.ToInt32(data,4*n+8);
            if(a<0||b<=a||b>data.Length)return false;
            // Re-use a buffer for repeated identical frame sizes.
            if(!buffers.TryGetValue(b-a,out byte[] jpg)){
                if(buffers.Count>=5) buffers.Clear();
                buffers[b-a]=jpg=new byte[b-a];
            }
            Buffer.BlockCopy(data,a,jpg,0,b-a);
            shown=n;
            return ImageConversion.LoadImage(Frame,jpg,false);
        }
        public void Close()
        {
            if(Frame)UnityEngine.Object.Destroy(Frame);
            Frame=null;data=null;buffers.Clear();frameCount=0;
        }
        public void Dispose()=>Close();
    }
}
