# 讀書手帳

個人讀書網站，有三個頁面：

- **每週行事曆**：橫軸是星期一到星期日，直軸是 07:00–23:00 的時間軸。顯示每週課表、自己加的行程和作業截止時間。
- **讀書進度**：每週的上課內容，可以依科目篩選，也可以按週瀏覽。
- **作業**：自己記的作業加上 NTU COOL 自動同步的作業，依截止日分組，可以打勾標記完成。

## 資料存在哪裡

| 內容 | 位置 | 誰會更新 |
|---|---|---|
| 課表、上課進度、手動作業 | `data/*.json` | Claude（你傳內容給它）或你自己改檔案 |
| NTU COOL 作業 | `data/cool.json` | GitHub Actions 每天自動同步 |
| 在網頁上新增／修改的內容 | 瀏覽器 localStorage | 你在網頁上操作，只存在那台裝置 |

在網頁上新增的內容只存在那台裝置。到「⚙ 設定 → 匯出」把檔案交給 Claude，就能寫進 repo，所有裝置都看得到。

> ⚠️ 這個 repo 是公開的，`data/` 裡的內容任何人都看得到。

## 設定 NTU COOL 自動同步

1. 登入 [NTU COOL](https://cool.ntu.edu.tw)，點左側「帳號」→「設定」。
2. 往下找到「已核准的整合」，按「+ 新增存取權杖」，用途填「讀書手帳」，產生後**複製 token**（只會顯示一次）。
3. 到這個 repo 的 **Settings → Secrets and variables → Actions → New repository secret**：
   - Name：`COOL_TOKEN`
   - Secret：貼上剛剛的 token
4. 到 **Actions → 同步 NTU COOL 作業 → Run workflow** 先手動跑一次，確認成功。

之後每天台灣時間 06:17 和 18:17 會自動同步，有變化才會 commit。

token 存在 GitHub Secrets 裡，不會出現在網站或程式碼中。token 等同你的 COOL 帳號權限，不要貼到其他地方。

## 本機預覽

```bash
python3 -m http.server 8000
# 打開 http://localhost:8000
```

直接雙擊 `index.html` 會讀不到 `data/` 的檔案，一定要透過伺服器開啟。
