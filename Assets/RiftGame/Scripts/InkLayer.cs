using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace RiftV9
{
    // One uGUI mesh per consecutive texture, retained between frames.
    [AddComponentMenu("")]
    public sealed class InkLayer : MaskableGraphic
    {
        readonly List<UIVertex> verts = new List<UIVertex>(128);
        readonly List<int> tris = new List<int>(192);
        Texture atlas;
        public override Texture mainTexture => atlas != null ? atlas : Texture2D.whiteTexture;
        internal int Count => verts.Count;

        internal void Begin(Texture next)
        {
            verts.Clear();
            tris.Clear();
            if (atlas != next) { atlas = next; SetMaterialDirty(); }
            SetVerticesDirty();
        }

        internal void Vertex(Vector2 pos, Color32 color, float u = .5f, float v = .5f)
        {
            UIVertex point = UIVertex.simpleVert;
            point.position = new Vector3(pos.x, -pos.y, 0);
            point.color = color;
            point.uv0 = new Vector4(u, v, 0, 0);
            verts.Add(point);
        }
        internal void Face(int a,int b,int c)
        {
            tris.Add(a); tris.Add(b); tris.Add(c);
        }
        protected override void OnPopulateMesh(VertexHelper vh)
        {
            vh.Clear();
            vh.AddUIVertexStream(verts, tris);
        }
    }
}
