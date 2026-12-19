# 拯救世界的按鈕？｜Unity 6.7 版

這是 V9 夢境跑酷的 C# 專案。遊戲用 Unity 的 Canvas 繪製，透過 Input System 接收鍵盤、滑鼠與觸控操作。遊戲過程會從專案內載入圖片、字型、過場與音樂，無須開啟瀏覽器。

## 第一次開啟

1. 使用 Unity Hub 的「從硬碟新增專案」，選取 `nightcastle-game-jam-3` 儲存庫根目錄。本機位置是 `D:\gamejam\nightcastle-game-jam-3`，夥伴可使用自己複製到本機的路徑。該目錄下應同時看到 `Assets`、`Packages` 和 `ProjectSettings`。
2. 使用 Unity 6.7（`6000.7.1f1`）。首次開啟請連網，並確認 `git --version` 可執行。[manifest.json](Packages/manifest.json) 中的兩個 Instant Replay 套件從 GitHub 取得，另有 Unity 和 OpenUPM 的相依套件。若剛裝好 Git，重新啟動 Unity Hub 讓它讀取新的 PATH。請保留 [packages-lock.json](Packages/packages-lock.json) 中的版本。
3. 在 Project 視窗雙擊 [Main.unity](Assets/RiftGame/Scenes/Main.unity)，按上方 ▶ Play，切到 Game 視窗。畫面會在執行時建立，編輯模式的 Hierarchy 只需看到 Main Camera 和 Dream Runner。
4. 按空白鍵進房間，用左右鍵選角色，再按空白鍵上床睡覺。想直接試跑，可以在入夢時再按一次空白鍵。若按鍵沒有反應，先讓 Game 視窗取得焦點。

## 操作

| 情境 | 操作 |
| --- | --- |
| 片頭與標題 | 空白鍵或 Enter 直接進房間，也能點畫面 |
| 選角 | ←、→ 或數字 1～4，亦可點角色卡。星翼、赤焰對應星河基地，小雪、鈴鈴對應草莓蛋糕城 |
| 跑酷 | 按空白鍵、Enter、↑ 或點畫面跳躍。在空中再按一次可二段跳 |
| 星核變身 | 收集 6 顆星自動變身，以 2 倍速度凌空衝刺 4.5 秒。途中撿星只加分，時間不延長。結束後會自動找鐵軌降落 |
| 黑洞 | 被吸住時連按 4 次掙脫，角色會自動反擊 |
| 暫停與返回 | P 暫停或繼續，M 切換聲音，Esc 從遊戲回房間 |
| 過關 | 到終點加 1,000 分，空白鍵進下一關 |

各關約在路程 55% 與 80% 遇到魔王。衝刺中越過對戰點時，會在安全降落後才開戰。愛心耗盡會在當前進度回滿三顆心，並獲得 4.5 秒保護。

| 關卡 | 魔王 | 閃避方式 |
| --- | --- | --- |
| 1 | 問號槌蝙蝠 | 跳過直線衝刺 |
| 2 | 紫星魔女 | 跳過直線衝刺，第二次躲開後進入變身過場 |
| 3、6、9… | 冰霜女王 | 跳過冰晶 |
| 4、7、10… | 烈焰女王 | 看落點，跳過拋物線火球 |
| 5、8、11… | 深淵女王 | 第一波蝙蝠反彈到高處時留在地面，第二波低飛時起跳 |

第 3 關起三位女王持續輪替，沒有固定最後一關。第 13 關起每關有 30 段鐵軌，第 21 關起魔王攻擊速度達上限，第 23 關起跑速也達上限。

最高分、上次選角、聲音與震動設定由 `PlayerPrefs` 儲存。若系統拒絕讀寫，房間會顯示「設定與分數只保留到遊戲關閉」。仍可繼續過關，關閉遊戲後本次變更可能不會保留。

## 修改位置

主場景的 **Dream Runner** 已掛上 [RiftGame.cs](Assets/RiftGame/Scripts/RiftGame.cs)。可在 Inspector 切換片頭與魔王過場，修改預設角色、房間倒數秒數和地圖種子。倒數設成 0 可手動出發，地圖種子設成 0 表示隨機。已存的選角會優先於預設角色。

| `Assets/RiftGame/Scripts/` 內的程式 | 負責內容 |
| --- | --- |
| `RiftGame.cs`、`RiftControls.cs` | 進入點、畫面切換、鍵盤與觸控 |
| [RunModel.cs](Assets/RiftGame/Scripts/RunModel.cs) | 鐵軌、速度、跳躍、掉落、衝刺、魔王攻擊與分數 |
| `RiftMenus.cs`、`RiftDream.cs` | 選角與暫停選單、房間、時鐘、畫面碎裂與入夢 |
| `RiftRoad.cs`、`RiftCombatView.cs` | 跑步、場景、狀態列、魔王動作與特效 |
| [RiftDash.cs](Assets/RiftGame/Scripts/RiftDash.cs) | 四人專屬圖集的變身、高速循環、拖尾、還原與落地滑行 |
| `RiftDrawing.cs`、`InkLayer.cs` | 16∶9 畫布、自訂 uGUI 圖層、圖集取樣與文字 |
| `RiftAudio.cs`、`RiftFilm.cs` | 本機音樂、音效與過場播放 |

## 素材位置

以下子目錄都在 [Assets/RiftGame/Resources/Rift](Assets/RiftGame/Resources/Rift/) 內。載入路徑對應檔名，改名時也要更新腳本。交接時請連同 Unity 的 `.meta` 一起保留。

| 資料夾 | 內容 |
| --- | --- |
| `Art/` | 房間、兩張關卡背景、橋梁、四位角色、魔王、標題與按鈕。三位女王圖片保留 Read/Write，供投擲時分離手臂 |
| `Motion/` | 一般跑步使用 Stride 圖集。各角色的 Dash 圖集含變身、衝刺、拖尾及還原。舊 Wing 圖集保留備用 |
| `Auras/` | 三位女王各 40 格發光動畫，每位拆成兩張圖集 |
| `Films/` | 片頭及四段魔王過場，無聲原片轉為每秒 20 格的 JPEG 序列。`.bytes` 依序是小端序 Int32 格數、格數加一筆絕對位移、各格 JPEG |
| `Music/` | Chase 跑酷、Duel 魔王戰、Vortex 漩渦、Victory 過關、Rumble 震動、Strike 擊中音效、第三關聖誕節版及女王的三段《變身》 |
| `Fonts/` | 粉圓中文字型 Huninn 與授權文字 |

後續開發、開啟 Unity 和執行驗證都以這個儲存庫中的 [Assets/RiftGame/](./Assets/RiftGame/) 為準。先前的 `RiftBoss_Unity67` 與獨立壓縮包只保留當時的版本。建置清單將 [Main.unity](./Assets/RiftGame/Scenes/Main.unity) 排在第一個，團隊的 SampleScene 和錄影工具仍保留。遊戲素材與腳本可以從這個儲存庫獨立讀取。

## 第三關與女王配樂

水母姆（shuimumuu）提供的 4 個 MP3 都放在 [Music](./Assets/RiftGame/Resources/Rift/Music/)，遊戲直接從本機載入。第三關跑酷前、後段共用 [《第三關主場音樂－聖誕節》](https://suno.com/s/JR1VZtWs2vpwTFKL)（[stage3-christmas.mp3](./Assets/RiftGame/Resources/Rift/Music/stage3-christmas.mp3)，約 67 秒）。進入房間後點「配樂」，前、後段都會顯示「聖誕節版」。

女王戰與過場依序使用 [《變身》](https://suno.com/s/QQkJ4jAJrgtKmy1U) 的三段剪輯，選單的「女王變身」會顯示「已載入三段」。

| 階段 | 出場關卡 | 本機檔案 | 剪輯長度 |
| --- | --- | --- | --- |
| 一・冰霜女王 | 3、6、9… | [change-frost.mp3](./Assets/RiftGame/Resources/Rift/Music/change-frost.mp3) | 約 20.2 秒 |
| 二・烈焰女王 | 4、7、10… | [change-inferno.mp3](./Assets/RiftGame/Resources/Rift/Music/change-inferno.mp3) | 約 22.3 秒 |
| 三・深淵女王 | 5、8、11… | [change-abyss.mp3](./Assets/RiftGame/Resources/Rift/Music/change-abyss.mp3) | 約 13.8 秒 |

[RiftAudio.cs](./Assets/RiftGame/Scripts/RiftAudio.cs) 會優先循環播放對應的剪輯，直接沿用原本的切點。若缺某段且另有完整的 `change.mp3`，才會分析整首曲子的三段切點。完整曲請使用 **Decompress On Load**，三個剪輯可使用 **Compressed In Memory**。

**日後換回原版**　兩首同名的主場原曲尚未收錄。將 [前段（1:20）](https://suno.com/s/I6YUJ6KgjLje1psP) 存為 `stage3a.mp3`、[後段（1:11）](https://suno.com/s/V2uySb1uLJYFJTe6) 存為 `stage3b.mp3`，放進同一個 `Music/` 資料夾，連同 Unity 建立的 `.meta` 提交。保留聖誕節版即可。兩首齊備時，起跑播放前段，進度約 55% 進入女王戰，回到跑道後播放後段。若只補了一首，前後段共用該曲。若兩首都缺，優先用聖誕節版，聖誕節版也缺時才用內建 Chase。

## 四位角色的加速變身

| 角色 | 變身造型 | 動畫原檔 | Unity 圖集 |
| --- | --- | --- | --- |
| 星翼 | 藍白星徽賽車 | [falcon.webp](ArtSource/Dash/falcon.webp) | blueDash.png |
| 赤焰 | 紅金獅徽賽車 | [lion.webp](ArtSource/Dash/lion.webp) | redDash.png |
| 小雪 | 白狐與紅金光帶 | [fox.webp](ArtSource/Dash/fox.webp) | foxDash.png |
| 鈴鈴 | 黑白貓與紫金光帶 | [tuxedo-dash.webp](ArtSource/Dash/tuxedo-dash.webp) | catDash.png |

[ArtSource/Dash/](ArtSource/Dash/) 保留原始透明動畫。每份是 960 × 540 的 56 幀 WebP，每幀 40 毫秒，全長 2.24 秒。若傳檔後只看得到單張跑姿，先檢查幀數。Unity 直接讀取 [Motion/](Assets/RiftGame/Resources/Rift/Motion/) 下的 PNG，每張 4032 × 2592，從左上往右排成 7 欄 8 列，每格 576 × 324。請保留對應的 `.meta` 及 Max Size 4096，避免座標錯位。

[RiftDash.cs](Assets/RiftGame/Scripts/RiftDash.cs) 的 `DashFrame` 以第 0 幀起算。賽車只重複第 27～35 幀，白狐與黑白貓只重複第 30～40 幀。變身及還原各播一次，遇到長斷軌時以還原後的跑姿滑行至安全落點。[RunModel.cs](Assets/RiftGame/Scripts/RunModel.cs) 控制星星門檻、衝刺時長及落地保護。

直接遊玩無須另外安裝轉檔工具。美術替換原始動畫時，在可載入 `sharp` 套件的 Node.js 環境中，於專案根目錄執行 `node tools/bake-dash.cjs`，再把原檔與四張圖集一起交付。若動畫尺寸、幀數或時間軸變更，請同步調整 [轉檔工具](tools/bake-dash.cjs) 和 `DashFrame`。
