using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace RiftV9
{
    public sealed partial class RiftGame
    {
        const float DreamTurn = 2f * PI;
        static readonly Vector2 DreamCentre = new Vector2(600, 319);
        static readonly string[] DreamNumbers = {"12","1","2","3","4","5","6","7","8","9","10","11"};
        static readonly Vector2[] DreamGlints = {
            new Vector2(0,-155), new Vector2(218,-95), new Vector2(-210,140),
            new Vector2(110,136), new Vector2(-315,-71), new Vector2(302,28)
        };
        static readonly Rect[] DreamChildren = {
            new Rect(269,6,229,477), new Rect(826,116,574,283),
            new Rect(267,522,240,489), new Rect(818,625,578,290)
        };

        static float DreamEase(float value)
        {
            float v = Clamp01(value);
            return v * v * (3f - 2f * v);
        }

        static Vector2 DreamPolar(float a, float r) => new Vector2(Cos(a) * r, Sin(a) * r);

        void DrawTitle(float t, float shrink)
        {
            float p = Clamp01(shrink), q = DreamEase((p - .38f) / .62f), fade = 1 - q;
            if (q > 0) DrawBedroom(0, true);
            if (fade <= 0) return;
            Pic("space", 600 + 16 * Sin(t * .19f), 336 + 9 * Sin(.33f * t), 1248, 702, 0, fade);
            Box(0, 0, 1200, 675, C("#100950", .34f * fade));
            Glow(600, 288, 660, C("#91eaff", .4f * fade));
            Push(600, 298, t * .045f * Rad2Deg);
            for (int i = 0; i < 22; i++)
            {
                float a = DreamTurn * i / 22;
                float x = Cos(a), y = Sin(a), w = i % 3 == 0 ? 67 : 12;
                Triangle(0, 0, 565 * x + 29 * y, 565 * y - 29 * x,
                         565 * x - w * y, 565 * y + w * x, C("#fff8db", .13f * fade));
            }
            Pop();
            for (int j = 0; j < 57; j++)
            {
                float x = (317 * j + 45 + 10 * Cos(t + j)) % 1210;
                float y = 690 - (t * (9 + j % 5 * 3) + j * 137) % 718;
                float u = .5f + .5f * Cos(3 * t + j * 44);
                if (j % 3 == 0)
                {
                    Glow(x, y, 6 + 22 * u, C("#97ecff", .54f * fade));
                    Spark(x, y, 4 + 11 * u, C("#ffffea", fade));
                }
                else Dot(x, y, 1 + 2 * u, C("#ffffff", .78f * fade));
            }
            for (int i = 0; i < 2; i++)
            {
                Push(600, 290, (i == 0 ? -.27f : .27f) * Rad2Deg);
                float a = t * .48f + i * PI;
                float x = 475, y = 0;
                for (int j = 1; j <= 72; j++)
                {
                    float v = j * DreamTurn / 72, nx = 475 * Cos(v), ny = 150 * Sin(v);
                    Line(x, y, nx, ny, 1.5f, C("#f4fcff", .29f * fade));
                    x = nx; y = ny;
                }
                for (int j = 24; j >= 0; j--)
                {
                    float v = a - j * .025f;
                    x = 475 * Cos(v); y = 150 * Sin(v);
                    if (j > 0) Dot(x, y, 3 * (1 - j / 25f), C("#fffbd7", fade));
                    else
                    {
                        Glow(x, y, 32, C("#ffda5e", fade));
                        Spark(x, y, 20, C("#fffce2", fade));
                    }
                }
                Pop();
            }
            float z = 1 + .048f * DreamEase(p / .17f) - 1.048f * DreamEase((p - .17f) / .65f);
            if (z > .002f)
            {
                Push(600, 289 + 8 * Sin(1.9f * t) + 38 * DreamEase(p), 0, z, z);
                Glow(0, 0, 409, C("#ffe8a9"));
                Sprite("logo", 0, 220, 440);
                for (int j = 0; j < DreamGlints.Length; j++)
                {
                    Vector2 v = DreamGlints[j];
                    float u = Pow(.5f + .5f * Cos(3 * t - 1.61f * j), 8);
                    if (u < .01f) continue;
                    Glow(v.x, v.y, 29 * u, C("#fff9c8"));
                    Spark(v.x, v.y, 21 * u, Color.white);
                }
                Pop();
            }
            if (p > 0)
            {
                float r = 285 * (1 - DreamEase((p - .05f) / .7f));
                for (int j = 0; j < 23; j++)
                {
                    float a = DreamTurn * j / 23 + p * .56f;
                    Spark(600 + 1.4f * r * Cos(a), 323 + r * Sin(a), j % 3 == 0 ? 12 : 5,
                          C("#fffaaf", Sin(p * PI)));
                }
                Glow(600, 323, 120, C("#fffbd2", Sin(p * PI)));
                return;
            }
            float cy = 583 + 3 * Sin(t * 3), pulse = (t * 1.25f) % 1;
            Box(414, cy - 28, 372, 68, C("#190946", .7f), 34);
            Box(414, cy - 34, 372, 68, Color.white, 34);
            Box(418, cy - 30, 364, 60, C("#24116d"), 30);
            Box(420, cy - 29, 360, 52, C("#51319c"), 26);
            Ring(469, cy - 8, 7 + 13 * pulse, 2.5f, C("#ffe366", 1 - pulse));
            Color hand = C("#ffe672");
            Box(465, cy - 15, 8, 25, hand, 4);
            Box(465, cy - 3, 27, 21, hand, 7);
            Line(459, cy + 3, 471, cy + 15, 8, hand);
            Dot(459, cy + 3, 4, hand);
            Label("點一下，開始冒險", 620, cy - 1, 29, Color.white);
            Box(554, 630, 92, 29, C("#190946", .77f), 10);
            Label("空白鍵", 600, 644, 18, C("#fff5bd"));
        }

        void DreamKid(float x, float bottom, float height, bool asleep)
        {
            Rect r = DreamChildren[(hero >= 2 ? 2 : 0) + (asleep ? 1 : 0)];
            Cut("kids", r, x, bottom - height * .5f, height * r.width / r.height, height);
        }

        void DreamClock(float t, float alpha = 1)
        {
            float k = 1 + .18f * DreamEase((t - 1.8f) / 2.35f);
            Push(952, 159, 0, k, k);
            Glow(0, 0, 128, C("#ffca73", alpha));
            Dot(0, 5, 86, C("#261436", alpha));
            Dot(0, 0, 85, C("#65304a", alpha));
            Dot(0, 0, 80, C("#ffc668", alpha));
            Dot(0, 0, 73, C("#ab6236", alpha));
            Dot(0, 0, 70, C("#fff2d1", alpha));
            for (int j = 0; j < 12; j++)
                Label(DreamNumbers[j], 55 * Sin(j * PI / 6), -55 * Cos(j * PI / 6), 18, C("#472149", alpha));
            float progress = DreamEase((t - 1.7f) / 2.7f) - 1;
            for (int i = 0; i < 2; i++)
            {
                float a = progress * (i == 0 ? PI / 6 : DreamTurn);
                float length = i == 0 ? 31 : 46, width = i == 0 ? 8 : 5;
                Color ink = C(i == 0 ? "#312749" : "#cc3a57", alpha);
                Line(-7 * Sin(a), 7 * Cos(a), length * Sin(a), -length * Cos(a), width, ink);
                Dot(length * Sin(a), -length * Cos(a), width * .5f, ink);
            }
            Dot(0, 0, 6, C("#ff942a", alpha));
            Pop();
        }

        void DreamRoom(float t)
        {
            Pic("room", 600, 337.5f, 1200, 675);
            if (t > 1) Box(0, 0, 1200, 675, C("#0f0633", .22f * DreamEase((t - 1) / 1.6f)));
            DreamClock(t);
        }

        void DrawBedroom(float t, bool choosing)
        {
            if (dreamGlass == null) dreamGlass = new DreamGlass();
            DreamRoom(choosing ? 0 : t);
            if (choosing) DreamKid(696, 589 - 2.5f * (1 - Cos(clock * 2.3f)), 183, false);
            else if (t < 1.13f)
            {
                float u = DreamEase(t / 1.16f);
                DreamKid(696 - 356 * u, 444 + 145 * (1 - u) - 106 * Sin(PI * u), 183, false);
            }
            else
            {
                DreamKid(308, 444, 116 + Sin(t * 3) * 2, true);
                for (int j = 0; j < 3; j++)
                {
                    float v = (t * .58f + j / 3f) % 1;
                    Label("z", 213 + v * 49, 332 - v * 99, (int)(16 + v * 20), C("#fff4b7", 1 - v));
                }
            }
        }

        // Each piece shares its jagged edges with its neighbours. Triangulate once,
        // keeping the original room coordinates for both geometry and texture UVs.
        sealed class DreamGlass
        {
            public sealed class Edge
            {
                public Vector2[] points;
                public float start, span;
                public bool branch, cross;
            }
            public sealed class Piece
            {
                public Vector2[] rim, triangles;
                public Vector2 centre;
                public float speed, spin, radius;
            }
            public readonly List<Edge> edges = new List<Edge>(220);
            public readonly List<Piece> pieces = new List<Piece>(85);

            Vector2[] MakeEdge(Vector2 a, Vector2 b, int seed, bool cross)
            {
                Vector2 d = b - a;
                Vector2 wobble = new Vector2(-d.y, d.x) * ((cross ? .1f : .061f) * Cos(seed * 2.04f));
                var edge = new Edge {
                    points = new[] {a, a + .34f * d + wobble, a + .54f * d - .38f * wobble,
                                    a + .77f * d + .67f * wobble, b},
                    start = (a - DreamCentre).magnitude / 910 + .048f * (seed % 4) + (cross ? .065f : 0),
                    span = d.magnitude / (cross ? 1420 : 890), cross = cross
                };
                edges.Add(edge);
                if (!cross && seed % 3 != 1 && seed % 5 != 0)
                {
                    Vector2 p = edge.points[2], radial = p - DreamCentre;
                    float len = Min(56, radial.magnitude * .18f);
                    float angle = Atan2(radial.y, radial.x) + (seed % 2 == 0 ? -.87f : .87f);
                    edges.Add(new Edge {
                        points = new[] {p, p + DreamPolar(angle + .18f, len * .41f),
                            p + DreamPolar(angle - .03f, len * .68f), p + DreamPolar(angle + .15f, len)},
                        start = edge.start + edge.span * .54f, span = .068f, branch = true
                    });
                }
                return edge.points;
            }

            public DreamGlass()
            {
                const int count = 17;
                int[] radii = {0, 98, 215, 358, 535, 1150};
                var points = new Vector2[count, 6];
                var rays = new Vector2[count, 6][];
                var rings = new Vector2[count, 6][];
                for (int i = 0; i < count; i++)
                {
                    float a = DreamTurn * i / count + .08f * Sin(i * 73);
                    for (int j = 0; j < 6; j++)
                        points[i,j] = DreamCentre + DreamPolar(a + .083f * Sin(i * 31 + j * 49),
                                    radii[j] * (1 + .12f * Sin(i * 14 + j * 77)));
                }
                for (int i = 0; i < count; i++)
                    for (int j = 1; j < 6; j++)
                    {
                        rays[i,j] = MakeEdge(points[i,j-1], points[i,j], i * 5 + j, false);
                        rings[i,j] = MakeEdge(points[i,j], points[(i+1)%count,j], i * 5 + j + 1, true);
                    }
                for (int i = 0; i < count; i++)
                    for (int j = 1; j < 6; j++)
                    {
                        var polygon = new List<Vector2>(16);
                        for (int k = 0; k < 4; k++) polygon.Add(rays[i,j][k]);
                        for (int k = 0; k < 4; k++) polygon.Add(rings[i,j][k]);
                        for (int k = 4; k > 0; k--) polygon.Add(rays[(i+1)%count,j][k]);
                        if (j > 1) for (int k = 4; k > 0; k--) polygon.Add(rings[i,j-1][k]);
                        var rim = ClipToRoom(polygon);
                        if (rim.Count < 3) continue;
                        Vector2 lo = rim[0], hi = lo;
                        foreach (Vector2 p in rim) { lo = Vector2.Min(lo,p); hi = Vector2.Max(hi,p); }
                        pieces.Add(new Piece {
                            rim = rim.ToArray(), triangles = VisibleTriangles(polygon),
                            centre = (lo + hi) * .5f, radius = (hi - lo).magnitude * .5f,
                            speed = 1.15f + .36f * Sin(i * 28 + j), spin = Cos(i * 17 + j) * 1.92f * Rad2Deg
                        });
                    }
            }

            static float Distance(Vector2 p, int side)
            {
                return side == 0 ? p.x : side == 1 ? 1200 - p.x : side == 2 ? p.y : 675 - p.y;
            }

            static List<Vector2> ClipToRoom(List<Vector2> poly)
            {
                for (int side = 0; side < 4 && poly.Count >= 3; side++)
                    poly = Clip(poly, side);
                return poly;
            }

            // A concave rim may intersect the top of the room several times.
            // Clip the convex triangles individually to preserve separate islands.
            static Vector2[] VisibleTriangles(List<Vector2> polygon)
            {
                Vector2[] all = Triangulate(polygon);
                bool clipped = false;
                foreach (var p in all)
                    if (p.x < 0 || p.x > 1200 || p.y < 0 || p.y > 675) { clipped = true; break; }
                if (!clipped) return all;
                var visible = new List<Vector2>(all.Length);
                for (int i = 0; i < all.Length; i += 3)
                {
                    var cut = ClipToRoom(new List<Vector2>(3){all[i], all[i+1], all[i+2]});
                    for (int j = 2; j < cut.Count; j++)
                    {
                        visible.Add(cut[0]); visible.Add(cut[j-1]); visible.Add(cut[j]);
                    }
                }
                return visible.ToArray();
            }

            static List<Vector2> Clip(List<Vector2> poly, int side)
            {
                var result = new List<Vector2>(poly.Count + 2);
                Vector2 a = poly[poly.Count-1];
                float da = Distance(a, side);
                foreach (Vector2 b in poly)
                {
                    float db = Distance(b, side);
                    if ((da < 0) != (db < 0)) result.Add(Vector2.Lerp(a, b, da / (da - db)));
                    if (db >= 0) result.Add(b);
                    a = b; da = db;
                }
                return result;
            }

            static float Turn(Vector2 a, Vector2 b, Vector2 c)
                => (b.x-a.x)*(c.y-a.y) - (c.x-a.x)*(b.y-a.y);

            static Vector2[] Triangulate(List<Vector2> poly)
            {
                var tris = new List<Vector2>(3 * (poly.Count-2));
                while (poly.Count > 2)
                {
                    int n = poly.Count;
                    for (int i = 0; i < n; i++)
                    {
                        Vector2 a = poly[(i+n-1)%n], b = poly[i], c = poly[(i+1)%n];
                        float area = Turn(a,b,c);
                        if (Abs(area) < .0001f) { poly.RemoveAt(i); break; }
                        if (area < 0) continue;
                        bool clear = true;
                        foreach (Vector2 v in poly)
                        {
                            if (v == a || v == b || v == c) continue;
                            if (Turn(a,b,v) >= 0 && Turn(b,c,v) >= 0 && Turn(c,a,v) >= 0)
                            { clear = false; break; }
                        }
                        if (!clear) continue;
                        tris.Add(a); tris.Add(b); tris.Add(c);
                        poly.RemoveAt(i);
                        break;
                    }
                    if (n == poly.Count) break;
                }
                return tris.ToArray();
            }
        }

        DreamGlass dreamGlass;

        void DreamIce(Vector2 a, Vector2 b, float width, float strength)
        {
            Line(a.x,a.y,b.x,b.y, 17 * width, C("#854dff", .24f * strength));
            Line(a.x,a.y,b.x,b.y, 7 * width, C("#579fff", .62f * strength));
            Line(a.x,a.y,b.x,b.y, 3.4f * width, C("#86faff", strength));
            Line(a.x,a.y,b.x,b.y, 1.4f * width, C("#ffffff", strength));
        }

        void DreamCracks(float f)
        {
            DreamRoom(4.5f);
            Box(0, 0, 1200, 675, C("#0c0736", .22f * f));
            foreach (var edge in dreamGlass.edges)
            {
                if (f <= edge.start) continue;
                Vector2[] pts = edge.points;
                float progress = (f - edge.start) / edge.span * (pts.Length - 1);
                for (int k = 1; k < pts.Length; k++)
                {
                    float u = progress - k + 1;
                    Vector2 a = pts[k-1], b = Vector2.Lerp(a, pts[k], u);
                    if (Max(a.x,b.x) < -12 || Min(a.x,b.x) > 1212 ||
                        Max(a.y,b.y) < -12 || Min(a.y,b.y) > 687) break;
                    DreamIce(a, b, edge.branch ? .49f : 1, edge.branch ? .72f : .95f);
                    if (u >= 1) continue;
                    if (!edge.cross && !edge.branch)
                    {
                        Glow(b.x, b.y, 18, C("#94faff"));
                        Spark(b.x, b.y, 7, Color.white);
                    }
                    break;
                }
            }
        }

        void DreamScatter(float u)
        {
            float fade = 1 - DreamEase((u - .34f) / .66f), size = 1 - .72f * u;
            Color tint = C("#0d0635", fade * .39f);
            // Batch the textured faces together, then their tint and glowing rims.
            for (int pass = 0; pass < 2; pass++)
            {
                foreach (var piece in dreamGlass.pieces)
                {
                    Vector2 p = piece.centre;
                    float q = u * u * piece.speed, r = piece.radius * size + 14;
                    Vector2 pos = p + (p - DreamCentre) * (q * 1.6f) + new Vector2(0, 420 * q);
                    if (pos.x < -r || pos.x > 1200 + r || pos.y < -r || pos.y > 675 + r) continue;
                    Push(pos.x, pos.y, piece.spin * q, size, size);
                    Push(-p.x, -p.y, 0);
                    Vector2[] v = piece.triangles;
                    for (int j = 0; j < v.Length; j += 3)
                    {
                        Vector2 a = v[j], b = v[j+1], c = v[j+2];
                        if (pass == 0) RoomTriangle(a,b,c,fade);
                        else Triangle(a.x,a.y,b.x,b.y,c.x,c.y,tint);
                    }
                    if (pass == 1)
                        for (int j = 0; j < piece.rim.Length; j++)
                        {
                            Vector2 a = piece.rim[j], b = piece.rim[(j+1)%piece.rim.Length];
                            if (Max(a.x,b.x) < .01f || Min(a.x,b.x) > 1199.99f ||
                                Max(a.y,b.y) < .01f || Min(a.y,b.y) > 674.99f) continue;
                            DreamIce(a, b, 1, .88f * fade);
                        }
                    Pop();
                    Pop();
                }
                if (pass == 0 && u < .3f)
                {
                    Push(952 + 580*u*u, 159 + 165*u*u, -84*u*u, size, size);
                    Push(-952, -159, 0);
                    DreamClock(4.5f, 1 - DreamEase(u / .3f));
                    Pop(); Pop();
                }
            }
        }

        void DreamBreak(float t)
        {
            if (dreamGlass == null) dreamGlass = new DreamGlass();
            float f = Clamp01((t - 4.5f) / .78f), u = Clamp01((t - 5.28f) / 1.18f);
            if (u <= 0) DreamCracks(f);
            else DreamScatter(u);
            float alpha = (.62f + .38f * f) * (1 - DreamEase(u / .47f));
            Glow(600, 319, 83 + 61 * f, C("#996bff", alpha));
            Glow(600, 319, 46 + 37 * f, C("#93f7ff", alpha));
            Spark(600, 319, 25 + 31 * f, C("#ffffff", alpha));
            Color burst = C("#e4ffff", 1 - DreamEase(u / .72f));
            for (int j = 0; j < 23; j++)
            {
                float a = DreamTurn * j / 23 + .04f * Sin(3 * j);
                float r = 27 + f * (52 + 157 * (.5f + .5f * Sin(31 * j))) + 180 * u;
                Spark(600 + r * Cos(a), 319 + r * Sin(a),
                      (2 + 5 * f) * (.7f + .3f * Sin(j * 2.43f + t * 8)), burst);
            }
        }

        void DrawDream(float t)
        {
            if (t < 4.5f) { DrawBedroom(t, false); return; }
            if (t >= 9.98f) { DreamArrival(t); return; }
            Box(0, 0, 1200, 675, C("#020113"));
            if (t < 8.86f)
            {
                float r = 265 * DreamEase((t - 5.18f) / 1.3f) * (1 - DreamEase((t - 8.08f) / .78f));
                if (r > 3) Vortex(600, 318, r, t);
                if (t < 6.46f) DreamBreak(t);
                if (t < 8.5f)
                {
                    float u = DreamEase((t - 5.32f) / 3.3f), pull = DreamEase((t - 5.3f) / .4f);
                    float a = PI - .42f + u * DreamTurn * 1.45f, radius = 278 * (1 - u);
                    float x = Lerp(308, 600 + Cos(a) * radius, pull);
                    float y = Lerp(386, 318 + Sin(a) * radius, pull);
                    Push(x, y, u * 720, 1 - u * .95f, 1 - u * .95f);
                    if (t < 5.65f) DreamKid(0, 58, 116, true);
                    else DreamKid(0, 97, 194, false);
                    Pop();
                }
            }
            if (t > 8.45f)
            {
                float u = DreamEase((t - 8.45f) / .75f);
                float y = 319 - 505 * DreamEase((t - 9.36f) / .62f);
                Glow(600, 319, 305 * u + 1, C("#68d6ff"));
                for (int j = 0; j < 25; j++)
                {
                    float a = DreamTurn * j / 25 + t * .6f;
                    Spark(600 + 309 * u * Cos(a), 319 + 263 * u * Sin(a), 13, C("#ffe96d"));
                }
                Glow(600, y, 196 * u, C("#fffbb2", .75f));
                Sprite(HeroKey, 600, y + 148 * u, 296 * u);
            }
        }

        void DreamArrival(float t)
        {
            DrawRoad(true);
            const float x = RunModel.X;
            float u = Clamp01((t - 10) / 1.36f), y = -40 + 511 * u * u;
            if (t < 11.36f) DrawRunner(x, y, 158, 4);
            else
            {
                Push(x, 471, 0, 1, .15f);
                Dot(0, 0, 66, C("#220c64", .35f));
                Pop();
                StrideFrame(x, 471, 0);
            }
            Box(0, 0, 1200, 675, C("#020113", 1 - DreamEase((t - 9.98f) / .43f)));
            if (t < 11.36f) return;
            float p = Clamp01((t - 11.36f) / .74f);
            Glow(x, 420, 210, C("#fffec7", 1 - p));
            Color sparkle = C("#ffffb5", 1 - p);
            for (int j = 0; j < 20; j++)
                Spark(x + 198 * p * Cos(j * 2.4f), 467 - 130 * p * Abs(Sin(j * 2.4f)), 14, sparkle);
        }
    }
}
