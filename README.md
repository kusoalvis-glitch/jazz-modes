# 爵士鋼琴調式練習

給自己用的 iPad 練習工具：六個平行調式（Ionian → Mixolydian → Dorian → Aeolian → 和聲小音階 → 旋律小音階），每次只改一個音。

純 HTML / CSS / JavaScript，不需要安裝任何東西，放上 GitHub Pages 就能用，也能離線使用。

---

## 一、資料夾裡有什麼

| 檔案／資料夾 | 用途 |
|---|---|
| `index.html` | 主畫面 |
| `tests.html` | 測試頁（拼法、對比說明、符號字型、缺字、離線清單、各版規則、聲音時序） |
| `manifest.webmanifest` | 「加入主畫面」用的設定（名稱、圖示、橫向） |
| `sw.js` | 離線快取（Service Worker） |
| `css/` | 外觀：`paper.css` 筆記本風格、`layout.css` 版面、`motion.css` 動畫、`fonts.css` 字型 |
| `js/theory.js` | 樂理資料：調式、拼法、和弦、「差在哪個音」的說明文字 |
| `js/audio.js` | 聲音：鋼琴取樣、持續音、示範播放、節拍器 |
| `js/keyboard.js` | 畫兩個八度的手繪鍵盤 |
| `js/storage.js` | 進度與設定存在瀏覽器裡（localStorage） |
| `js/drag.js` | 拖曳便利貼、記住位置、重設排列 |
| `js/motion.js` | 便利貼掉下來的動畫 |
| `js/wakelock.js` | 播放時不讓螢幕自動關掉 |
| `js/app.js` | 把以上全部組起來（主音連動、持續音開關、更新提示） |
| `js/modules/` | 八個分頁：`drone.js` 持續音、`reference.js` 參考卡、`compare.js` 對比、`cycle.js` 循環、`draw.js` 抽籤、`progress.js` 進度、`ear.js` 聽力、`iivi.js` ii–V–I |
| `js/practice.js` | 第 2 版的規則：解鎖順序、勾選清單、抽籤（不碰畫面，測試頁直接檢查這些規則） |
| `js/eartrain.js` | 第 3 版的規則：聽力測驗出題、短句可作答性驗證、混淆矩陣 |
| `js/iivi.js` | 第 3 版的樂理：大調 ii–V–I 的和弦拼法、伴奏聲部進行、循環排程 |
| `js/vendor/Tone.js` | 聲音函式庫（放在本機，不靠網路） |
| `samples/` | 鋼琴、簧風琴、管風琴的錄音檔 |
| `fonts/` | 字型（只留介面用到的字，所以很小） |
| `icons/` | 主畫面圖示 |
| `tools/` | 給電腦用的小工具（本機預覽、更新字型、產生圖示），不會上傳到網站也沒關係 |
| `.github/workflows/deploy.yml` | GitHub 自動部署設定（每次上傳都會自動換新版本號） |

**第 2 版（抽籤、進度）的規則：**
- 主音依固定順序解鎖：C G D F B♭ E♭ A A♭ E D♭ B F♯/G♭。
- 最新解鎖的主音 6 個調式全部勾完，才會出現「解鎖下一個主音」按鈕，按了才解鎖。
- 解鎖後取消勾選不會重新上鎖；只有「重設進度」會回到只解鎖 C（抽籤紀錄保留）。
- 未解鎖的主音只是不會被抽到，其他分頁仍可選全部 12 個主音。
- 抽到的組合會同時換掉全域主音與調式，其他分頁跟著換。
- 累積複習在已解鎖主音少於 3 個時，從已解鎖的主音抽，並顯示提示。
- 抽籤紀錄只保留最近 200 筆。

**第 3 版（聽力測驗、ii–V–I 伴奏）的規則：**
- 聽力測驗：主音從已解鎖的主音隨機挑，調式平均隨機（不會依答錯率調整比重）。
- 難度：第 1 級二選一（循環中相鄰）、第 2 級二選一（任意）、第 3 級四選一、第 4 級六選一。
- 每題先播一小節持續音（主音＋五度），再播題目；題目可以選「音階（上行＋下行）」或「短句（6～10 個音，以主音開始或結束）」。
- 短句一定包含「正解與每個錯誤選項不同的音」，由 `eartrain.js` 的 `checkQuestion` 驗證。
- 重播內容完全相同（速度也固定在出題當下）；作答前畫面不洩漏答案；答案只能送出一次。
- 作答後可「對照播放」：同一個短句交替播放正解和你的答案。作答後點其他選項，可以換成跟那個調式對照。
- 統計：各調式答對率、混淆矩陣、最常混淆的三組。只保留最近 500 題；「重設統計」會先確認。
- ii–V–I：只做大調 iim7–V7–Imaj7。主音＝ I 和弦的根音，12 個主音都能選。拼法依調號（G♭ 調是 A♭m7–D♭7–G♭maj7），F♯/G♭ 沿用原本的切換。
- 左手彈根音；右手彈三音＋七音，再加五音或九音，自動挑每個聲部移動最小的排法（12 調都不超過 2 個半音）。
- 播放 ii–V–I 或聽力題目時會自動暫停持續音，停止後恢復原本的開關。
- 播放中改速度立即生效；換主音或小節長度從下一輪開始。

資料格式升級成 schema 2；第 2 版（schema 1）的資料打開時會自動移轉，全部保留。

**總大小：約 6.9 MB**

| 部分 | 大小 |
|---|---|
| 鋼琴取樣（30 個檔） | 約 1.9 MB |
| 簧風琴取樣（8 個檔） | 約 1.9 MB |
| 管風琴取樣（8 個檔） | 約 2.3 MB |
| Tone.js | 約 0.3 MB |
| 字型 | 約 0.2 MB |
| 其他（程式、圖示） | 約 0.2 MB |

---

## 二、在電腦上預覽

在 PowerShell 裡進到這個資料夾，執行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1
```

然後用 Chrome 或 Edge 打開 <http://localhost:8765/>。測試頁是 <http://localhost:8765/tests.html>，最上面顯示「✅ 全部通過」就代表沒問題。

> 直接雙擊 `index.html` 打不開聲音，一定要透過上面的預覽方式。

---

## 三、之後要修改時的流程

1. **改檔案**（或請 Claude 幫你改）。
2. **如果改到介面上的中文字**，執行一次：
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File tools\update-fonts.ps1
   ```
   它會把新出現的字加進字型檔。沒做的話，新字會用 iPad 的系統字型顯示（不會壞，只是字體不一樣）。
3. **如果新增了檔案**（例如新的聲音或新的 js），要把檔名加進 `sw.js` 最上面的 `ASSETS` 清單，不然離線時會缺檔。測試頁第 7 項會幫你檢查清單裡的檔案是否都存在。
4. **打開 `tests.html` 確認全部 ✅。** 第 1～12 項會自動跑（約 1～2 分鐘；第 11 項是第二版的解鎖與抽籤，第 12 項是第三版的 ii–V–I 拼法、短句可作答性、混淆矩陣、資料移轉）；第 13 項是聲音測試（循環開頭不錯拍、ii–V–I 接縫不空拍、聽力重播完全相同、壞資料也能播放），要按「開始聲音測試」才會跑，約 3 分鐘，會發出聲音。測試會暫時改動瀏覽器裡的練習資料，跑完會自動還原。
5. **上傳到 GitHub**：這台電腦已經設定好 git，Claude 會直接 commit 並 push（以前的做法是把改過的檔案拖進 repository 網頁 → Commit）。
6. GitHub 會自動部署，大約 1 分鐘。**版本號會自動更新，不用手動改 `sw.js`。**
7. 下次在 iPad 上打開，右上角會出現一張便利貼「**有新版本，點此更新**」，點一下就換成新版。

---

## 四、iPad 使用須知

- **請從主畫面圖示開啟。** 在 Safari 打開網址 → 分享按鈕 → 「加入主畫面」。從主畫面打開時，進度和便利貼位置才會長期保存；只用 Safari 分頁開，iPad 可能在一段時間沒用之後自動清掉資料。
- **第一次一定要連網**，等「鋼琴音色準備好了」出現。之後就算沒有網路也能用。
- **沒有聲音？** 把音量調大，並確認沒開靜音（控制中心的鈴鐺圖示）。
- **請橫著拿 iPad。** 直的時候畫面會提示「請把 iPad 轉成橫向」。
- 播放持續音、示範、循環時，螢幕不會自動變暗（如果 iPad 支援的話）。

---

## 五、聲音與字型的來源和授權

### 鋼琴：Salamander Grand Piano
- 作者：Alexander Holm
- 授權：**CC BY 3.0**（可自由使用，但必須註明作者）
- 本專案使用 Tone.js 官方整理的 MP3 版本：<https://tonejs.github.io/audio/salamander/>
- 原始專案：<https://archive.org/details/SalamanderGrandPianoV3>

### 簧風琴（Harmonium）
- 取自 tonejs-instruments（作者 Nicholaus Brosowsky，<https://github.com/nbrosowsky/tonejs-instruments>）
- 原始錄音：Freesound 音效包 #330410，作者 donyaquick，授權 **CC0**（公眾領域）
- 註：tonejs-instruments 的 README 整體標示取樣為 CC BY 3.0，所以這裡仍註明出處。

### 管風琴（Organ）
- 同樣取自 tonejs-instruments
- 原始錄音：VSCO 2 Community Edition，Versilian Studios，授權 **CC0**（公眾領域，已在 versilian-studios.com 確認）

### 為什麼沒有用大提琴
tonejs-instruments 的大提琴取樣，原始錄音只涵蓋 C4–B4（Freesound，CC BY 4.0），但 repo 裡卻有到 C2 的檔案，來源與授權對不上。持續音需要低八度，所以改用授權清楚、音域夠低的簧風琴和管風琴。兩者的取樣都從 C2 開始、到 D5（簧風琴）或 F♯5（管風琴），持續音的八度設定（2–4）全部落在取樣範圍內，最多只需要把最近的取樣移調幾個半音。

### Tone.js
- 版本 15.1.22，授權 **MIT**，<https://github.com/Tonejs/Tone.js>

### 字型（全部為 SIL Open Font License 1.1）
| 字型 | 用途 |
|---|---|
| LXGW WenKai TC（霞鶩文楷 TC） | 中文 |
| Patrick Hand | 英文音名、按鈕 |
| Caveat | 手寫標題 |
| Noto Music | ♭ ♯ 𝄫 𝄪 ♮ 符號 |

字型檔是從 Google Fonts 下載的子集（只含介面用到的字）。

---

## 六、拼法規則（備忘）

- 每個音階一定用 7 個不同字母。
- 如果某個調會出現重降記號 𝄫（例如 D♭ Aeolian），會自動改用同音異名（C♯ Aeolian），並在卡片上註明「同音異名：原拼法為 D♭ Aeolian」，旁邊有按鈕可以改回原拼法。
- 哪些調會被換掉，是程式即時計算出來的，不是寫死的清單。測試頁會檢查全部 12 調 × 6 調式 = 72 種組合，在預設拼法下都不會出現 𝄫。
