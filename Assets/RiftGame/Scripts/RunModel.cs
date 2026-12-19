using System;
using System.Collections.Generic;
using System.Globalization;
using static System.Math;

namespace RiftV9
{
    /// <summary>
    /// One V9 run, using the original 1200 by 675 playfield (positive Y is down).
    /// The host passes unpaused time in steps of at most 1/120 second. Drawing,
    /// audio and movie playback never advance the simulation on their own.
    /// </summary>
    public sealed class RunModel
    {
        public const float X = 285f;
        public const float DashSeconds = 4.5f;
        public const int StarsToDash = 6;
        public const float ReviveSeconds = 4.5f;
        const float Gravity = 1680f, Pi = (float)PI, PickupTime = .54f;

        public sealed class Road { public float x, y, end, w; }
        public sealed class Star { public float x, y; public bool got; }
        public struct StarPop { public float x, y, when; }
        public sealed class Bat
        {
            public int road;
            public float x, rate, phase, amp;
            public bool hover, gone;
        }
        public sealed class Duel { public float at; public int index; }
        public sealed class Landing
        {
            public bool rescue;
            public int index;
            public float from, to, start, end, drop;
        }
        public struct Cast { public float x, y, angle, wind, swing, ox, oy, px, py; }
        public sealed class Point { public float x, y; }
        public sealed class Bolt
        {
            public int tier, turn = -1;
            public float x, y, progress, angle;
        }
        public struct BouncePose
        {
            public float x, y, h, a, sx, sy;
            public BouncePose(float x, float y, float h, float a)
            {
                this.x = x; this.y = y; this.h = h; this.a = a;
                sx = sy = 1;
            }
        }
        public struct Leg
        {
            public int start, end, side;
            public BouncePose from, to;
            public float edgeY, lift;
        }
        public sealed class Ricochet
        {
            public int frame, hits;
            public float remainder, downX;
            public readonly List<Leg> path = new List<Leg>(5);
        }

        public Action<float, float, float> Sound;
        public Action<float, float, string, int> Burst;
        public Action<int> Movie;
        public Action Pulse;

        public readonly int level, tier;
        public readonly List<Road> roads = new List<Road>(30);
        public readonly List<Star> stars = new List<Star>(87);
        public readonly List<StarPop> starPops = new List<StarPop>(6);
        public readonly List<Bat> bats = new List<Bat>(15);
        public readonly List<Duel> events = new List<Duel>(2);
        public Duel duelSpot;
        public Landing landing;
        public Point throwStart;
        public Bolt bolt;
        public Ricochet ricochet;

        public int on, last, jumps, lives = 3, revivals, charge, transforms, score, cleared;
        public int dodges, escape;
        public float speed, threat, target, d, y = 471, vy, grace, age, entryTime, evade;
        public float dashLaunchY, dashLandedAt = -1;
        public float guard, inv, power, flash, stall = .5f, toast = 2.5f;
        public float timer, floor = 471, entryY, bx = 962, bossX = 962, swallow, depart, downX;
        public float arrived, endY;
        public bool seen, buffer, finalSeen, won, finished;
        public string phase = "", txt = "點一下，跳過斷掉的鐵軌！", reason = "";

        static readonly int[] RailHeights = { 465, 409, 464, 434, 492, 451 };
        static readonly string[] QueenNames = { "問號槌蝙蝠", "紫星魔女", "冰霜女王", "烈焰女王", "深淵女王" };
        static readonly string[] Shots = { "", "", "冰晶", "火球", "蝙蝠" };
        static readonly string[] Glow = { "", "#ff50ce", "#37ddff", "#ff521c", "#ff0644" };
        static readonly string[] Hot = { "", "#fff1b5", "#edffff", "#ffec83", "#ffce85" };
        static readonly int[] BouncePitches = { 784, 932, 698, 587 };

        // Keep long rails and exact 4.5 second boosts stable with float state.
        float distanceError, ageError, timerError, powerError, guardError;
        uint randomState;

        public static int QueenTier(int level) => level <= 1 ? 0 : level == 2 ? 1 : 2 + (level - 3) % 3;
        public static string QueenName(int tier) => QueenNames[tier];

        public RunModel(int level, int seed)
        {
            this.level = Max(1, level);
            tier = QueenTier(this.level);
            randomState = unchecked((uint)seed);
            int round = (this.level - 1) / 2;
            speed = 260 * Min(1.55f, 1 + .1f * ((round + 1) / 2));
            threat = Min(1.55f, 1 + .12f * (round / 2));

            int count = 18 + Min(12, round * 2);
            float x = -240, height = 471;
            var gaps = new float[count];
            for (int i = 0; i < count; ++i)
            {
                float width = i == 0 ? 1110 : 625 + (int)(Random01() * 260);
                gaps[i] = Limit(speed * (.51f + .13f * Random01()), 136, 243);
                roads.Add(new Road { x = x, y = height, w = width, end = x + width });
                x += width + gaps[i];
                height = RailHeights[(i + 1) % RailHeights.Length];
            }
            gaps[count - 1] = 0;
            target = roads[count - 1].end - 235;
            PlanDuels(gaps);
            MakeBats();
        }

        // Same deterministic generator used by V9's course regression checks.
        float Random01()
        {
            randomState = unchecked(randomState * 1664525u + 1013904223u);
            return (randomState >> 8) * (1f / 16777216f);
        }

        static float Limit(float x, float min = 0, float max = 1) => Max(min, Min(max, x));
        static float Smooth(float u) { u = Limit(u); return u * u * (3 - 2 * u); }
        static float Mix(float a, float b, float u) => a + (b - a) * u;
        static float Sine(float a) => (float)Sin(a);
        static float Cosine(float a) => (float)Cos(a);
        static void Add(ref float value, ref float error, float amount)
        {
            float step = amount - error;
            float next = value + step;
            error = (next - value) - step;
            value = next;
        }

        void Tone(float frequency, float duration = .15f, float delay = 0) =>
            Sound?.Invoke(frequency, duration, delay);
        void Sparks(float x, float y, string color, int count = 14) =>
            Burst?.Invoke(x, y, color, count);

        void PlanDuels(float[] gaps)
        {
            // Pin each marker 236 pixels into a flat rail. Resize platforms
            // within each stretch without changing the widths of any jumps.
            foreach (float ratio in new[] { .55f, .8f })
            {
                float at = target * ratio, aim = at - 236;
                int closest = 0;
                for (int i = 1; i < roads.Count; ++i)
                    if (Abs(roads[i].x - aim) < Abs(roads[closest].x - aim)) closest = i;
                events.Add(new Duel { at = at, index = closest });
            }

            float x = roads[0].x;
            int first = 0;
            for (int n = 0; n <= events.Count; ++n)
            {
                int end = n < events.Count ? events[n].index : roads.Count;
                float aim = n < events.Count ? events[n].at - 236 : target + 235;
                float spare = aim - x, raw = 0;
                for (int i = first; i < end; ++i)
                {
                    float min = first > 0 && i == first ? 592 : 490;
                    spare -= gaps[i] + min;
                    raw += roads[i].w - min;
                }
                for (int i = first; i < end; ++i)
                {
                    var road = roads[i];
                    float min = first > 0 && i == first ? 592 : 490;
                    road.x = x;
                    road.w = min + (road.w - min) * spare / raw;
                    road.end = x + road.w;
                    x = road.end + gaps[i];
                }
                first = end;
            }
            for (int i = 0; i < roads.Count - 1; ++i)
            {
                var a = roads[i];
                var b = roads[i + 1];
                for (int j = 1; j <= 3; ++j)
                {
                    float u = j * .25f;
                    stars.Add(new Star {
                        x = a.end - 72 + u * (gaps[i] + 152),
                        y = Mix(a.y, b.y, u) - 67 - 116 * Sine(Pi * u)
                    });
                }
            }
        }

        void MakeBats()
        {
            float margin = Max(229, speed * .82f);
            for (int i = 1; i < roads.Count - 1; ++i)
            {
                var road = roads[i];
                if (road.w < 2 * margin || events[0].index == i || events[1].index == i) continue;
                float x = road.x + margin + (.29f + Random01() * .42f) * (road.w - margin * 2);
                if (Min(Abs(x - events[0].at), Abs(x - events[1].at)) < speed * 2.25f) continue;
                if (bats.Count > 0 && x - bats[bats.Count - 1].x < Max(1150, speed * 3.55f)) continue;
                bats.Add(new Bat {
                    road = i, x = x, hover = bats.Count == 1 || (bats.Count > 1 && Random01() < .56f),
                    rate = 2.18f + Random01() * 1.62f, phase = Random01() * 2 * Pi, amp = 13 + Random01() * 12
                });
            }
        }

        public float BatHeight(Bat b)
        {
            float rail = roads[b.road].y;
            if (!b.hover) return rail - 36;
            float t = age * b.rate + b.phase;
            return rail - 78 - Sine(t) * b.amp - 6 * Sine(.61f * t + b.phase);
        }

        public bool NearBat()
        {
            if (guard > 0 || on < 0) return false;
            foreach (var b in bats)
                if (!b.gone && b.road == on && b.x > d && b.x - d < speed * 1.08f) return true;
            return false;
        }

        void CheckBats()
        {
            foreach (var b in bats)
            {
                if (b.gone) continue;
                float dx = b.x - d;
                if (dx < -49) { b.gone = true; continue; }
                if (dx > 46) break;
                float by = BatHeight(b);
                bool protectedRun = power > 0 || guard > 0;
                if (!protectedRun && (y < by - 23 || y - 138 > by + 24)) continue;
                b.gone = true;
                if (protectedRun) { Sparks(X + dx, by, "#ffe767", 11); Tone(984, .1f); }
                else if (landing == null) Hurt("碰到小蝙蝠！");
            }
        }

        public void Jump()
        {
            if (finished || arrived > 0 || power > 0 || landing != null) return;
            if (phase != "") { BattleTap(); return; }
            stall = 0;
            if (jumps >= 2) return;
            vy = jumps == 0 ? -777 : -580;
            grace = 0;
            on = -1;
            ++jumps;
            Tone(jumps == 1 ? 536 : 775);
            Sparks(X, y, "#fff6d6", 8);
        }

        public void Step(float dt)
        {
            if (finished || dt <= 0) return;
            Add(ref age, ref ageError, dt);
            flash = Max(0, flash - dt);
            toast -= dt;
            inv = Max(0, inv - dt);
            if (guard > 0)
            {
                Add(ref guard, ref guardError, -dt);
                if (guard < 0) guard = 0;
            }
            while (starPops.Count > 0 && age - starPops[0].when >= .58f) starPops.RemoveAt(0);
            if (arrived > 0) { Celebrate(dt); return; }
            evade = Limit(evade + (phase != "" ? dt * 2.2f : -dt * .98f));
            if (stall > 0) { stall -= dt; return; }
            if (phase != "") { Battle(dt); return; }

            bool protectedFlight = power > 0 || landing != null;
            if (power > 0)
            {
                float elapsed = Min(power, dt);
                Add(ref d, ref distanceError, speed * 2 * elapsed);
                Add(ref power, ref powerError, -elapsed);
                if (power < .000001f)
                {
                    power = powerError = 0;
                    PlanLanding(false);
                }
            }
            else if (landing != null) TravelLanding(dt);
            else
            {
                if (!won && CheckDuel(dt)) return;
                Run(dt);
            }
            if (on >= 0) last = on;
            for (int i = cleared + 1; i < roads.Count && d > roads[i].x + 20; ++i)
            {
                if (y > roads[i].y + 26) break;
                cleared = i;
                score += 50;
            }
            foreach (var star in stars)
            {
                if (star.got || star.x - d <= -157) continue;
                if (star.x - d >= 157) break;
                bool bonus = protectedFlight || power > 0;
                float dx = star.x - d, dy = star.y - y + 70;
                float radius = bonus ? 157 : 75;
                if (dx * dx + dy * dy < radius * radius) CollectStar(star, bonus);
            }
            if (phase == "") CheckBats();
            if (y > 634 && phase == "" && landing == null) { Hurt("掉到斷軌下方了！", true); return; }
            if (d >= target) CrossLine();
        }

        void Run(float dt)
        {
            Add(ref d, ref distanceError, speed * dt);
            int ground = -1;
            for (int i = last; i < roads.Count && d >= roads[i].x; ++i)
                if (d <= roads[i].end) { ground = i; break; }

            // Walking off an edge still allows a full first jump for 160 ms.
            if (on >= 0 && ground != on) { on = -1; grace = .16f; }
            if (on >= 0) return;
            grace -= dt;
            if (grace <= 0 && jumps == 0) jumps = 1;
            float before = y;
            vy += Gravity * dt;
            y = Max(194, y + vy * dt);
            if (ground >= 0 && vy >= 0 && before <= roads[ground].y + 26 && y >= roads[ground].y)
                Stand(ground);
        }

        void Stand(int index)
        {
            on = last = index;
            y = roads[index].y;
            vy = grace = jumps = 0;
        }

        void Hurt(string cause, bool fall = false)
        {
            if (power > 0 || landing != null || arrived > 0) return;
            bool protectedNow = inv > 0 || guard > 0;
            if (!protectedNow)
            {
                reason = cause;
                inv = .84f;
                if (--lives == 0)
                {
                    lives = 3;
                    guard = ReviveSeconds;
                    guardError = 0;
                    ++revivals;
                    Sparks(X, Min(y - 80, 483), "#fff587", 34);
                    Tone(440, .22f); Tone(659, .22f, .072f); Tone(880, .22f, .144f); Tone(1320, .22f, .216f);
                }
                else
                {
                    Sparks(X, Min(y - 55, 509), "#ff9da1", 13);
                    Tone(198, .12f);
                    txt = "再加油！"; toast = .65f;
                }
            }
            if (fall)
            {
                // Always rescue forward, including a fall during hit immunity.
                vy = grace = jumps = 0;
                on = -1;
                y = Min(y, 632);
                PlanLanding(true);
                return;
            }
            if (phase == "") return;
            buffer = false;
            bool deflect = protectedNow || guard > 0;
            if (phase == "pull")
            {
                if (deflect) { depart = Min(.85f, swallow); escape = 4; Phase("cross"); }
                else { swallow = .06f; Sparks(X, floor - 78, "#bdfaff", 16); }
            }
            else if (phase == "rush" || phase == "throw")
            {
                bolt = null; throwStart = null;
                Stand(last);
                if (deflect)
                {
                    Dodge();
                    Sparks(X + 46, floor - 74, "#ffe05c", 21);
                }
                else
                {
                    bx = bossX = 962;
                    Phase("ready");
                }
            }
        }

        void CollectStar(Star star, bool bonus)
        {
            star.got = true;
            score += 25;
            Sparks(X + star.x - d, star.y, "#ffec6f", 7);
            Tone(890 + charge * 122);
            if (bonus)
            {
                starPops.Add(new StarPop { x = X + star.x - d, y = star.y, when = age });
                return;
            }
            if (++charge < StarsToDash) return;
            charge = 0;
            power = DashSeconds;
            powerError = 0;
            ++transforms;
            dashLaunchY = y;
            y = Limit(y, 322, 346);
            on = -1;
            vy = grace = jumps = 0;
            flash = .66f;
            toast = 0;
            Sparks(X, y - 70, "#9affff", 32);
            Tone(600, .28f); Tone(850, .28f, .08f); Tone(1190, .28f, .16f);
        }

        void PlanLanding(bool rescue)
        {
            float dest = d + speed * .34f, runway = Max(225, speed * .92f);
            for (int i = Max(0, last); i < roads.Count; ++i)
            {
                var road = roads[i];
                float x = Max(dest, road.x + 60);
                if (i < roads.Count - 1 && x + runway > road.end) continue;
                float end = Min(x, target);
                landing = new Landing {
                    rescue = rescue, index = i, from = y, to = road.y, start = d, end = end,
                    drop = Min(speed * .46f, end - d)
                };
                return;
            }
        }

        void TravelLanding(float dt)
        {
            var a = landing;
            Add(ref d, ref distanceError, speed * dt);
            if (d >= a.end) { d = a.end; distanceError = 0; }
            if (a.rescue)
            {
                float k = Limit((d - a.start) / Max(1, a.end - a.start));
                y = Mix(a.from, a.to, Smooth(k)) - 114 * Sine(Pi * k);
            }
            else
            {
                float u = a.drop > 0 ? 1 - (a.end - d) / a.drop : 1;
                y = Mix(a.from, a.to, Smooth(u));
            }
            if (d < a.end) return;
            if(!a.rescue) dashLandedAt = age;
            Stand(a.index);
            landing = null;
            toast = .65f; txt = "安全著陸！";
            inv = Max(inv, .75f);
            Sparks(X, y - 6, "#c4faff", 9);
            Tone(580, .12f);
            // A gate crossed in flight belongs to the actual landing, including retries.
            if (!won && d >= events[Min(dodges, 1)].at) BeginDuel(d, on);
        }

        bool CheckDuel(float dt)
        {
            var next = events[Min(dodges, 1)];
            if (duelSpot != null) BeginDuel(duelSpot.at, duelSpot.index);
            else if (d > next.at)
            {
                if (on < 0) return false;
                BeginDuel(d, on);
            }
            else if (d + speed * dt >= next.at && y <= roads[next.index].y + 26)
                BeginDuel(next.at, next.index);
            else return false;
            return true;
        }

        void BeginDuel(float at, int index)
        {
            duelSpot = new Duel { at = at, index = index };
            d = at;
            distanceError = 0;
            floor = roads[index].y;
            last = index;
            power = grace = vy = jumps = 0;
            bx = bossX = 962;
            throwStart = null; bolt = null; buffer = false;
            on = y >= floor ? index : -1;
            entryY = y = Min(y, floor);
            toast = 0;
            Phase(dodges == 2 ? "summon" : seen ? "ready" : "debut");
            seen = true;
            Tone(255, .3f);
        }

        void ResumeRoad()
        {
            Phase("");
            stall = .3f;
            Stand(last);
            duelSpot = null;
        }

        void Phase(string next)
        {
            phase = next;
            timer = timerError = 0;
        }

        void Dodge()
        {
            ++dodges;
            score += 150;
            Phase("stun");
        }

        public float ReadyElapsed() =>
            timer - (phase == "ready" && dodges == 1 && tier >= 2 ? .75f : 0);

        void BattleTap()
        {
            if (phase == "pull")
            {
                ++escape;
                swallow = Max(0, swallow - .19f);
                Tone(600 + escape * 110);
                Sparks(X + 80, y - 70, "#83ffff", 9);
                if (escape == 4) { Phase("cross"); depart = swallow; swallow = 0; }
                return;
            }
            if (phase != "ready" && phase != "rush" && phase != "throw") return;
            if (phase == "ready" && ReadyElapsed() < .81f / threat) { buffer = true; return; }
            if (jumps >= 2) return;
            vy = jumps == 0 ? -790 : -525;
            on = -1;
            ++jumps;
            Tone(540);
            Sparks(X, y, "#ffe788");
        }

        void Battle(float dt)
        {
            float previous = timer;
            Add(ref timer, ref timerError, dt);
            float t = timer;
            if (phase == "ready" || phase == "rush" || phase == "throw" || phase == "stun")
            {
                if (buffer && ReadyElapsed() >= .81f / threat) { buffer = false; BattleTap(); }
                vy += Gravity * dt;
                y = Limit(y + vy * dt, 194, floor);
                if (y >= floor) Stand(last);
            }

            switch (phase)
            {
                case "debut":
                    y = Mix(entryY, floor, Smooth(t / .32f));
                    if (t >= .32f) on = last;
                    int beat = (int)(t / .39f);
                    if (t <= 2.36f && beat > (int)(previous / .39f)) Tone(191 + 24 * (beat % 2), .135f);
                    if (t >= 2.65f) Phase("ready");
                    break;
                case "ready":
                    if (ReadyElapsed() < .95f / threat) break;
                    if (tier >= 2) Launch();
                    else { Phase("rush"); Tone(180); }
                    break;
                case "throw":
                    MoveShot(t);
                    break;
                case "rush":
                    bx = 962 - 1190 * t * threat;
                    if (Abs(bx - X) < 52 && y > floor - 92) Hurt("再跳高一點！");
                    else if (bx < 115)
                    {
                        Dodge();
                        Sparks(115, floor - 172, "#fff65d");
                        Tone(340);
                    }
                    break;
                case "stun":
                    if (t <= 1.5f) break;
                    if (dodges == 2) Phase("summon");
                    else ResumeRoad();
                    break;
                case "summon":
                    if (t < .9f) break;
                    Phase("pulse");
                    Tone(290, .21f); Tone(580, .2f, .18f);
                    break;
                case "pulse":
                    if (previous < .54f && t >= .54f)
                    {
                        if (tier > 0 && !finalSeen && Movie != null)
                        {
                            // The host suspends Step and plays the quake when the film ends.
                            finalSeen = true;
                            timer = .54f;
                            timerError = 0;
                            Movie(tier);
                            return;
                        }
                        if (Pulse != null) Pulse();
                        else { Tone(53, .29f); Tone(47, .25f, .29f); Tone(56, .24f, .54f); }
                    }
                    if (t >= 1.43f) { Phase("pull"); escape = 0; swallow = .06f; Tone(125, .6f); }
                    break;
                case "pull":
                    swallow += dt * .225f * threat;
                    if (swallow >= 1) Hurt("被黑洞吸進去了！");
                    break;
                case "cross":
                    if (t < 1.04f) break;
                    Phase("slap");
                    InitRicochet();
                    Sparks(908, floor - (tier > 0 ? 162 : 121), "#ffed56", 32);
                    Tone(132, .22f); Tone(970, .12f, .09f);
                    score += 500;
                    break;
                case "slap":
                    StepRicochet(dt);
                    break;
                case "down":
                    if (t < 1.22f) break;
                    Phase("fall");
                    Tone(330, .22f); Tone(220, .22f, .11f); Tone(147, .4f, .22f);
                    break;
                case "fall":
                    if (t < 1.14f) break;
                    won = true;
                    toast = 1.7f; txt = "擊退魔王！ +500";
                    ResumeRoad();
                    break;
            }
        }

        // Both the warning and the launch use the animated hand's actual pivot.
        public Cast CastPose(float wind, float swing, float age, float entry = 0)
        {
            const float h = 205 * 1.115f;
            float fx = tier == 2 ? -.243f : tier == 3 ? -.24f : tier == 4 ? -.232f : -.235f;
            float fy = tier == 2 ? -.087f : tier == 3 ? -.085f : tier == 4 ? -.108f : -.175f;
            var p = new Cast {
                x = bossX + wind * 11 - swing * 18 + entry * 380,
                y = floor - wind * 8 + swing * 2 - entry * 49,
                angle = .095f * wind - .131f * swing, wind = wind, swing = swing,
                ox = -.014f * wind + .112f * swing, oy = -.092f * wind + .112f * swing
            };
            float dx = (fx - p.ox) * h, dy = (fy + p.oy) * h;
            float co = Cosine(p.angle), si = Sine(p.angle);
            p.px = p.x + dx * co - dy * si;
            p.py = p.y - h / 2 - 4 * Sine(age * 3.1f) - 4 + dx * si + dy * co;
            return p;
        }

        void Launch()
        {
            var p = CastPose(0, 1, age);
            throwStart = new Point { x = p.px, y = p.py };
            bx = p.px;
            bolt = new Bolt { tier = tier, x = p.px, y = p.py };
            Phase("throw");
            Sparks(p.px, p.py, Glow[tier], 8);
            Tone(tier == 2 ? 870 : tier == 3 ? 245 : 416, .14f);
            Tone(tier == 2 ? 1290 : tier == 3 ? 118 : 278, .16f, .07f);
        }

        public static (float x, float y, float angle) CastPath(
            int tier, float fromX, float fromY, float ground, float u, bool high)
        {
            return ShotPath(tier, fromX, fromY, ground, u, high, out _, out _);
        }

        // u = 1 at the hero. Continue past that point to draw a missed shot.
        static (float x, float y, float angle) ShotPath(
            int tier, float fromX, float fromY, float ground, float u, bool high,
            out int turn, out float bounceAt)
        {
            turn = -1;
            bounceAt = 0;
            float dx = X - fromX, x = fromX + dx * u;
            if (tier == 3)
            {
                float drop = ground - 49 - fromY;
                return (x, fromY + drop * u - 488 * u * (1 - u),
                    (float)Atan((drop + 488 * (2 * u - 1)) / dx));
            }
            if (tier == 4)
            {
                const float span = 220;
                float first = ground - (high ? 38 : 258), sign = high ? 1 : -1;
                float lead = Abs(first - fromY), travel = lead + span;
                float off = travel * u - lead;
                float v = (off % (span * 2) + span * 2) % (span * 2);
                turn = (int)Floor(off / span);
                bounceAt = (lead + span * turn) / travel;
                return (x, first - sign * (span - Abs(v - span)),
                    (float)Atan((v < span ? -sign : sign) * travel / dx));
            }
            return (x, Mix(fromY, ground - 49, Smooth(u / .88f)), 0);
        }

        void MoveShot(float t)
        {
            bool high = tier == 4 && dodges == 0;
            float u = t * threat / (tier == 2 ? .56f : .58f);
            var p = ShotPath(tier, throwStart.x, throwStart.y, floor, u, high, out int turn, out float bounceAt);
            if (tier == 4 && turn > bolt.turn)
            {
                var hit = CastPath(4, throwStart.x, throwStart.y, floor, bounceAt, high);
                Sparks(hit.x, hit.y, "#f5bcff", 10);
                Tone(hit.y < floor - 150 ? 864 : 464, .095f);
            }
            bx = bolt.x = p.x;
            bolt.y = p.y; bolt.angle = p.angle; bolt.turn = turn; bolt.progress = u;
            bool near = Abs(p.x - X) < (tier == 2 ? 48 : 38);
            bool overlap = y > p.y - (tier == 2 ? 35 : 22) && y - 137 < p.y + 23;
            if (near && overlap)
            {
                Hurt(high ? "蝙蝠飛高，別跳！" : "跳過" + Shots[tier] + "！");
                return;
            }
            if (p.x >= -54 && (tier != 3 || u < 1.05f)) return;
            if (tier == 3)
            {
                Sparks(X, floor - 9, "#ff7824", 11);
                Sparks(X, floor - 18, "#ffde74", 8);
                Tone(156, .11f);
            }
            Dodge();
            Sparks(bossX - 58, floor - 158, Hot[tier]);
            Tone(540);
            bolt = null; throwStart = null;
        }

        void InitRicochet()
        {
            int hits = 3 + (int)(Random01() * 2);
            var r = ricochet = new Ricochet { downX = 716 + Random01() * 150 };
            var land = new BouncePose(r.downX, floor - 80.5f, 161, Pi / 2);
            var origin = new BouncePose(953, floor - 139, 234, .08f);
            int start = 24;
            float speed = 2010 + Random01() * 210;
            for (int i = 0; i <= hits; ++i)
            {
                int side = i == hits ? 0 : i % 2 == 1 ? -1 : 1;
                var dest = land;
                float edgeY = 0;
                if (side != 0)
                {
                    // Offset the center by the rotated silhouette's furthest point.
                    float h = i == 0 ? 196 : 173 + Random01() * 14;
                    float a = side * (.13f + .07f * Random01());
                    float dx = tier > 0 ? side * (tier >= 3 ? 470 : 353) : side > 0 ? 609 : -610;
                    float dy = tier > 0 ? (tier >= 3 ? -34 : -325) : side > 0 ? 124.5f : -185.5f;
                    float x = (side > 0 ? 1200 : 0) - (dx * Cosine(a) - dy * Sine(a)) * h / 945;
                    float y = side > 0 ? Max(211, floor - 180 - Random01() * 39) : floor - 117 - Random01() * 33;
                    edgeY = y + (dx * Sine(a) + dy * Cosine(a)) * h / 945;
                    dest = new BouncePose(x, y, h, a);
                }
                float distance = Abs(dest.x - origin.x);
                float seconds = side != 0 ? distance / speed : .32f + distance / 3650;
                int frames = i == 0 ? 14 : (int)(120 * seconds + .5f);
                float duration = frames / 120f;
                float lift = Min((1840 + Random01() * 540) * duration * duration / 8, (origin.y + dest.y) / 2 - 204);
                r.path.Add(new Leg {
                    start = start, end = start + frames, side = side, from = origin, to = dest, edgeY = edgeY, lift = lift
                });
                start += frames + 7;
                origin = dest;
                if (i > 0) speed *= .93f;
            }
        }

        void StepRicochet(float dt)
        {
            var r = ricochet;
            r.remainder += 120 * dt;
            while (r.remainder >= 1)
            {
                r.remainder -= 1;
                var leg = r.path[r.hits];
                if (++r.frame != leg.end) continue;
                if (leg.side == 0)
                {
                    downX = r.downX;
                    Sparks(downX, floor - 8, "#ffe99a", 14);
                    Tone(104, .2f);
                    Phase("down");
                    return;
                }
                int pitch = BouncePitches[r.hits++];
                Tone(pitch, .105f); Tone(pitch * .5f, .08f, .016f);
                Sparks(600 + 596 * leg.side, leg.edgeY, "#fff687", 10);
            }
        }

        public BouncePose RicochetPose(int frame)
        {
            if (frame <= 24 || ricochet == null)
            {
                float k = Smooth((frame - 12) / 12f);
                return new BouncePose(945 + 8 * k, floor - 136 - 3 * k, 234, .08f * k);
            }
            var path = ricochet.path;
            int i = 0;
            while (i < path.Count - 1 && frame > path[i].end + 7) ++i;
            var leg = path[i];
            var a = leg.from;
            var b = leg.to;
            if (frame > leg.end)
            {
                if (leg.side == 0) return b;
                // Seven impact frames compress around the contact on the wall.
                float k = Sine(Pi * (frame - leg.end) / 7), wall = 600 + 600 * leg.side;
                b.sx = 1 - .15f * k; b.sy = 1 + .055f * k;
                b.x = wall + (b.x - wall) * b.sx;
                b.y = leg.edgeY + (b.y - leg.edgeY) * b.sy;
                return b;
            }
            float u = (frame - leg.start) / (float)(leg.end - leg.start), t = Smooth(u);
            return new BouncePose(Mix(a.x, b.x, u), Mix(a.y, b.y, u) - 4 * leg.lift * u * (1 - u),
                Mix(a.h, b.h, t), Mix(a.a, b.a, t) + .39f * leg.side * Sine(Pi * u));
        }

        public static float FinishStride(float t)
        {
            float left = 1 - Limit(t / .83f);
            return 135 * (1 - left * left);
        }

        void CrossLine()
        {
            d = target;
            score += 1000;
            arrived = .001f;
            endY = y;
            landing = null;
            power = vy = jumps = 0;
            txt = "抵達終點！  +1000"; toast = 2.1f;
            Tone(523, .36f); Tone(659, .36f, .11f); Tone(784, .36f, .22f); Tone(1047, .36f, .33f);
            Sparks(X, roads[roads.Count - 1].y - 95, "#ffe068", 25);
        }

        void Celebrate(float dt)
        {
            float previous = arrived;
            arrived += dt;
            float g = roads[roads.Count - 1].y;
            y = Mix(endY, g, Smooth(arrived / .37f));
            if (arrived > .37f) { on = roads.Count - 1; y = g; }
            if (previous < PickupTime && arrived >= PickupTime)
            {
                Sparks(X + FinishStride(arrived) + 19, g - 110, "#fff185", 23);
                Tone(1318, .33f); Tone(1568, .36f, .08f);
            }
            if (arrived >= 1.96f) finished = true;
        }

        public string Prompt()
        {
            if (arrived > 0 || phase == "cross" || phase == "slap") return "";
            if (phase != "") return BattleText();
            if (target - d < 670) return "";
            if (guard > 3.55f) return "滿心復活！";
            if (power > 0)
                return (DashSeconds - power < .92f ? "星核變身　" : "星核衝刺　") +
                    (Ceiling(power * 10 - 1e-5) / 10).ToString("0.0", CultureInfo.InvariantCulture) + " 秒";
            if (landing != null) return landing.rescue ? "飛回鐵軌！" : "準備降落！";
            if (NearBat()) return "跳過小蝙蝠！";
            if (toast > 0) return txt;
            return on >= 0 && roads[on].end - d < 155 ? "跳！" : "";
        }

        public string BattleText()
        {
            switch (phase)
            {
                case "debut": return (tier > 0 ? QueenName(tier) : "魔王") + "來了！";
                case "ready":
                case "throw":
                    if (tier < 2) return ReadyElapsed() < .81f / threat ? "小心直線衝刺！" : "快跳！";
                    if (phase == "ready" && ReadyElapsed() < 0) return QueenName(tier) + "回來了！";
                    if (tier == 4) return dodges == 0 ? "蝙蝠飛高，別跳！" : "蝙蝠飛低，跳起來！";
                    if (phase == "throw") return "跳過" + Shots[tier] + "！";
                    if (ReadyElapsed() < .76f / threat) return "小心" + Shots[tier] + "！";
                    return tier == 3 ? "跳過火球！" : "快跳！";
                case "rush": return "跳起來！";
                case "stun": return "躲過了！  " + dodges + " / 2";
                case "summon":
                    if (tier == 0) return "小心紅按鈕！";
                    if (tier == 1) return "小心紫色魔法！";
                    return (tier == 3 ? "火焰" : Shots[tier]) + "聚起來了！";
                case "pulse": return "黑洞來了！";
                case "pull": return "連點跳過黑洞！  " + escape + " / 4";
                case "cross": return "飛過黑洞！";
                case "slap": return "啪！ +500";
                case "down": return (tier > 0 ? QueenName(tier) : "魔王") + "暈倒了！";
                default: return "";
            }
        }
    }
}
