using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace RiftV9
{
    public sealed partial class RiftGame
    {
        // Positions use the original 1200 x 675 stage. Only the canvas adapter uses degrees.
        const float Turn = 2f * PI;
        static float CombatEase(float t) => SmoothStep(0f, 1f, t);

        static readonly (string key, string glow, string hot, float fx, float fy,
                         float eyeL, float eyeR, float eyeY, float cheekX, float cheekY)[] CombatForms =
        {
            ("bat", "#ab28f6", "#fff9cb", .05f, -.27f, -.053f, .204f, 0, -.158f, .065f),
            ("violet", "#ff50ce", "#fff1b5", -.235f, -.175f, -.026f, .091f, -.132f, -.101f, -.105f),
            ("frost", "#37ddff", "#edffff", -.243f, -.087f, -.012f, .106f, -.138f, -.105f, -.097f),
            ("inferno", "#ff521c", "#ffec83", -.24f, -.085f, -.002f, .095f, -.134f, -.103f, -.097f),
            ("abyss", "#ff0644", "#ffce85", -.232f, -.108f, -.107f, -.018f, -.146f, -.109f, -.069f)
        };

        static readonly float[] HopStops = {1450, 1298, 1204, 1128, 1064, 1009, 962};
        static readonly float[] HopAir = {.34f, .32f, .35f, .31f, .33f, .36f};
        static readonly Vector2[] HandReach =
        {
            new Vector2(25, -7), new Vector2(24, -12), new Vector2(21, -8), new Vector2(23, -5)
        };

        string BattleHint() => s.BattleText();

        void DrawBattle()
        {
            float t = s.timer, g = s.floor, x = RunModel.X, y = s.y, h = 175;
            int pose = s.on < 0 ? (s.vy < 0 ? 3 : 4) : 1;
            float shade = 0;
            switch (s.phase)
            {
                case "summon": shade = .29f * CombatEase((t - .28f) / .62f); break;
                case "pulse": shade = .29f + .39f * CombatEase(t / .53f) - .36f * CombatEase((t - .86f) / .57f); break;
                case "pull":
                case "cross": shade = .32f; break;
                case "slap": shade = .32f * (1 - CombatEase((t - .16f) / .68f)); break;
            }
            if (shade > 0) Box(-100, -100, 1400, 875, C("#0c032e", shade));

            switch (s.phase)
            {
                case "debut":
                    DrawDebut(t, g);
                    break;
                case "ready":
                case "rush":
                case "throw":
                    if (s.tier >= 2) DrawCast(t, g);
                    else DrawRush(t, g);
                    break;
                case "stun":
                    DrawStun(t, g);
                    break;
                case "summon":
                {
                    float u = CombatEase(t / .9f), lift = Sin(PI * u);
                    if (s.tier >= 2)
                        Opponent(Lerp(s.bossX, 945, u), g - 14*u - 10*lift, 205 + 29*u, .04f*lift, "ready");
                    else
                    {
                        float bx = 115 + 830*u, by = g - 81*lift - 14*u, bh = 165 + 69*u;
                        Opponent(bx, by, bh, -.18f*lift, "ready");
                        if (s.tier == 0) Glow(bx + 10, by - bh*.77f, 12 + 57*u, C("#ff5b86", .79f));
                    }
                    break;
                }
                case "pulse":
                    DrawPulse(t, g);
                    break;
                case "pull":
                case "cross":
                {
                    bool crossing = s.phase == "cross";
                    float u = crossing ? CombatEase(t / 1.04f) : 0;
                    float p = crossing ? s.depart * (1-u) : Clamp01(s.swallow);
                    float hover = crossing ? 1 : CombatEase(t / .24f);
                    Opponent(945, g - 19 + 6*Sin(s.age*5)*(1-u)*hover, 234, 0, "power");
                    x += 530*u + 275*p*(1-u);
                    y = g - Min(192, g-212)*Sin(PI*u) - 26*u - 100*p;
                    h *= 1 - .87f*p;
                    pose = u > .86f ? 5 : u > .51f ? 4 : 3;
                    float r = 147 * (1 - CombatEase((u - .53f) / .46f));
                    if (r > 1)
                    {
                        Vortex(566, g - 98, r, s.age);
                        DrawPull(x, y - 70, 566, g - 98, s.age);
                    }
                    break;
                }
                case "slap":
                {
                    float ret = CombatEase((t - .16f) / .69f);
                    x = 815 - 530*ret;
                    y = g - 26*(1-ret) - 86*Sin(PI*ret);
                    pose = t < .39f ? 5 : ret < 1 ? 4 : 1;
                    if (t < .29f)
                    {
                        float impact = g - (s.tier > 0 ? 162 : 121);
                        Spark(908, impact, 115*(1-t/.29f), C("#fff597"));
                        Glow(908, impact, 145, C("#fffed3"));
                    }
                    if (t < .2f) DrawRicochet();
                    break;
                }
                case "down":
                {
                    float kick = t < .27f ? Sin(t*PI/.27f) : 0;
                    Opponent(s.downX, g - 15*kick, 161, PI/2 - .12f*kick, "down");
                    Dizzy(s.downX + 13, g - 192);
                    break;
                }
                case "fall":
                {
                    float u = Clamp01(t/1.09f), k = 1 - .91f*CombatEase(u), dy = 410*u*u;
                    Opponent(s.downX + 45*u, g + dy, 161*k, PI/2 + .94f*u, "down", 1 - CombatEase((u - .65f)/.35f));
                    if (u < .5f) Dizzy(s.downX + 13 + 45*u, g - 192*k + dy, 1 - 2*u);
                    break;
                }
            }

            float reach = s.phase == "cross" ? CombatEase((t - .84f) / .2f)
                : s.phase == "slap" ? 1 - CombatEase((t - .06f) / .25f) : 0;
            x += (HandReach[hero].x + (s.tier > 0 ? 12 : 0))*reach;
            y += (HandReach[hero].y - (s.tier > 0 ? 34 : 0))*reach;
            Shield(x, y, h, false);
            if (pose == 1) RunAt(x, y, 24);
            else DrawRunner(x, y, h, pose);
            Shield(x, y, h, true);
            if (s.phase == "slap" && t >= .2f) DrawRicochet();
        }

        void DrawDebut(float t, float g)
        {
            if (s.tier >= 2)
            {
                // Split while the queen is still outside the viewport, before the attack window.
                if (t < .1f && !castBodies[s.tier]) PrepareArm(s.tier);
                float u = 1 - CombatEase(t/2.65f);
                Opponent(s.bossX + 430*u, g - 64*u - 19*Sin(PI*u), 205, .066f*Sin(Turn*u), "ready");
                return;
            }
            int step = Clamp(FloorToInt(t/.39f), 0, 6);
            float age = Max(0, t - .39f*step), x = HopStops[step], lift = 0, angle;
            bool arrived = step == 6;
            float settle = arrived ? 1 - CombatEase(age/.31f) : 1;
            if (arrived) angle = .046f*Sin(Turn*age/.31f)*settle;
            else
            {
                float duration = HopAir[step], air = Clamp(age + duration - .39f, 0, duration), u = air/duration;
                x = Lerp(x, HopStops[step+1], u);
                lift = 1220*air*(duration - air);
                angle = ((step%2 == 1 ? .092f : -.092f) - .053f*Cos(PI*u))*Sin(PI*u);
            }
            Oval(x, g - 1, 51 - lift*.34f, 8, 0, C("#220c64", .35f*settle*(1 - .012f*lift)));
            Opponent(x, g - lift, 205, angle, arrived ? "ready" : "walk");
            if (step == 0 || age >= .24f) return;
            float p = age/.24f;
            for (int sign = -1; sign <= 1; sign += 2)
            for (int j = 0; j < 3; j++)
            {
                float dx = sign*(16 + j*6 + (23 + j*8)*p) + 7*p;
                float dy = 3 + (j == 1 ? 14 : 8)*p*(2-p), size = (6 - j*1.5f)*(arrived ? 1.24f : 1)*(1 - .65f*p);
                Oval(HopStops[step] + dx, g - dy, size*1.35f, size, -.3f*sign, C(j == 1 ? "#ffe4ab" : "#fff9eb", (1-p*p)*.77f));
            }
        }

        void DrawRush(float t, float g)
        {
            bool ready = s.phase == "ready";
            float bx = ready ? 962 : s.bx;
            Box(0, g - 77, bx, 46, C("#ff2642", .36f));
            for (float a = bx - 90; a > 0; a -= 83)
            {
                Line(a, g - 69, a - 18, g - 54, 7, C("#ffec8b"));
                Line(a - 18, g - 54, a, g - 39, 7, C("#ffec8b"));
            }
            if (ready)
            {
                float k = CombatEase(s.ReadyElapsed()*s.threat/.95f);
                Opponent(bx + 21*k, g, 205 - 18*k, .1f*k, "ready");
                return;
            }
            for (int j = 0; j < 9; j++)
                Box(bx + 69, g - 22 - j*14, 85 + 40*Sin(j + t*29), 4, C(j%2 == 1 ? "#fff8bc" : "#ff87cc"));
            Opponent(bx, g - 5, 165, -.12f, "rush");
        }

        void DrawStun(float t, float g)
        {
            if (s.tier >= 2)
            {
                float leave = s.dodges == 1 ? CombatEase((t - 1.02f)/.48f) : 0;
                float rock = CombatEase(t/.12f)*(1 - CombatEase((t - .72f)/.62f));
                float x = s.bossX + 13*rock + 380*leave, y = g - 45*leave - 5*rock;
                Opponent(x, y, 205, .13f*Sin(t*12)*rock, "stun");
                Dizzy(x, y - 252, .98f, CombatEase(t/.12f)*(1 - CombatEase((t - 1.1f)/.34f)));
            }
            else
            {
                float leave = s.dodges == 1 ? CombatEase((t - 1.09f)/.41f) : 0;
                float bx = 115 - 244*leave, by = g - 60*leave;
                Opponent(bx, by, 165, .14f*Sin(13*t)*(1 - CombatEase(t/1.48f)), "stun");
                Dizzy(bx, by - 192);
            }
        }

        void DrawCast(float t, float g)
        {
            int tier = s.tier;
            bool hold = s.phase == "ready";
            float elapsed = s.ReadyElapsed();
            float u = hold ? Clamp01(elapsed*s.threat/.95f) : 1;
            float wind = hold ? CombatEase(u/.65f)*(1 - CombatEase((u - .65f)/.29f)) : 0;
            float swing = hold ? CombatEase((u - .72f)/.28f) : 1 - CombatEase((t - .034f)/.36f);
            float entry = hold ? 1 - CombatEase((elapsed + .75f)/.64f) : 0;
            var arm = s.CastPose(wind, swing, s.age, entry);
            float alpha = hold ? CombatEase((elapsed + .17f)/.32f) : 1 - CombatEase(t/.32f);
            if (tier == 2 && alpha > 0)
            {
                for (int i = -3; i <= 3; i++)
                    Box(0, g - 53 + i*8, 855, 8, C("#37ddff", alpha*(.56f - Abs(i)*.15f)));
                for (float x = 830 - s.age*140%92; x > 0; x -= 92)
                {
                    Line(x, g-61, x-15, g-49, 6, C("#edffff", alpha));
                    Line(x-15, g-49, x, g-37, 6, C("#edffff", alpha));
                }
            }
            else if (tier >= 3)
            {
                if (hold)
                {
                    // Predict the hand at release. Flight and collision both use this path.
                    var release = s.CastPose(0, 1, s.age + Max(0, .95f/s.threat - elapsed));
                    DrawWarning(release.px, release.py, g, 0, alpha);
                }
                else if (s.throwStart != null && s.bolt != null)
                    DrawWarning(s.throwStart.x, s.throwStart.y, g, s.bolt.progress, 1);
            }
            Opponent(arm.x, arm.y, 205, arm.angle, "ready", 1, arm);
            if (!hold && s.bolt == null) return;
            float r = hold ? 29*CombatEase(u/.66f) : 29 + 12*CombatEase(t/.132f);
            if (r < .1f) return;
            Projectile(hold ? arm.px : s.bolt.x, hold ? arm.py : s.bolt.y, r,
                hold ? 0 : s.bolt.progress, hold ? 0 : 1 - CombatEase(t/.19f), hold ? 0 : s.bolt.angle);
        }

        void DrawWarning(float ox, float oy, float g, float progress, float alpha)
        {
            if (alpha <= 0 || progress >= 1.07f) return;
            bool bat = s.tier == 4, high = bat && s.dodges == 0;
            Color edge = C(bat ? "#8527df" : "#e24a19", alpha), ink = C(bat ? "#f7deff" : "#ffec75", alpha);
            for (int j = 1; j <= 22; j++)
            {
                float u = (j + s.age*3.6f%1)/23;
                if (u < progress + .035f) continue;
                var p = RunModel.CastPath(s.tier, ox, oy, g, u, high);
                float r = j%4 == 0 ? 5 : 3.5f;
                Dot(p.x, p.y, r + 1.7f, edge);
                Dot(p.x, p.y, r, ink);
            }
            if (bat)
            {
                float lead = Abs(g - (high ? 38 : 258) - oy), turn = lead/(lead + 220);
                if (progress < turn)
                {
                    var p = RunModel.CastPath(4, ox, oy, g, turn, high);
                    float r = 10 + 2*Sin(s.age*11);
                    Ring(p.x, p.y, r, 6, edge);
                    Ring(p.x, p.y, r, 3, C("#ffffff", alpha));
                }
            }
            // The red/purple oval is the danger point. Turquoise is a safe standing lane.
            float y = g - (high ? 258 : 6), rx = 54 + 6*Sin(s.age*12), ry = high ? 12 : 8;
            for (int pass = 0; pass < 2; pass++)
            {
                for (int j = 0; j < 24; j++)
                {
                    float a = j*Turn/24, b = (j+1)*Turn/24;
                    Line(RunModel.X + rx*Cos(a), y + ry*Sin(a), RunModel.X + rx*Cos(b), y + ry*Sin(b),
                        pass == 0 ? 8 : 3, pass == 0 ? edge : ink);
                }
            }
            if (!high) return;
            Line(RunModel.X-67, g-3, RunModel.X+67, g-3, 10, C("#066e7c", alpha));
            Line(RunModel.X-67, g-3, RunModel.X+67, g-3, 5, C("#70ffe4", alpha));
        }

        void Projectile(float x, float y, float r, float progress, float cast, float angle)
        {
            int tier = s.tier;
            float t = s.age, f = Clamp01(9*progress), scale = r/50, deg = angle*f*Rad2Deg;
            string bright = tier == 2 ? "#55faff" : tier == 3 ? "#ff9e0e" : "#e140ff";
            string pearl = tier == 2 ? "#efffff" : tier == 3 ? "#fff7ac" : "#ffccfc";
            Push(x, y, deg, scale, scale);
            Glow(0, 0, 72 + 3*Sin(t*8), C(bright, .95f));
            if (f > 0)
            {
                float d = 40 + 139*f;
                Triangle(0, -27, d, 0, 0, 27, C(bright, .52f*f));
                for (int i = -1; i <= 1; i++)
                {
                    float tx = d*(.8f + .13f*Cos(t*12 + i*1.6f)), ty = (18*i + 4*Sin(t*13+i*2))*.63f;
                    Triangle(5, 17*i-5, tx, ty, 5, 17*i+5, C(i == 0 ? pearl : bright, .8f*f));
                }
                for (int i = 0; i < 12; i++)
                {
                    float u = (t*1.89f + i*.618f)%1, tx = 29 + u*(d-29);
                    float ty = (i%2 == 0 ? 1 : -1)*(16 + i%5*5 + u*7) + Sin(t*8+i)*3;
                    float k = (1-u)*(4+i%4);
                    Color color = C(i%2 == 0 ? bright : pearl, f*(1-u*u));
                    if (i%3 == 0) Spark(tx, ty, k*1.3f, color);
                    else Oval(tx, ty, k*1.4f, k*.47f, i%2 == 0 ? -.23f : .23f, color);
                }
            }
            if (cast > 0)
            {
                float radius = 53 + (1-cast)*38;
                for (int j = -4; j <= 4; j++)
                {
                    float a = j*.36f, d = radius + 10 + 9*Sin(4*j);
                    Line(12 + radius*Cos(a-.18f), radius*Sin(a-.18f), 12 + radius*Cos(a+.18f), radius*Sin(a+.18f),
                        7*Cos(a), C(pearl, cast));
                    Line(12 + d*Cos(a), d*Sin(a), 12 + (d+cast*25)*Cos(a), (d+cast*25)*Sin(a), 3, C(bright, cast));
                }
            }
            if (tier == 2) FrostShot(t);
            else if (tier == 3) FireShot(t, f);
            else
            {
                Push(0, 0, -.74f*deg);
                BatShot(t);
                Pop();
            }
            Pop();
        }

        static readonly Vector2[] CrystalEdge =
        {
            new Vector2(-46, 0), new Vector2(-6, -36), new Vector2(23, -25),
            new Vector2(40, 0), new Vector2(23, 25), new Vector2(-6, 36)
        };
        static readonly string[] Facets = {"#e8ffff", "#17b4f2", "#50ddff", "#1373eb", "#3feafb", "#2174d1"};

        void FrostShot(float t)
        {
            Push(0, 0, (-.11f + .11f*Sin(3*t))*Rad2Deg);
            for (int j = 0; j < 6; j++)
            {
                var a = CrystalEdge[j];
                var b = CrystalEdge[(j+1)%6];
                Line(a.x, a.y, b.x, b.y, 8, Color.white);
                Line(a.x, a.y, b.x, b.y, 5, C("#16265c"));
                Triangle(a.x, a.y, b.x, b.y, 0, 0, C(Facets[j]));
            }
            for (int side = -1; side <= 1; side += 2)
            {
                Color fill = C(side == 1 ? "#1254b6" : "#07b1e6");
                Triangle(-39, 0, -11, 20*side, 16, 14*side, fill);
                Triangle(-39, 0, 16, 14*side, 33, 0, fill);
            }
            for (int j = 0; j < 6; j++)
            {
                Push(-3, 0, t*1.23f*Rad2Deg + 60*j);
                Line(0, 0, 0, -15, 2.8f, Color.white);
                Line(-4, -10, 0, -7, 2.8f, Color.white);
                Line(0, -7, 4, -10, 2.8f, Color.white);
                Pop();
            }
            Spark(-19, -18, 8 + Sin(t*6)*3, Color.white);
            Spark(22, 18, 5 + Cos(t*6)*3, Color.white);
            Pop();
            for (int i = 0; i < 3; i++)
            {
                float a = t*1.7f + i*Turn/3;
                Spark(Cos(a)*48, Sin(a)*43, 5 + 2*Sin(t*5+i), Color.white);
            }
        }

        void FireShot(float t, float f)
        {
            Push(0, 0, -1.36f*(1-f)*Rad2Deg);
            for (int layer = 0; layer < 4; layer++)
            {
                Color color = layer == 0 ? Color.white : C(layer == 1 ? "#691427" : layer == 2 ? "#ff5600" : "#ffca13");
                float k = layer == 0 ? 1.1f : layer == 1 ? 1.06f : layer == 2 ? 1 : .8f;
                Dot(-6, 0, 39*k, color);
                for (int j = -1; j <= 1; j++)
                {
                    float tx = (j == 0 ? 76 : 48) + 6*Sin(t*11+j*2);
                    float ty = j*36 + 5*Sin(t*12+j);
                    Triangle(-5, (j*13-21)*k, tx*k, ty*k, -5, (j*13+21)*k, color);
                }
            }
            Pop();
            Dot(-4, 0, 28, C("#ffda18"));
            Glow(-13, -10, 32, C("#ffffdb"));
            Oval(-17, -17, 8, 3, -.51f, Color.white);
            Dot(-6, -21, 2.5f, Color.white);
            for (int sign = -1; sign <= 1; sign += 2)
                Triangle(-6 + 4*sign, -2, -6 + 18*sign, -9, -6 + 11*sign, 5, C("#7e1609"));
            Line(-12, 9, -6, 12, 2.7f, C("#a11f0e"));
            Line(-6, 12, 1, 9, 2.7f, C("#a11f0e"));
        }

        void BatShot(float t)
        {
            float a = t*18.5f, beat = Sin(a), bend = Sin(a-.82f);
            for (int side = -1; side <= 1; side += 2)
            {
                Push(13*side, -1, side*(-.38f*beat-.12f)*Rad2Deg, side, 1);
                float ex = 18+2*beat, ey = -11-7*bend, wx = 42 - 4*bend*bend, wy = 6 - 11*bend + 4*Cos(a);
                for (int layer = 0; layer < 3; layer++)
                {
                    float k = layer == 0 ? 5 : layer == 1 ? 3 : 0;
                    Color color = layer == 0 ? Color.white : C(layer == 1 ? "#391451" : "#ad29ea");
                    Triangle(-3, -4-k, ex, ey-5-k, 12, ey+22+k, color);
                    Triangle(-3, -4-k, -3, 10+k, 12, ey+22+k, color);
                    Triangle(12, ey+22+k, ex, ey-5-k, 26, wy+7+k, color);
                    Triangle(ex, ey-5-k, wx+k, wy+k, 26, wy+7+k, color);
                }
                Line(ex, ey, 12, ey+22, 2.4f, C("#521961"));
                Line(ex, ey, 26, wy+7, 2.4f, C("#521961"));
                Oval(ex+2, ey-3, 6, 1.6f, -.13f, C("#ed93ff"));
                Pop();
            }
            for (int i = 0; i < 3; i++)
            {
                float k = i == 0 ? 4 : i == 1 ? 2.5f : 0;
                Color color = i == 0 ? Color.white : C(i == 1 ? "#150726" : "#351244");
                Dot(0, 0, 23+k, color);
                for (int sign = -1; sign <= 1; sign += 2)
                    Triangle(sign*8, -11, sign*(26+k), -33-k, sign*(23+k), -3, color);
            }
            for (int sign = -1; sign <= 1; sign += 2)
            {
                Triangle(16*sign, -17, 24*sign, -28, 21*sign, -12, C("#e332a9"));
                Triangle(4*sign, 0, 18*sign, -7, 11*sign, 6, C("#ff2d92"));
                Dot(12*sign, 0, 2.8f, C("#ffe29e"));
                Line(8*sign, 9, 0, 12, 2.5f, C("#ea5bce"));
                Triangle(3*sign, 10, 6*sign, 15, 9*sign, 9, Color.white);
            }
            Spark(0, -14, 7, C("#ff1662"));
        }

        void Oval(float x, float y, float rx, float ry, float angle, Color c)
        {
            if (rx <= 0 || ry <= 0 || c.a <= 0) return;
            Push(x, y, angle*Rad2Deg, 1, ry/rx);
            Dot(0, 0, rx, c);
            Pop();
        }

        void Dizzy(float x, float y, float scale = 1, float alpha = 1)
        {
            if (alpha <= 0 || scale <= 0) return;
            Push(x, y, 0, scale, scale);
            for (int j = 0; j < 24; j++)
            {
                float a = j*Turn/24, b = (j+1)*Turn/24;
                Line(63*Cos(a), 13*Sin(a)-8*Cos(a), 63*Cos(b), 13*Sin(b)-8*Cos(b), 3, C("#fffaa4", alpha));
            }
            for (int i = 0; i < 4; i++)
            {
                float a = s.age*6 + i*PI/2;
                Sprite("star", 62*Cos(a), 13*Sin(a)+15-8*Cos(a), 31, 0, 0, alpha);
            }
            Pop();
        }

        static readonly (float x, float y, float w, float h, float angle)[] PalmPrint =
        {
            (0,10,31,27,-.1f), (-25,-23,7,21,-.35f), (-9,-31,7,24,-.13f),
            (8,-32,7,26,.03f), (24,-26,7.2f,22,.21f), (35,0,8.5f,20,.72f)
        };

        void Opponent(float x, float bottom, float height, float angle, string mode, float alpha = 1,
                      RunModel.Cast arm = default)
        {
            if (alpha <= 0 || height < 1) return;
            int tier = s.tier;
            var form = CombatForms[tier];
            float t = s.age;
            bool marked = mode == "hit" || mode == "down", stunned = mode == "down" || mode == "stun";
            bool casting = mode == "power" || mode == "pulse", calm = mode == "ready" || casting;
            bool recovering = mode == "stun" && tier >= 2;
            float power = casting ? (mode == "pulse" ? CombatEase(s.timer/.54f) : 1) : .08f;
            float halo = recovering ? 1 - CombatEase(s.timer/.37f)
                : s.phase == "summon" && tier >= 2 ? CombatEase(s.timer/.41f) : 1;
            float h = height;
            if (tier > 0 && !marked && (!stunned || recovering) && mode != "rush")
                h *= tier == 1 ? 1.06f : 1.115f;
            float bob = tier > 0 && (calm || recovering) ? 4*Sin(t*3.1f)+4 : 0;
            Push(x, bottom - h/2 - bob, angle*Rad2Deg);
            if (tier == 0)
            {
                if (casting) Glow(.026f*h, -.042f*h, .82f*h, C("#ab28f6", .7f));
                Sprite("bat", 0, h/2, h, 0, 0, alpha);
                if (casting) BatCharge(h, t, mode == "pulse" ? CombatEase(s.timer/.48f) : 1);
            }
            else
            {
                float blend = casting && tier >= 2 ? power : 0;
                if (halo > 0 && (calm || recovering || mode == "walk"))
                {
                    Glow(0, 1, h*.76f, C(form.glow, .38f*halo));
                    if (tier == 4 || blend < 1) DrawSigil(h, t, power, tier == 4 ? halo : halo*(1-blend));
                }
                if (casting && tier >= 2 && tier != 4)
                {
                    for (int j = 0; j < 15; j++)
                    {
                        float u = (t*.69f + j*.618f)%1, dx = Cos(9.4f*j+t)*h*(.39f + u*.29f);
                        Spark(dx, h*(.59f-u*1.15f), h*(.013f + j%3*.006f), C(j%2 == 0 ? form.glow : form.hot, .84f*Sin(PI*u)));
                    }
                }
                if (blend < 1)
                {
                    if (tier >= 2 && (arm.wind > 0 || arm.swing > 0) && PrepareArm(tier)) DrawArm(tier, h, arm);
                    else Sprite(form.key, 0, h/2, h, -1, 0, alpha*(1-blend));
                }
                if (blend > 0)
                {
                    float side = h/(tier == 4 ? .728f : .742f);
                    Pic(tier == 2 ? "frostAura" : tier == 3 ? "infernoAura" : "abyssAura", 0, 0, -side, side, 0, blend);
                }
                if ((!stunned || recovering) && !marked && halo > 0)
                {
                    float dx = (form.fx-arm.ox)*h, dy = (form.fy+arm.oy)*h, k = 1 + .11f*Sin(t*8.5f);
                    Glow(dx, dy, h*(.104f + power*.092f)*k, C(form.glow, halo*.66f));
                    Spark(dx, dy, h*(.024f + power*.019f)*k, C(form.hot, halo));
                }
            }
            if (stunned)
            {
                float fade = recovering ? CombatEase(s.timer/.095f)*(1-CombatEase((s.timer-1.19f)/.3f)) : 1;
                for (int j = 0; j < 2; j++)
                {
                    float size = h*(tier > 0 ? .07f : j == 0 ? .116f : .083f);
                    float ex = h*(j == 0 ? form.eyeL : form.eyeR);
                    float ey = h*(tier > 0 ? form.eyeY : j == 0 ? -.013f : .007f);
                    Sprite("star", ex, ey + size/2, size, 0, t*6*Rad2Deg, alpha*fade);
                }
            }
            if (marked)
            {
                float scale = tier == 0 ? 1.7f*h/945 : h/(tier == 4 ? 900 : 813);
                Push(form.cheekX*h, form.cheekY*h, -.29f*Rad2Deg, scale, scale);
                for (int layer = 0; layer < 2; layer++)
                {
                    float rim = layer == 0 ? 2.8f : 0;
                    Color color = layer == 0 ? C("#fff1ca", .85f*alpha) : C("#e81532", alpha);
                    foreach (var p in PalmPrint) Oval(p.x, p.y, p.w + rim, p.h + rim, p.angle, color);
                }
                Pop();
            }
            Pop();
        }

        static readonly Vector2[] ChargeArc =
        {
            new Vector2(-370,6), new Vector2(-321,-122), new Vector2(-266,-231),
            new Vector2(-209,-487), new Vector2(-99,-343), new Vector2(-42,-300)
        };

        void BatCharge(float h, float t, float power)
        {
            Push(0, 0, 0, h/945, h/945);
            for (int sign = -1; sign <= 1; sign += 2)
            {
                float x = 20 + sign*ChargeArc[0].x, y = ChargeArc[0].y;
                for (int j = 1; j < ChargeArc.Length; j++)
                for (int i = 1; i <= 4; i++)
                {
                    var p = Vector2.Lerp(ChargeArc[j-1], ChargeArc[j], i*.25f);
                    float offset = i == 4 ? 0 : 28*Sin(42*t + sign + j*6.6f + i*15);
                    float endX = 20 + sign*p.x + offset, endY = p.y + .45f*offset;
                    Line(x, y, endX, endY, 28, C("#9d28ff", .69f*power));
                    Line(x, y, endX, endY, 13, C("#e98dff", .87f*power));
                    Line(x, y, endX, endY, 5, C("#fff3fe", .87f*power));
                    x = endX; y = endY;
                }
            }
            Glow(47, -252, 145 + 65*Cos(t*8), C("#ff4599", .87f));
            Spark(47, -271, 39 + 17*Sin(t*11), C("#fff9cb"));
            Pop();
        }

        void DrawSigil(float h, float t, float power, float alpha)
        {
            int tier = s.tier;
            float r = h*(tier >= 3 ? .68f : .59f);
            alpha *= .77f + .23f*power;
            if (tier == 4)
            {
                Glow(0, 0, r*1.13f, C("#fa003b", .72f*alpha));
                for (int i = 0; i < 16; i++)
                {
                    float sign = i < 8 ? -1 : 1, q = i*2.39996f, a = -1.11f + (i%8)*.324f + .048f*Sin(2.1f*t+q);
                    float u = 3.6f*t+q, v = 2.7f*t+4.7f*i;
                    float x = r*sign*((.75f+.04f*Sin(u))*Cos(a)+.05f*Sin(v)+.08f*Sin(a)*Sin(a));
                    float y = r*(.05f+.65f*Sin(a)+.04f*Cos(u));
                    float w = r*(.096f+.036f*Sin(v)+.016f*power), len = r*(.25f+.08f*Cos(u)+.06f*Sin(v)+.07f*power);
                    Push(x, y, sign*(.49f+.37f*Sin(a)+.32f*Sin(v)+.11f*Sin(u))*Rad2Deg, sign, 1);
                    float tip = w*(.46f+.48f*Sin(u)+.24f*Sin(v));
                    Dot(0, 0, w, C("#ed003a", .92f*alpha));
                    Triangle(-w, 0, tip, -1.14f*len, w, 0, C("#ed003a", .92f*alpha));
                    Triangle(-.6f*w, 0, -.8f*w, -.73f*len, .55f*w, 0, C("#ff2856", .86f*alpha));
                    Pop();
                }
                for (int i = 0; i < 30; i++)
                {
                    float u = (t*(.39f+.043f*(i%5))+i*.618034f)%1, k = Sin(PI*u);
                    float x = (i%4<2 ? -1 : 1)*r*(.67f+.25f*k+.14f*Sin(5*i+u*5)+.08f*power);
                    Spark(x, r*(.78f-1.65f*u), (.024f+.01f*(i%4))*r*k, C(i%2 == 0 ? "#28061f" : "#ff194d", alpha));
                }
                return;
            }
            bool ice = tier == 2, fire = tier == 3;
            string rim = fire ? "#ff2344" : ice ? "#228bff" : "#bc60ff";
            string bright = fire ? "#ffbf40" : ice ? "#66eeff" : "#ff8ddf";
            Color pearl = C(fire ? "#fff3b7" : ice ? "#efffff" : "#fff1ff", alpha);
            if (ice || fire)
            {
                int points = ice ? 8 : 6;
                float step = Turn/points, rad = (ice ? .82f : .78f)*r;
                float outer = .24f*t+.16f*power, inner = -.39f*t-.21f*power;
                Dot(0, 0, .98f*r, C(ice ? "#06265f" : "#4d081f", .52f*alpha));
                Ring(0, 0, .98f*r, 11, C(rim, .23f*alpha));
                Ring(0, 0, .98f*r, 5, C(rim, alpha));
                Ring(0, 0, .98f*r, 1.5f, pearl);
                Ring(0, 0, .93f*r, 1.5f, C(bright, alpha));
                Ring(0, 0, rad, 3, C(bright, alpha));
                for (int i = 0; i < points; i++)
                {
                    float a = inner+i*step, b = a+2*step, c = outer+i*step;
                    Line(rad*Cos(a), rad*Sin(a), rad*Cos(b), rad*Sin(b), 5, C(rim, .53f*alpha));
                    Line(rad*Cos(a), rad*Sin(a), rad*Cos(b), rad*Sin(b), 2, C(bright, alpha));
                    Spark(rad*Cos(a), rad*Sin(a), ice ? 8 : 6, pearl);
                    Spark(r*.91f*Cos(c), r*.91f*Sin(c), 11, C(bright, alpha));
                }
            }
            bool loose = tier == 1;
            int count = loose ? 11 : 7;
            for (int i = 0; i < 24; i++)
            {
                float a = i*2.4f + t*(i%2 == 0 ? -.23f : .31f), d = r*((loose ? .85f : 1.01f) + .09f*Sin(i*17+1.3f*t));
                Dot(d*Cos(a), d*Sin(a), (.011f + .0055f*Sin(i*7+2*t)+.0032f*power)*r, C(bright, .88f*alpha));
            }
            for (int i = 0; i < count; i++)
            {
                float a = i*Turn/count + .19f*Sin(i*9) + t*(loose ? .32f : -.16f);
                float d = r*((loose ? .84f : .99f) + (loose ? .14f : .05f)*Cos(7*i+1.5f*t));
                float size = r*(i%3 == 0 ? .095f : .055f)*(1+.26f*Sin(2.7f*t+5*i)+.22f*power);
                Spark(d*Cos(a), d*Sin(a), size+4, C(bright, .78f*alpha));
                Spark(d*Cos(a), d*Sin(a), size, pearl);
            }
        }

        // The V9 glove masks are defined in the 1254-square, unmirrored source images.
        // Cut each one only once. Both the silhouette and the hand rotate around the
        // same flame anchor as RunModel.CastPose, including the follow-through.
        const int ArmX = 722, ArmY = 322, ArmWidth = 348, ArmHeight = 472;
        readonly Texture2D[] castBodies = new Texture2D[5], castHands = new Texture2D[5];
        static readonly (float sx, float sy, float ex, float ey, float wind, float swing,
                         string[] palette, string limb, string under, string patch, string wing)[] ArmRigs =
        {
            default, default,
            (763,634, 777,653, -.21f,.99f, new[] {"#090924","#131144","#28276a","#434690"},
                "M752 671 Q765 621 797 611 L816 602 Q820 579 844 565 L852 562 L837 523 L848 480 L869 465 L871 449 L888 454 L908 438 L911 425 L927 423 L932 409 L976 407 L1017 498 L1011 561 L977 597 L905 618 Q928 635 912 663 Q924 690 897 706 Q868 743 838 724 L830 707 L774 681Z",
                "M764 672 Q820 678 900 711 L915 731 L877 747 Q845 725 802 709 L765 703Z", "#171447",
                ""),
            (754,634, 779,672, -.26f,1.06f, new[] {"#160719","#48051c","#a40a31","#e81848"},
                "M750 688 Q746 643 789 636 L810 626 L818 612 L839 607 L855 584 Q810 563 828 520 L841 495 L865 471 L882 438 L900 423 L908 385 L953 373 L974 418 L971 455 Q993 442 999 448 L996 471 L1016 456 Q1059 514 1017 558 L977 597 Q961 620 933 632 L883 639 L881 662 L861 665 L831 701 Q857 738 809 744 Q790 738 782 710 L761 700Z",
                "M743 712 L747 661 Q768 659 852 707 L865 755 L796 739Z", "#4c1026",
                "M765 658 Q939 549 974 394 L998 400 L1062 536 L1013 647 L906 672 L847 672 L816 732Z"),
            (742,604, 770,651, -.19f,1.02f, new[] {"#0d0711","#201322","#392235","#613950"},
                "M770 654 Q770 637 783 626 L809 601 Q824 556 843 569 L862 543 L875 540 Q835 523 845 475 L859 449 L882 420 L874 407 L912 383 L919 348 L985 343 L980 445 Q1002 425 1007 484 L975 554 Q947 602 877 599 L874 607 Q899 614 886 641 Q904 653 886 672 Q897 687 886 702 Q887 721 882 732 Q900 764 873 770 L816 735 L784 662Z",
                "M744 672 L773 620 Q838 660 870 766 L867 783 L821 756Z", "#291325",
                "M754 571 Q917 512 989 387 L1011 413 L1005 548 L952 605 L903 662 L874 670 L856 766 L813 725 L770 634Z")
        };

        void ClearBattleArt()
        {
            for (int i = 2; i <= 4; i++)
            {
                if (castBodies[i]) Destroy(castBodies[i]);
                if (castHands[i]) Destroy(castHands[i]);
                castBodies[i] = castHands[i] = null;
            }
        }

        // Rasterize the closed M/L/Q contours in throw-arm.js at source resolution.
        static bool[] GloveMask(string path)
        {
            var outline = new List<Vector2>(128);
            var tokens = path.TrimEnd('Z').Split(' ');
            for (int i = 0; i < tokens.Length; )
            {
                string command = tokens[i++];
                var p = new Vector2(int.Parse(command.Substring(1)), int.Parse(tokens[i++]));
                if (command[0] != 'Q') { outline.Add(p); continue; }
                var a = outline[outline.Count - 1];
                var b = new Vector2(int.Parse(tokens[i++]), int.Parse(tokens[i++]));
                for (int j = 1; j <= 10; j++)
                {
                    float t = j*.1f;
                    outline.Add((1-t)*(1-t)*a + 2*t*(1-t)*p + t*t*b);
                }
            }
            var mask = new bool[ArmWidth*ArmHeight];
            var crossings = new List<float>(12);
            for (int y = 0; y < ArmHeight; y++)
            {
                crossings.Clear();
                float row = y + ArmY + .5f;
                var a = outline[outline.Count-1];
                foreach (var b in outline)
                {
                    if ((a.y > row) != (b.y > row))
                        crossings.Add(a.x + (row-a.y)*(b.x-a.x)/(b.y-a.y) - ArmX);
                    a = b;
                }
                crossings.Sort();
                for (int i = 1; i < crossings.Count; i += 2)
                {
                    int start = Max(0, RoundToInt(crossings[i-1])), end = Min(ArmWidth, RoundToInt(crossings[i]));
                    for (int x = start; x < end; x++) mask[y*ArmWidth+x] = true;
                }
            }
            return mask;
        }

        static Texture2D CastLayer(int w, int h, Color32[] pixels)
        {
            var texture = new Texture2D(w, h, TextureFormat.RGBA32, true);
            texture.wrapMode = TextureWrapMode.Clamp;
            texture.filterMode = FilterMode.Trilinear;
            texture.SetPixels32(pixels);
            texture.Apply(true, true);
            return texture;
        }

        bool PrepareArm(int tier)
        {
            if (castBodies[tier] && castHands[tier]) return true;
            var source = Art(CombatForms[tier].key);
            if (!source || !source.isReadable || source.width != 1254 || source.height != 1254) return false;
            var rig = ArmRigs[tier];
            var body = source.GetPixels32();
            var hand = new Color32[ArmWidth*ArmHeight];
            var patch = new Color32[hand.Length];
            var cut = GloveMask(rig.limb);
            bool[] wing = null;
            // Paint back-to-front occluded regions in the order of V9's destination-over pass.
            void Paint(string contour, Color32 color)
            {
                var mask = GloveMask(contour);
                for (int i = 0; i < patch.Length; i++)
                    if (mask[i] && patch[i].a == 0 && (wing == null || wing[i])) patch[i] = color;
            }
            Paint(rig.under, C(rig.patch));
            if (tier >= 3)
            {
                wing = GloveMask(rig.wing);
                if (tier == 3)
                {
                    Paint("M799 641 Q935 587 974 394 L998 416 Q969 560 1019 609 Q965 567 894 667 Q874 631 799 641Z", C("#160719"));
                    Paint("M987 416 Q944 517 1014 548 L1003 577 Q959 553 986 431Z", C("#421231"));
                    Paint("M987 414 Q966 486 1019 545 L1031 503 L1001 421Z", C("#710025"));
                    Paint("M806 650 Q951 593 986 406 Q899 584 894 697Z", C("#340f2c"));
                    Paint("M981 427 Q926 561 894 707 Q912 485 981 427Z", C("#761132"));
                    Paint("M806 634 Q954 577 982 384 L1012 408 L1056 667 L804 682Z", C("#a8002d"));
                }
                else
                {
                    Paint("M766 582 Q926 519 980 400 Q921 505 871 702 L848 652 Q829 609 769 596Z", C("#1d0e1e"));
                    Paint("M800 619 Q852 586 900 524 Q862 613 859 660Z", C("#760626"));
                    Paint("M758 574 Q938 491 979 390 L1032 650 L910 633 Q884 638 866 707 L779 643Z", C("#4e0b23"));
                }
                Paint("M744 368 L1045 368 L1045 726 L744 726Z", C("#180b1a"));
            }
            for (int y = 0; y < ArmHeight; y++)
            for (int x = 0; x < ArmWidth; x++)
            {
                int i = y*ArmWidth+x, b = (1253-ArmY-y)*1254+ArmX+x;
                if (cut[i])
                {
                    hand[(ArmHeight-1-y)*ArmWidth+x] = body[b];
                    body[b] = patch[i];
                }
                else if (body[b].a == 0 && patch[i].a > 0) body[b] = patch[i];
            }
            castBodies[tier] = CastLayer(1254, 1254, body);
            castHands[tier] = CastLayer(ArmWidth, ArmHeight, hand);
            return true;
        }

        void DrawArm(int tier, float h, RunModel.Cast arm)
        {
            var rig = ArmRigs[tier];
            var form = CombatForms[tier];
            float bh = tier == 2 ? 1241 : tier == 3 ? 1252 : 1254;
            float cx = tier == 2 ? 621.5f : 627, cy = tier == 2 ? 624.5f : bh/2;
            float px = cx - bh*form.fx, py = cy + bh*form.fy;
            float a = rig.wind*arm.wind + rig.swing*arm.swing;
            float fx = px + arm.ox*bh, fy = py + arm.oy*bh;
            float ex = fx + (rig.ex-px)*Cos(a) - (rig.ey-py)*Sin(a);
            float ey = fy + (rig.ex-px)*Sin(a) + (rig.ey-py)*Cos(a);
            float bend = Min(1, Sqrt(arm.ox*arm.ox+arm.oy*arm.oy)*28);
            Push(0, 0, 0, -h/bh, h/bh);
            Push(-cx, -cy, 0);
            Pic(castBodies[tier], 627, 627, 1254, 1254);
            Dot(ex, ey, 34*(.62f+.38f*bend), C(rig.palette[0]));
            Dot(ex, ey, 29*(.62f+.38f*bend), C(rig.palette[1]));
            Push(rig.sx, rig.sy, Atan2(ey-rig.sy, ex-rig.sx)*Rad2Deg, 1, .56f+.44f*bend);
            float length = Sqrt((ex-rig.sx)*(ex-rig.sx)+(ey-rig.sy)*(ey-rig.sy));
            for (int i = 0; i < 4; i++)
            {
                float y = i < 2 ? 0 : i == 2 ? -6 : -16;
                float width = i == 0 ? 72 : i == 1 ? 62 : i == 2 ? 42 : 9;
                Color c = C(rig.palette[i]);
                Line(0, y, .55f*length, y+4, width, c);
                Line(.55f*length, y+4, length, y, width, c);
                Dot(0, y, width/2, c);
                Dot(length, y, width/2, c);
            }
            Pop();
            Push(fx, fy, a*Rad2Deg);
            Pic(castHands[tier], ArmX+ArmWidth/2-px, ArmY+ArmHeight/2-py, ArmWidth, ArmHeight);
            Pop();
            Pop();
            Pop();
        }

        void DrawPulse(float t, float g)
        {
            bool bat = s.tier == 0;
            float hit = CombatEase(t/.54f), recoil = CombatEase((t-.54f)/(bat ? .7f : .79f));
            float h = 234 + (bat ? 19 : 16)*(recoil-hit), y = g-14-5*recoil;
            float bx = bat ? 945+47*h/945 : 930, by = y-h*(bat ? .767f : .68f);
            Push(bx, by, 0);
            if (s.tier == 4) DarkImpact(t);
            else if (s.tier >= 2)
            {
                float length = 195-138*hit;
                Color color = C(s.tier == 2 ? "#53dbff" : "#ff923c", .45f*hit);
                for (int i = 0; i < 18; i++)
                {
                    Push(0, 0, i*20);
                    float w = i%3 == 0 ? 14 : 7;
                    Triangle(0, 0, .44f*length, w, .44f*length, -w, C("#fffbe8", .45f*hit));
                    Triangle(.44f*length, w, length, 0, .44f*length, -w, color);
                    Pop();
                }
            }
            else Nova(t);
            Pop();
            Opponent(945, y, h, 0, "pulse");
            float peak = hit*(1-CombatEase((t-.54f)/(bat ? .36f : .23f)))*(s.tier == 4 ? .32f : 1);
            if (peak <= 0) return;
            Glow(bx, by, bat ? 120 : 151, C(bat ? "#fff7d8" : "#fffafa", peak));
            Spark(bx, by, (bat ? 59 : 62)*peak, C(bat ? "#ffffff" : "#fffdce", peak));
        }

        void Nova(float t)
        {
            float p = Clamp01((t-.47f)/.96f), amount = CombatEase(p/.13f)*(1-CombatEase((p-.15f)/.85f));
            Glow(0, 0, 174+212*amount, C("#b940ff", .38f + amount*.53f));
            if (t < .75f)
            {
                float q = CombatEase(t/.73f);
                for (int i = 0; i < 19; i++)
                {
                    float a = Turn*i/19 + q*1.15f, r = (1-q)*(185 + i%4*41)+46;
                    Spark(r*Cos(a), r*Sin(a), 6+q*10, C("#f6ddff"));
                }
            }
            if (amount <= 0) return;
            for (int i = 0; i < 28; i++)
            {
                float h = (i%4 == 0 ? 495 : 233+75*Sin(i*53))*(.38f+1.18f*CombatEase(p*1.6f));
                Push(0, 0, (Turn*i/28 + .19f*p)*Rad2Deg);
                Triangle(0, 0, h*.55f, -14, h*.55f, 9, C("#ffecff", .54f*amount));
                Triangle(h*.55f, -14, h, 0, h*.55f, 9, C(i%2 == 0 ? "#7ecbff" : "#c455fb", .52f*amount));
                Pop();
            }
            float travel = 1-Pow(1-p,3);
            Ring(0, 0, 50+239*travel, 8*(1-.8f*p), C("#c695ff", amount));
            Ring(0, 0, 50+310*travel, 3*(1-.8f*p), C("#ffc9ff", amount));
            for (int i = 0; i < 27; i++)
            {
                float a = i*2.4f, r = 84+(290+59*Sin(i*3))*(1-(1-p)*(1-p));
                Spark(r*Cos(a), r*Sin(a), 9+7*Cos(20*i), C("#fffbea", amount));
            }
        }

        void DarkImpact(float t)
        {
            if (t < .54f || t >= 1.41f) return;
            float u = (t-.54f)/.87f, travel = 1-Pow(1-u, 3), fade = 1-CombatEase(u), front = 83+366*travel;
            Glow(0, 0, front, C("#bf0039", fade));
            Glow(0, 0, front*.8f, C("#1a0014", fade));
            for (int i = 0; i < 17; i++)
            {
                float a = Turn*i/17+.11f*Sin(4*i), d = front*(.81f+.18f*Cos(7*i)), w = d*(.054f+.016f*Sin(i*5));
                Push(0, 0, a*Rad2Deg);
                Triangle(38, 0, d*.61f, -w, d, 0, C("#730028", .62f*fade));
                Triangle(38, 0, d*.49f, w*.58f, d, 0, C("#730028", .62f*fade));
                Pop();
            }
            for (int i = 0; i < 8; i++)
            {
                float a = Turn*i/8 + .13f*Cos(i*7) + .08f*travel;
                float d = front*(.87f+.14f*Sin(5*i)), sign = (i%2 == 0 ? 1 : -1)*d;
                float b = .043f*Sin(9*u + i*7);
                Push(0, 0, a*Rad2Deg);
                for (int j = 0; j < 2; j++)
                {
                    float w = j == 0 ? 5.6f-3.4f*u : 2.1f-1.55f*u;
                    Color color = C(j == 0 ? "#de116d" : "#ff9dde", fade);
                    Line(d*.19f, 0, d*.45f, sign*(.075f+b), w, color);
                    Line(d*.45f, sign*(.075f+b), d*.41f, sign*(.015f+b), w, color);
                    Line(d*.41f, sign*(.015f+b), d*.7f, -sign*.054f, w, color);
                    Line(d*.7f, -sign*.054f, d*.82f, sign*(.071f+b), w, color);
                    Line(d*.82f, sign*(.071f+b), d, 0, w, color);
                    Line(d*.7f, -sign*.054f, d*.92f, -sign*(.22f-b), w, color);
                }
                Pop();
            }
            for (int i = 0; i < 21; i++)
            {
                float a = i*2.39996f, d = front*(.72f+.37f*Cos(i*7));
                Spark(d*Cos(a), d*Sin(a) + 85*u*u, (1-u)*(2+i%4), C("#fa1d50", fade));
            }
        }

        void ReboundBody(RunModel.BouncePose p, float alpha)
        {
            Push(p.x, p.y, 0, p.sx, p.sy);
            Opponent(0, p.h/2, p.h, p.a, "hit", alpha);
            Pop();
        }

        void DrawRicochet()
        {
            var r = s.ricochet;
            if (r == null)
            {
                Opponent(945, s.floor-19, 234, 0, "hit");
                return;
            }
            var p = s.RicochetPose(r.frame);
            var old = s.RicochetPose(r.frame-4);
            float dx = p.x-old.x, dy = p.y-old.y, speed = Clamp01(Sqrt(dx*dx+dy*dy)/60);
            if (speed > .06f)
            {
                ReboundBody(s.RicochetPose(r.frame-9), speed*.09f);
                ReboundBody(old, speed*.21f);
                Push(p.x, p.y, Atan2(dy, dx)*Rad2Deg);
                for (int i = 0; i < 7; i++)
                {
                    float y = (i-3)*21, length = 91+21*(i%3)+61*speed+23*Cos(.27f*r.frame+i*5);
                    Triangle(-length, y, -40, y-2.7f, -40, y+2.7f, C(i%2 == 0 ? "#fffaff" : "#fff6a0", .82f*speed));
                }
                Pop();
            }
            if (r.hits > 0)
            {
                var hit = r.path[r.hits-1];
                float t = (r.frame-hit.end)/29f, u = 1-(1-t)*(1-t);
                if (t < 1)
                {
                    Push(600+600*hit.side, hit.edgeY, 0, -hit.side, 1);
                    Glow(0, 0, 132, C("#ffbb27", 1-t));
                    Ring(0, 0, 19+128*u, 8-6*t, C("#fffbe1", 1-t));
                    for (int i = -3; i <= 3; i++)
                    {
                        float a = i*.45f, d = (i%2 == 0 ? 119 : 164)*u+21;
                        float x = d*Cos(a), y = d*Sin(a)+25*t*t;
                        if (i%2 != 0) Sprite("star", x, y+14, 34-13*t, 0, 0, 1-t);
                        else Spark(x, y, 24-12*t, C("#fff9bc", 1-t));
                    }
                    Pop();
                }
            }
            ReboundBody(p, 1);
        }

        // Vortex runs in both the bedroom transition and the duel. It uses the supplied
        // clock exclusively, so a paused duel holds every ring and particle in place.
        void Vortex(float x, float y, float radius, float t)
        {
            if (radius <= 0) return;
            float pulse = .5f + .5f*Sin(t*3.2f);
            Push(x, y, -.105f*Rad2Deg);
            Push(0, 0, 0, 1, .68f);
            Glow(0, 0, radius*(1.54f+.08f*pulse), C("#e31cfa", .82f+.17f*pulse));
            Glow(0, 0, radius*1.29f, C("#ff43df", .87f));
            Pop();
            Push(0, 0, 0, 1, .51f);
            Dot(0, 0, radius*1.01f, C("#b619ed"));
            Dot(0, 0, radius*.9f, C("#3a069f"));
            Dot(0, 0, radius*.62f, C("#630bcd"));
            for (int i = 0; i < 4; i++)
            {
                float a = t*1.48f + i*PI/2, b = t*2.38f + i*PI/2;
                Spiral(radius, a, 1.09f, .51f, 2.44f, .177f, C(i%2 == 0 ? "#6f09d5" : "#892af7"));
                Spiral(radius, a+.14f, 1.12f, .48f, 2.42f, .096f, C(i%2 == 0 ? "#ff3aba" : "#f45fff"));
                Spiral(radius, a+.48f, 1.04f, .53f, 1.92f, .038f, C("#ffd1ff"));
                Spiral(radius, b, .79f, .34f, 2.45f, .12f, C(i%2 == 0 ? "#fa38d6" : "#b54fff"));
                Spiral(radius, b+.38f, .74f, .39f, 1.75f, .043f, C("#ffbaff"));
                Spiral(radius, t*.94f+i*PI/2, 1.22f, .83f, 1.37f, .032f, C(i%2 == 0 ? "#fff9ff" : "#ff82ef"));
            }
            Dot(0, 0, radius*.54f, C("#ff7efa"));
            Dot(0, 0, radius*.49f, C("#680898"));
            Dot(0, 0, radius*.44f, C("#21003d"));
            Dot(0, 0, radius*.39f, C("#0b001d"));
            Glow(0, 0, radius*.38f, C("#060011"));
            for (int i = 0; i < 3; i++)
                Spiral(radius, 3*t+i*Turn/3, .59f, .37f, 2.16f, .04f, C("#ffabff"));
            Pop();
            for (int i = 0; i < 44; i++)
            {
                float phase = (t*(.32f+.053f*(i%5))+i*.618034f)%1;
                float rr = radius*(1.53f-1.17f*phase), a = i*2.261f + t*.88f + phase*(1+2.8f*phase);
                float px = Cos(a)*rr, py = Sin(a)*rr*.51f, fade = Sin(phase*PI);
                float before = rr + radius*.022f;
                Line(Cos(a-.09f)*before, Sin(a-.09f)*before*.51f, px, py, radius*(.006f + i%3*.002f),
                    C(i%3 == 0 ? "#83ceff" : "#ff91da", fade));
                if (i%4 == 0)
                    Spark(px, py, radius*(.055f + .014f*Sin(3*t+i))*fade, C("#fff1bc", fade));
            }
            Pop();
        }

        void Spiral(float radius, float angle, float outer, float inner, float sweep, float width, Color color)
        {
            float x = Cos(angle)*radius*outer, y = Sin(angle)*radius*outer;
            float edgeX = x, edgeY = y;
            int n = CeilToInt(sweep*5.5f);
            for (int j = 1; j <= n; j++)
            {
                float u = (float)j/n, r = radius*Lerp(outer, inner, u);
                float rim = r + radius*width*Sin(PI*u);
                float cs = Cos(angle+sweep*u), sn = Sin(angle+sweep*u);
                Quad(x, y, edgeX, edgeY, cs*rim, sn*rim, cs*r, sn*r, color);
                x = cs*r; y = sn*r; edgeX = cs*rim; edgeY = sn*rim;
            }
        }

        static float PullBend(float u, float off, float wave) =>
            (1-u)*(off*(1+1.3f*u) + wave*u*(1-2*u)*4);

        void DrawPull(float fromX, float fromY, float x, float y, float t)
        {
            float dx = x-fromX, dy = y-fromY, len = Sqrt(dx*dx+dy*dy);
            if (len < 4) return;
            float alpha = Min(1, len/65), spread = Min(54, len*.17f), unit = Min(1, len/125);
            Push(fromX, fromY, Atan2(dy, dx)*Rad2Deg);
            for (int i = 0; i < 3; i++)
            {
                float off = spread*(i-1), wave = spread*Sin(t*2.6f+2.1f*i)*.56f;
                for (int j = 0; j < 12; j++)
                {
                    float u = j/12f, v = (j+1)/12f;
                    Color color = C(u < .55f ? "#78baef" : "#ff88df", .52f*alpha*Sin(PI*(u+v)*.5f));
                    Line(len*u, PullBend(u, off, wave), len*v, PullBend(v, off, wave), 1.5f*unit, color);
                }
                for (int j = 0; j < 8; j++)
                {
                    float phase = (t*(.54f+.086f*i)+j*.125f+i*.19f)%1, u = .45f*phase+.55f*phase*phase;
                    float a = Max(0, u-.025f-.048f*u), fade = alpha*Sin(phase*PI), py = PullBend(u, off, wave);
                    Line(a*len, PullBend(a, off, wave), u*len, py, unit*(1+j%2), C(j%3 == 0 ? "#ffbf71" : "#cf77e0", fade));
                    Dot(u*len, py, unit*(1.3f+j%3*.6f), C("#ffeac7", fade));
                }
            }
            Pop();
        }
    }
}
