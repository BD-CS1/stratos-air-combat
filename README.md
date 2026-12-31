# STRATOS｜蒼穹戰線

[立即遊玩](https://bd-cs1.github.io/stratos-air-combat/) · [原版遊戲入口](https://stratos-air-combat.bd-one.chatgpt.site/) · [版本紀錄](CHANGELOG.md)

駕駛原創雙發匿蹤戰機 SF-27A「游隼」，在座艙與機外視角之間切換。遊戲使用繁體中文介面，支援鍵盤、滑鼠與觸控。飛行、戰鬥、繪圖與聲音在裝置端執行。

![峽谷追擊的夕照與戰機](docs/media/canyon.webp)

| 任務 | 飛行目標 |
| --- | --- |
| 峽谷追擊 | 低空追蹤，擊落兩架敵機。 |
| 極夜纏鬥 | 在極光與雪山之間，對抗三架會施放干擾的敵機。 |
| 自由飛行 | 從海島跑道起飛，練習穿越五道光環，也能自由探索。 |

## 安裝與離線遊玩

1. 在線上開啟遊戲，選擇「安裝遊戲」。手機橫向畫面可點下載箭頭。
2. 在支援安裝的 Chrome 或 Edge 依提示安裝。iPhone 或 iPad 可用 Safari，點選「分享」→「加入主畫面」。
3. 從新圖示啟動一次，保持連線。在「離線狀態」確認顯示「可離線遊玩」後，即可關閉網路。快取約需 5.5 MB，包含全部任務、戰機鑑賞與音效。
4. 新版本下載完成後，回到任務選單，結束其他分頁的飛行再按「更新遊戲」。飛行中不會強制重載。

遊戲在本機保存設定與最近 100 次結算紀錄。不同裝置、瀏覽器與不同網址各自保存，沒有雲端同步。清除網站資料會移除快取、設定與紀錄。若瀏覽器清除了離線檔案，連線開啟遊戲並按「重試下載」。

## 操作

| 動作 | 操作方式 |
| --- | --- |
| 抬頭、俯衝 | 預設後拉或 ↓ 抬頭，前推或 ↑ 俯衝。在遊戲設定可選「一般操控」反向。 |
| 轉向、滾轉 | ← → 或 A、D。可切換手動滾轉。 |
| 推力、減速板 | W、S 調整推力，B 開啟減速板。 |
| 跟蹤與換目標 | 按住 Shift 跟蹤，Tab 換目標。 |
| 飛彈、機砲、誘餌 | F、空白鍵、X |
| 視角、改平、暫停 | C、H、Esc |
| 觸控 | 左側虛擬搖桿與推力鍵，右側使用武器與追蹤。建議橫向遊玩。 |

主選單「戰機鑑賞」支援拖曳旋轉、滾輪與雙指縮放，可切到後側開啟後燃器。

## 開發與版本管理

純 HTML、CSS 與 JavaScript。GitHub Pages 直接發布 `main` 的 `/docs`，免安裝前端套件。另一入口的靜態檔案需個別同步，兩站的發布相互獨立。

- `docs/flight.js`、`land.js`、`draw.js` 分別處理飛行與戰鬥、地形、飛行畫面。
- `docs/airframe.js`、`livery.js`、`air-render.js`、`inspect.js` 負責戰機造型、塗裝、渲染及鑑賞。
- `docs/game.js` 處理輸入與音效。`docs/pwa.js`、`manifest.webmanifest`、`sw.js` 管理安裝、快取及更新。
- `tools/` 包含地形、字型、圖示與離線清單工具。`tests/` 是可重複執行的檢查。

本機可從儲存庫根目錄執行以下指令，開啟 http://localhost:8080/ 。離線功能需要 HTTPS 或本機開發網址。

```sh
python3 -m http.server 8080 --directory docs --bind 127.0.0.1
```

修改遊戲後，先更新 `docs/pwa.js` 的版本與 `CHANGELOG.md`。若新增中文字，使用 `bash tools/font.sh` 重新產生字型子集。修改圖示後執行 `node tools/icons.cjs`。最後重新產生離線清單並測試。

```sh
node tools/offline.cjs
node tools/offline.cjs --check
node tests/pwa.cjs
node tests/pitch.cjs
node tests/airframe.cjs
node tests/trials.cjs
```

測試環境使用 Node.js 24 與 ImageMagick 的 `convert`。選用的字型和圖示工具需要 fontTools、Noto Sans CJK 與 Inkscape。合併到 `main` 會觸發 Pages 發布。確認新版本可離線啟動後，以 `v主版.次版.修訂版` 建立標籤及發行紀錄。

## 素材

Barlow 與 Noto 字型的授權文件隨遊戲保留在 [Barlow-LICENSE.txt](docs/media/Barlow-LICENSE.txt) 與 [Noto-LICENSE.txt](docs/media/Noto-LICENSE.txt)。本專案未另行授予其他程式與素材的開源授權。
