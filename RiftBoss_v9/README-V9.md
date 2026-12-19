# 拯救世界的按鈕？｜V9 本機交接

直接開啟儲存庫根目錄的 `RiftBoss_v9.html` 即可遊玩。想使用本機新增的音檔，請在 `RiftBoss_v9` 資料夾雙擊 `Play.cmd`。按空白鍵進房間，選好角色後按「上床睡覺」。遊戲中按空白鍵跳躍，按 Esc 回房間。先按一次按鍵或點畫面，瀏覽器才會播放聲音。

## 音樂及影片

V9 的關卡配樂和音效由 `run.js` 在本機合成。片頭及四支魔王影片均無獨立音軌。上線版另從 Suno 載入下列三首原曲，這三個 MP3 需另外取得。

| 用途 | 檔案位置 | 對應原曲 |
| --- | --- | --- |
| 第三關前段 | `assets/stage3a.mp3` | [Suno 前段](https://suno.com/s/I6YUJ6KgjLje1psP) |
| 第三關後段 | `assets/stage3b.mp3` | [Suno 後段](https://suno.com/s/V2uySb1uLJYFJTe6) |
| 冰霜、烈焰、深淵女王的三段變身配樂 | `assets/change.mp3` | [Suno 變身曲](https://suno.com/s/QQkJ4jAJrgtKmy1U) |

連網時執行 `Get-Music.cmd`，從遊戲原本使用的 `cdn1.suno.ai` 嘗試取得缺少的曲目。它會檢查檔案大小和 MP3 開頭的音框，保留現有檔案。若顯示 `CHECK`，可重新執行，或將原始 MP3 依表格命名後放入 `assets`，再開啟 `Play.cmd`。若缺曲或瀏覽器無法解碼，遊戲會使用內建配樂。

在房間點「配樂」可確認三個欄位。已打包的音檔會標示「已內建」。遊戲在第三關約 55% 處換曲，女王出招時切到對應樂段。

## 夥伴如何離線測試

- **Windows 10 / 11** 直接執行遊戲資料夾內的 `Play.cmd`。它會將程式、圖片、影片和本機音檔組成 `%LOCALAPPDATA%\Nightcastle-GameJam-3\V9.html`，以預設瀏覽器開啟。建議使用 Edge 或 Chrome。每次修改後再執行一次即可。這個暫存頁留在電腦上，不必推到 GitHub。
- **其他平台或已有 Node.js** 在 `RiftBoss_v9` 資料夾內執行 `node Build-Offline.cjs`，用瀏覽器開啟終端機印出的 HTML 路徑。使用 Node.js 18 以上即可，不用安裝套件。
- **網頁開發** `index.html` 是上線版原始入口，會沿用原先的音樂載入設定。離線測試請用上述啟動方式，才能讀取後來放進去的 MP3 和三張動態 WebP，並避開瀏覽器直接讀取本機檔案的限制。

## 原始檔對照

| 路徑 | 內容 |
| --- | --- |
| `index.html` | 頁面、介面樣式、圖片裁切範圍及腳本順序 |
| `run.js` | 遊戲流程、控制、關卡、重生、音效及內建配樂 |
| `music.js` | 第三關換曲、女王配樂分段及音檔選擇 |
| `wings.js` | 展翼與衝刺 |
| `throw-arm.js`、`projectile.js` | 魔王出手動作及投射物 |
| `vortex.js` | 漩渦特效 |
| `assets/` | 25 張 PNG、5 張 WebP、5 支 MP4，以及另外取得的原曲 |

遊戲檔對應版本 `837d28a71cf57cd6285b9641041ff3311998392c`。遊戲入口與資源共 42 個檔案。開發、測試及重新產生根目錄 HTML 的方式請見同目錄的 `README.md`。
