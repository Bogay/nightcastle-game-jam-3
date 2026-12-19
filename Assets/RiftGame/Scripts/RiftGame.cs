using UnityEngine;
using UnityEngine.InputSystem;
using static UnityEngine.Mathf;

namespace RiftV9
{
    /// <summary>V9 entry point. Serialized on the Dream Runner object in Main.unity.</summary>
    // Static data only contains pose/crop tables and parsed color values.
    // Scene objects, textures and run state belong to each Dream Runner instance.
    [Unity.Scripting.LifecycleManagement.NoAutoStaticsCleanup]
    [DisallowMultipleComponent]
    [DefaultExecutionOrder(-10)]
    public sealed partial class RiftGame : MonoBehaviour
    {
        [Header("遊戲起始設定")]
        [SerializeField] bool showOpening = true;
        [SerializeField,Range(0,3)] int startingHero = 0;
        [SerializeField,Min(0)] float bedroomCountdown = 6;
        [SerializeField] bool queenMovies = true;
        [SerializeField,Tooltip("零為每次隨機產生，固定數值可重現同一張地圖")] int mapSeed = 0;
        static readonly string[] heroKeys={"blue","red","fox","cat"};
        static readonly string[] heroNames={"星翼","赤焰","小雪","鈴鈴"};
        static readonly string[] movieKeys={"opening","violet","frost","inferno","abyss"};
        const string Pref="RiftV9.";
        string mode="title";
        int hero,level=1,high,shake=2;
        int world=>hero>=2?1:0;
        string HeroKey=>heroKeys[hero];
        string MapName=>world==0?"星河基地":"草莓蛋糕城";
        bool sound=true,opening,away,sessionOnly;
        float clock,timer,roomWait,demoTime;
        RunModel s;
        RiftAudio music;
        RiftFilm film;

        public RunModel Run => s;
        public string ScreenName => mode;
        public int CharacterIndex => hero;
        public int Level => level;

        // The live values belong to this game instance. A read-only profile must
        // never interrupt input, audio changes, or the frame that awards a score.
        static bool StorageUnavailable(System.Exception e) =>
            e is PlayerPrefsException || e is System.UnauthorizedAccessException ||
            e is System.Security.SecurityException || e is System.IO.IOException;

        int ReadPref(string key,int fallback=0)
        {
            try { return PlayerPrefs.GetInt(Pref+key,fallback); }
            catch(System.Exception e) when(StorageUnavailable(e)){
                sessionOnly=true;
                return fallback;
            }
        }
        void SetPref(string key,int value)
        {
            if(sessionOnly)return;
            try { PlayerPrefs.SetInt(Pref+key,value); }
            catch(System.Exception e) when(StorageUnavailable(e)){sessionOnly=true;}
        }
        void SavePrefs()
        {
            if(sessionOnly)return;
            try { PlayerPrefs.Save(); }
            catch(System.Exception e) when(StorageUnavailable(e)){sessionOnly=true;}
        }

        void Awake()
        {
            var camera = Camera.main;
            if(!camera){
                var go = new GameObject("Main Camera", typeof(Camera));
                go.tag="MainCamera";
                camera=go.GetComponent<Camera>();
                camera.transform.position=new Vector3(0,0,-10);
                camera.orthographic=true;
            }
            camera.clearFlags=CameraClearFlags.SolidColor;
            camera.backgroundColor=C("#140d32");
            if(!FindAnyObjectByType<AudioListener>())camera.gameObject.AddComponent<AudioListener>();
            InitScreen();
            hero=Clamp(ReadPref("hero",startingHero),0,3);
            high=Max(0,ReadPref("record"));
            shake=Clamp(ReadPref("shake",2),0,2);
            sound=ReadPref("sound",1)!=0;
            music=gameObject.AddComponent<RiftAudio>();
            music.SetSound(sound);
            film=new RiftFilm();
            if(showOpening)PlayFilm(0);
        }
        void OnDestroy(){film?.Dispose();ClearBattleArt();}
        void OnApplicationPause(bool pause){away=pause;if(pause)PauseIfRunning();}
        void OnApplicationFocus(bool focus){if(!focus)PauseIfRunning();}
        void PauseIfRunning(){if(mode=="play"||mode=="demo")Switch("pause");}
        void Switch(string next){mode=next;timer=0;}
        void PlayFilm(int tier)
        {
            opening=tier==0;
            if(film.Open(movieKeys[tier])) Switch("movie");
            else EndFilm(false);
        }
        void EndFilm(bool toRoom)
        {
            film.Close();
            if(opening){
                if(toRoom)Room(true);
                else Switch("title");
            } else {Switch("play");music.Rumble();}
        }
        void Room(bool countdown)
        {
            film.Close();
            s=null;
            level=1;
            roomWait=countdown?bedroomCountdown:0;
            Switch("room");
            SavePrefs();
        }
        void Choose(int index)
        {
            hero=(index+4)%4;
            SetPref("hero",hero);
            if(roomWait>0)roomWait=bedroomCountdown;
            music.Tone(540+60*hero);
        }
        void Begin(int n,bool dream=false)
        {
            level=Max(1,n);
            // Load the selected transformation before the first six-star pickup.
            Art(dashSheets[hero]);
            var seed=mapSeed==0?Random.Range(1,int.MaxValue):mapSeed+level;
            s=new RunModel(level,seed);
            s.Sound=music.Tone;s.Burst=Burst;s.Pulse=music.Rumble;
            if(queenMovies)s.Movie=PlayFilm;
            sparks.Clear(); roomWait=0;
            if(dream){music.Tone(620);Switch("intro");}else Switch("play");
        }
        void EndDream()
        {
            s.entryTime=Clamp(timer-9.98f,0,2.12f);
            s.stall=.23f;
            Switch("play");
        }
        void Mute()
        {
            sound=!sound;SetPref("sound",sound?1:0);
            music.SetSound(sound);if(sound)music.Tone(510);
        }
        public void BackToRoom()
        {
            if(mode=="movie"&&opening)EndFilm(false);
            else if(mode=="demo")Switch("pause");
            else if(mode=="room")roomWait=0;
            else Room(false);
        }
        public void Press()
        {
            switch(mode){
                case "movie":EndFilm(opening);break;
                case "title":case "shrink":Room(true);break;
                case "room":Begin(1,true);break;
                case "intro":EndDream();break;
                case "play":s.Jump();break;
                case "demo":Switch("pause");break;
                case "pause":Switch("play");break;
                case "result":Begin(level+1);break;
                default:Room(false);break;
            }
        }
        void InputFrame()
        {
            var k=Keyboard.current;
            if(k!=null){
                if(k.escapeKey.wasPressedThisFrame){ BackToRoom();return; }
                if(k.spaceKey.wasPressedThisFrame||k.enterKey.wasPressedThisFrame||
                    (mode=="play"&&k.upArrowKey.wasPressedThisFrame)){Press();return;}
                if(k.mKey.wasPressedThisFrame)Mute();
                if(k.pKey.wasPressedThisFrame&&(mode=="play"||mode=="pause")){Switch(mode=="play"?"pause":"play");return;}
                if(mode=="room"){
                    if(k.leftArrowKey.wasPressedThisFrame) Choose(hero-1);
                    else if(k.rightArrowKey.wasPressedThisFrame) Choose(hero+1);
                    else if(k.digit1Key.wasPressedThisFrame) Choose(0);
                    else if(k.digit2Key.wasPressedThisFrame) Choose(1);
                    else if(k.digit3Key.wasPressedThisFrame) Choose(2);
                    else if(k.digit4Key.wasPressedThisFrame) Choose(3);
                }
            }
            Vector2 p;
            var touch=Touchscreen.current;
            var mouse=Mouse.current;
            if(touch!=null&&touch.primaryTouch.press.wasPressedThisFrame)p=touch.primaryTouch.position.ReadValue();
            else if(mouse!=null&&mouse.leftButton.wasPressedThisFrame)p=mouse.position.ReadValue();
            else return;
            p=new Vector2(600+(p.x-Screen.width*.5f)/Scale,337.5f-(p.y-Screen.height*.5f)/Scale);
            if(p.x>=0&&p.x<=1200&&p.y>=0&&p.y<=675)Tap(p);
        }
        static readonly float[] beatAt={1.1f,2,2.55f,3.1f,3.65f,4.4f,4.53f,5.28f,6.5f,8.55f,8.72f,8.89f,9.1f,11.36f,11.56f};
        static readonly int[] beatHz={350,570,570,570,570,800,600,122,91,430,690,880,1160,180,660};
        void Tick(float dt)
        {
            if(mode!="pause"){clock+=dt;timer+=dt;}
            switch(mode){
                case "movie":
                    if(!film.Sample(timer))EndFilm(false);
                    break;
                case "shrink":
                    if(timer>=.82f)Room(true);
                    break;
                case "room":
                    if(roomWait>0&&(roomWait-=dt)<=0)Begin(1,true);
                    break;
                case "demo":
                    demoTime+=dt;
                    if(demoTime>=.54f&&demoTime-dt<.54f)music.Rumble();
                    if(demoTime>=1.55f) Switch("pause");
                    break;
                case "intro":
                    for(int i=0;i<beatAt.Length;i++)if(timer>=beatAt[i]&&timer-dt<beatAt[i])
                        music.Tone(beatHz[i],beatAt[i]>=4?.54f:.12f);
                    if(timer>=12.1f)EndDream();
                    break;
                case "play":
                    for(float left=dt;left>0&&mode=="play";left-=1f/120f)
                        s.Step(Min(1f/120f,left));
                    AdvanceSparks(dt);
                    if(s.arrived>0&&s.score>high){
                        high=s.score;SetPref("record",high);SavePrefs();
                    }
                    if(s.finished)Switch("result");
                    break;
            }
        }
        void Update()
        {
            if(away)return;
            InputFrame();
            Tick(Min(Time.deltaTime,.08f));
            music.Music(mode=="demo"?"pause":mode,level,s==null?0:s.d/s.target,s?.tier??0,
                        mode=="movie"&&opening?"opening":s?.phase??"");
            BeginScreen();
            switch(mode){
                case "title":case "shrink": DrawTitle(clock,mode=="title"?0:timer/.82f);break;
                case "movie": Pic(film.Frame,600,337.5f,1200,675); SkipButton();break;
                case "intro": DrawDream(timer);SkipButton();break;
                case "room": DrawRoom();break;
                case "help":case "music": DrawBedroom(0,true);DrawPanel();break;
                default:
                    DrawRoad();
                    if(mode=="play"||mode=="demo")DrawHud();else DrawPanel();
                    break;
            }
            EndScreen();
        }
    }
}
