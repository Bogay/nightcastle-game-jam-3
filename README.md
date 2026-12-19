# 拯救世界的按鈕？｜V9 資料夾與素材索引

## Unity 6.7 主專案

**專案名稱是 `nightcastle-game-jam-3`。** GitHub Desktop 和 Unity Hub 都選儲存庫根目錄。主場景是 [Main.unity](./Assets/RiftGame/Scenes/Main.unity)，主程式是 [RiftGame.cs](./Assets/RiftGame/Scripts/RiftGame.cs)。根目錄的 `RiftBoss_v9.html` 是獨立網頁版。

1. 安裝 Unity **6000.7.1f1** 和 Git，確認終端機能執行 `git --version`。第一次開啟請連網，讓 Unity 下載套件。即使從 GitHub 下載 ZIP，錄影工具仍會用 Git 取得 Instant Replay。
2. 複製儲存庫或解壓縮後，在 Unity Hub 加入同時含有 `Assets`、`Packages`、`ProjectSettings` 的資料夾。等套件與素材匯入完成。
3. 開啟 [Main.unity](./Assets/RiftGame/Scenes/Main.unity)，按 ▶ Play，在 Game 視窗按空白鍵進房間。用數字鍵 1～4 選角色，再按空白鍵出發。詳細操作見 [Unity-V9.md](./Unity-V9.md)。

**快速確認**　開始跑酷後應有背景音樂。收集 6 顆星會自動變身 4.5 秒。星翼和赤焰各有一台賽車，小雪變白狐，鈴鈴變黑白貓。按 Esc 回房間換人。若沒聽到音樂，請確認 Game 視窗沒有靜音，再以 M 切換遊戲聲音。

**Unity 素材**　[Art](./Assets/RiftGame/Resources/Rift/Art/) 放角色、魔王與場景，[Motion](./Assets/RiftGame/Resources/Rift/Motion/) 放動作與變身圖集。[Music](./Assets/RiftGame/Resources/Rift/Music/) 收錄 4 首內建配樂、2 個音效，以及水母姆提供的《第三關主場音樂－聖誕節》和 3 段《變身》。

**確認配樂**　在房間點「配樂」，第三關前、後段應顯示「聖誕節版」，女王變身應顯示「已載入三段」。遊戲直接播放本機音檔，不需要登入 Suno。兩首原版主場曲的預留檔名見 [第三關與女王配樂](./Unity-V9.md#第三關與女王配樂)。

## 網頁版

**想直接玩**　下載後用 Chrome 或 Edge 開啟 [RiftBoss_v9.html](./RiftBoss_v9.html)。按空白鍵進入房間，選好角色再按空白鍵出發。遊戲中按空白鍵跳躍，按 Esc 回房間。

**網頁素材**　從 [RiftBoss_v9/assets/](./RiftBoss_v9/assets/) 開始。V9 的 25 張 PNG、5 張 WebP 和 5 支 MP4 都放在這裡。下方依遊戲用途分類，點檔名就能查看原檔。兩個版本的素材各自載入，修改其中一邊不會同步到另一邊。

**網頁版配樂**　[音樂與音效](#音樂與音效) 列出合成配樂的程式位置和三首 Suno 原曲的檔名。單檔 HTML 尚未內嵌三首原曲，也不會載入 Unity 的 `Resources` 資料夾。

## 專案目錄

| 路徑 | 內容與用途 |
| --- | --- |
| [RiftBoss_v9.html](./RiftBoss_v9.html) | 打包好的單檔遊戲，可單獨複製給試玩者。修改素材後需重新打包。 |
| [RiftBoss_v9/](./RiftBoss_v9/) | 網頁版原始碼、素材與開發工具。網頁入口是 [index.html](./RiftBoss_v9/index.html)。 |
| [RiftBoss_v9/assets/](./RiftBoss_v9/assets/) | 圖片、動作圖集、施法動圖、影片及選配音樂。保留檔名大小寫與所在位置。 |
| [RiftBoss_v9/checks/](./RiftBoss_v9/checks/) | 自動測試，涵蓋角色動作、關卡、魔王、重生與音樂。 |
| [Assets/RiftGame/](./Assets/RiftGame/) | Unity 遊戲的主場景、C# 程式、美術、字型、過場與音樂。 |
| [ArtSource/Dash/](./ArtSource/Dash/) | 四人變身的透明 WebP 原檔。更新動畫時請依 [轉檔說明](./Unity-V9.md#四位角色的加速變身) 重建圖集，並一併提交 PNG 和對應的 `.meta`。 |
| [Assets/AutoClip/](./Assets/AutoClip/)、[Assets/AutoClipPlayers/](./Assets/AutoClipPlayers/) | 團隊既有的錄影工具及自動遊玩範例。 |
| [Packages/](./Packages/)、[ProjectSettings/](./ProjectSettings/) | Unity 套件清單及專案設定。 |
| [tools/](./tools/)、[.github/workflows/](./.github/workflows/) | 專案錄影、發行及自動化工作流程。 |

完整操作與規則見 [V9 玩法說明](./RiftBoss_v9/README.md)，離線啟動和音樂下載步驟見 [本機交接說明](./RiftBoss_v9/README-V9.md)。

## 角色與動作

| 角色 | 所屬地圖 | 角色立繪 | 跑步、跳躍與落地圖集 |
| --- | --- | --- | --- |
| 星翼（藍色機甲） | 星河基地 | [blue.png](./RiftBoss_v9/assets/blue.png) | [blueRun.png](./RiftBoss_v9/assets/blueRun.png) |
| 赤焰（紅色機甲） | 星河基地 | [red.png](./RiftBoss_v9/assets/red.png) | [redRun.png](./RiftBoss_v9/assets/redRun.png) |
| 小雪（白狐女孩） | 草莓蛋糕城 | [fox.png](./RiftBoss_v9/assets/fox.png) | [foxRun.png](./RiftBoss_v9/assets/foxRun.png) |
| 鈴鈴（貓耳女孩） | 草莓蛋糕城 | [cat.png](./RiftBoss_v9/assets/cat.png) | [catRun.png](./RiftBoss_v9/assets/catRun.png) |

四位角色共用 [wingPoses.png](./RiftBoss_v9/assets/wingPoses.png) 和 [wingTurn.png](./RiftBoss_v9/assets/wingTurn.png) 的展翼與轉身動作。[wings.js](./RiftBoss_v9/wings.js) 負責串接姿勢、翅膀和衝刺拖尾。[ascend.png](./RiftBoss_v9/assets/ascend.png) 是星翼的備用飛行姿勢。

## 關卡背景、鐵軌與按鈕

選角決定地圖。前往下一關會沿用同一張地圖，魔王依關卡更換。修改某張地圖的背景時，使用該地圖的所有關卡都會一起更新。

| 地圖 | 遠景背景 | 鐵軌橋面 | 跳躍與逃離黑洞按鈕 |
| --- | --- | --- | --- |
| 星河基地 | [space.png](./RiftBoss_v9/assets/space.png) | [spaceBridge.png](./RiftBoss_v9/assets/spaceBridge.png) | [blueKey.png](./RiftBoss_v9/assets/blueKey.png) |
| 草莓蛋糕城 | [cake.png](./RiftBoss_v9/assets/cake.png) | [cakeBridge.png](./RiftBoss_v9/assets/cakeBridge.png) | [pink.png](./RiftBoss_v9/assets/pink.png) |

鐵軌缺口、出怪位置與終點斑馬線由 [run.js](./RiftBoss_v9/run.js) 產生。調整地圖對應可搜尋 `worldFor`，調整終點外觀可搜尋 `finishLine`。

## 魔王與招式

| 關卡 | 魔王 | 立繪 | 施法動圖 | 施法短片 | 攻擊方式 |
| --- | --- | --- | --- | --- | --- |
| 1 | 問號槌蝙蝠 | [bat.webp](./RiftBoss_v9/assets/bat.webp) | — | — | 直線衝刺 |
| 2 | 紫星魔女 | [violet.png](./RiftBoss_v9/assets/violet.png) | — | [violet.mp4](./RiftBoss_v9/assets/violet.mp4) | 直線衝刺 |
| 3、6、9… | 冰霜女王 | [frost.png](./RiftBoss_v9/assets/frost.png) | [frostAura.webp](./RiftBoss_v9/assets/frostAura.webp) | [frost.mp4](./RiftBoss_v9/assets/frost.mp4) | 低空冰晶 |
| 4、7、10… | 烈焰女王 | [inferno.png](./RiftBoss_v9/assets/inferno.png) | [infernoAura.webp](./RiftBoss_v9/assets/infernoAura.webp) | [inferno.mp4](./RiftBoss_v9/assets/inferno.mp4) | 拋物線火球 |
| 5、8、11… | 深淵女王 | [abyss.png](./RiftBoss_v9/assets/abyss.png) | [abyssAura.webp](./RiftBoss_v9/assets/abyssAura.webp) | [abyss.mp4](./RiftBoss_v9/assets/abyss.mp4) | 斜向反彈蝙蝠 |

表中的「—」表示該魔王沒有這類獨立檔案。三位女王各有自己的素材組。換造型時，請一起核對同一列的立繪、動圖和短片，避免施法時切回舊造型。

| 想修改的項目 | 程式位置 |
| --- | --- |
| 魔王順序、名稱、配色與掌心位置 | [run.js](./RiftBoss_v9/run.js) 的 `queenTier`、`queenForms`、`castPose` |
| 收手、揮臂與投擲動作 | [throw-arm.js](./RiftBoss_v9/throw-arm.js) |
| 冰晶、火球與反彈蝙蝠的外觀 | [projectile.js](./RiftBoss_v9/projectile.js) 直接繪製 |
| 飛行軌跡與碰撞判定 | [run.js](./RiftBoss_v9/run.js) 的 `castPath`、`moveShot` |
| 夢境漩渦、魔王黑洞與吸引特效 | [vortex.js](./RiftBoss_v9/vortex.js) |

## 片頭、房間、道具與小怪

| 檔案 | 出現位置與備註 |
| --- | --- |
| [opening.mp4](./RiftBoss_v9/assets/opening.mp4) | 遊戲開場影片，長 6 秒。 |
| [logo.webp](./RiftBoss_v9/assets/logo.webp) | 標題圖案和飛在前方、到終點時收取的翅膀按鈕。 |
| [room.png](./RiftBoss_v9/assets/room.png) | 選角與入睡共用的臥室背景。時鐘和發光裂痕由程式繪製。 |
| [kids.png](./RiftBoss_v9/assets/kids.png) | 男孩、女孩站立與睡覺的圖集。裁切位置見 `run.js` 的 `crops` 和 `kid`。 |
| [star.png](./RiftBoss_v9/assets/star.png) | 沿路收集的星星、介面星星與暈眩效果。集滿 6 顆會自動展翼衝刺 4.5 秒。 |
| [sleepy.png](./RiftBoss_v9/assets/sleepy.png) | 路上的小蝙蝠。圖集左邊是睡姿，右邊是滯空姿勢。出現位置和動作見 `run.js` 的 `makeBats`、`drawBats`。 |

**找蝙蝠時**，第一關魔王用 `bat.webp`，路邊小怪用 `sleepy.png`，深淵女王丟出的蝙蝠由 `projectile.js` 繪製。

## 音樂與音效

Unity 版的曲目與檔名見 [第三關與女王配樂](./Unity-V9.md#第三關與女王配樂)。下表適用於網頁版。網頁版的離線配樂由 [run.js](./RiftBoss_v9/run.js) 的 `chaseTheme` 即時合成，提示音與震動音效可查 `tone`、`pulseSound`。[music.js](./RiftBoss_v9/music.js) 管理選曲、換曲和女王變身樂段。片頭與四支魔王短片均無音軌。

下面三首原曲需要另外取得。要讓夥伴離線聽到原曲，請依表格命名並放進 [RiftBoss_v9/assets/](./RiftBoss_v9/assets/)，再重新打包。

| 原曲 | 預留的相對路徑 | 播放時機 |
| --- | --- | --- |
| [第三關主場音樂 1](https://suno.com/s/I6YUJ6KgjLje1psP) | `RiftBoss_v9/assets/stage3a.mp3` | 第三關前段 |
| [第三關主場音樂 2](https://suno.com/s/V2uySb1uLJYFJTe6) | `RiftBoss_v9/assets/stage3b.mp3` | 第三關約 55% 後 |
| [變身音樂](https://suno.com/s/QQkJ4jAJrgtKmy1U) | `RiftBoss_v9/assets/change.mp3` | 分成三段，依序對應冰霜、烈焰與深淵女王 |

連網時可執行 [Get-Music.cmd](./RiftBoss_v9/Get-Music.cmd) 嘗試下載。若顯示 `CHECK`，請確認對應的 MP3 已放好。房間的「配樂」選單可查看歌曲是否已內建，手動選曲只對當次遊戲有效。

## 換素材後如何確認

1. **保留原始規格**。沿用原檔名、副檔名、透明邊界和圖集排列。若改了圖片尺寸，請核對 [bounds.json](./RiftBoss_v9/bounds.json) 的裁切範圍。角色動作還要檢查 `run.js` 的 `poses` 及 `wings.js` 的分格位置。
2. **預覽最新修改**。Windows 雙擊 [Play.cmd](./RiftBoss_v9/Play.cmd)。其他平台可在 `RiftBoss_v9/` 執行 `node Build-Offline.cjs`，開啟 [Build-Offline.cjs](./RiftBoss_v9/Build-Offline.cjs) 列出的暫存 HTML。這兩種預覽方式都保留根目錄原本的單檔版。
3. **更新交接用 HTML**。在儲存庫根目錄開啟 PowerShell，使用 Node.js 22 以上執行下列指令。[build.cjs](./RiftBoss_v9/build.cjs) 會更新 `index.html` 和根目錄的 `RiftBoss_v9.html`，接著執行 [基本測試](./RiftBoss_v9/test.cjs) 和 [各項測試](./RiftBoss_v9/checks/)。

```powershell
Set-Location -LiteralPath .\RiftBoss_v9
node build.cjs
if ($LASTEXITCODE -ne 0) { throw "打包失敗" }
node test.cjs
if ($LASTEXITCODE -ne 0) { throw "基本測試失敗" }
foreach ($file in Get-ChildItem -LiteralPath .\checks -Filter *.cjs) {
    node $file.FullName
    if ($LASTEXITCODE -ne 0) { throw $file.Name }
}
```

交接前，請再開一次根目錄的 `RiftBoss_v9.html`，確認畫面與音樂和預覽版本一致。給開發夥伴時，請一併保留整個 `RiftBoss_v9/` 原始碼資料夾。
