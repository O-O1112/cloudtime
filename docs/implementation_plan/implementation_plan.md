# CloudTime 市場上架、品牌命名、GitHub 與官網完整規劃書

## 1. 目標與架構總覽

將現有桌面應用升級為「**可直接上架 Microsoft Store / WinGet / GitHub Releases，並配有官方宣傳頁與公開隱私權網址**」的完整產品發行包。

### 1.1 `[需要架構決策]` 官網與發佈託管架構比較

| 比較項目 | 方案一：單倉整合 `website/` + GitHub Pages（推薦） | 方案二：獨立網站倉庫（Vercel / Cloudflare Pages） |
| :--- | :--- | :--- |
| **網址與隱私合規** | 自動取得 `https://o-o1112.github.io/cloudtime/` 與 `privacy.html`，可直接填入 Microsoft Store 審核必填的 Privacy URL | 需另建 Repo 並手動綁定外部託管帳號 |
| **下載按鈕同步** | 與主專案同一 Repo，直接透過 GitHub Releases API 或固定 `/releases/latest` 導向最新 `.exe` / `.msix` | 跨倉庫同步版本號與 Release 連結成本較高 |
| **部署與維護** | 新增 `.github/workflows/pages.yml` 即全自動部署，零額外費用、零外部金鑰 | 需跨平台維護兩套設定 |

> **採用建議**：採 **方案一（同倉 `website/` + GitHub Pages）** 與已定案的 **MSIX + NSIS 雙軌上架** 搭配，最快打通「程式碼 → GitHub Actions 自動打包 → Releases 下載 → 官網與商店隱私網址」完整閉環。

---

## 2. 品牌命名建議（Naming & Positioning）

保留原有雲朵吉祥物形象與現存資料庫路徑相容性（`com.cloudtime.assistant`），提供以下 3 組上架命名選項：

1. **方案 A（主推）：`CloudTime 雲時`（英文：`CloudTime` / GitHub Repo：`O-O1112/cloudtime`）**
   - **定位**：極簡好記、與既有桌面圖示與吉祥物視覺（`| |` 雙眼雲朵）完全一致，對繁中與英文市場搜詢（Screen Time / Focus）皆友善，且無痛沿用現有本機 DB 與程式名稱。
2. **方案 B：`CloudGuard 雲守`（GitHub Repo：`O-O1112/cloudguard`）**
   - **定位**：強調黑名單攔截與強制休息守護感，適合主打家長／自律控管場景。
3. **方案 C：`KumoRest 雲歇`（GitHub Repo：`O-O1112/kumorest`）**
   - **定位**：日系軟性陪伴風格，適合強調番茄鐘與護眼休息體驗。

> 下方計畫預設以 **方案 A（`CloudTime` / `O-O1112/cloudtime`）** 為準，確認後可依您的選擇一併套用顯示名稱與 Repo 名稱。

---

## 3. 詳細實作計畫

### 階段一：商店合規、隱私權與商用系統功能

1. **補齊開源授權與隱私文件**
   - 新增 [LICENSE](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/LICENSE)（MIT 授權）。
   - 新增 [PRIVACY.md](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/PRIVACY.md)（中英雙語隱私權聲明：詳列零遙測、純本地 SQLite 儲存、敏感標題自動遮罩、資料匯出與徹底刪除機制）。
2. **App 內合規功能強化**
   - **開機自動啟動**：
     - [Cargo.toml](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/Cargo.toml) 引入 `tauri-plugin-autostart`，並在 [lib.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/lib.rs)、[commands.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/commands.rs) 與 [capabilities/default.json](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/capabilities/default.json) 新增設定指令。
     - 自動偵測目前是否執行於 MSIX 商店容器：Win32 NSIS 版由 `tauri-plugin-autostart` 切換登錄檔；MSIX 版由 `AppxManifest.xml` 宣告 `windows.startupTask` 並提示或導引系統設定。
   - **使用者資料匯出（JSON 備份）**：
     - 於 [db.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/db.rs) 與 [commands.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/commands.rs) 新增 `export_user_data`，一鍵將統計紀錄、違規、規則與待辦匯出至 `Documents\CloudTime\`。
   - **設定頁「關於與隱私」區塊**：
     - 於 [SettingsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/SettingsPage.tsx) 加入版本號、開機自啟切換、匯出資料按鈕，以及繁中隱私權聲明／MIT 授權摘要彈窗。

### 階段二：Microsoft Store MSIX + NSIS + WinGet 打包準備

1. **高解析圖示與 Microsoft Store 視覺資產生成**
   - 撰寫資產生成腳本 `scripts/generate-store-assets.py`（以程式化抗鋸齒向量繪製雲朵吉祥物與 Bento 深藍／靛紫背景），產出：
     - `src-tauri/icons/`：`32x32.png`、`128x128.png`、`128x128@2x.png`、`256x256.png`、`512x512.png`、`icon.ico`、`icon.png`
     - `packaging/msix/Assets/`：`StoreLogo.png`、`Square44x44Logo.png`、`Square71x71Logo.png`、`Square150x150Logo.png`、`Wide310x150Logo.png`、`Square310x310Logo.png`（含 100% 與 200% Scale 資產）
2. **完善 Tauri 發行組態**
   - 更新 [tauri.conf.json](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/tauri.conf.json)：補齊 `publisher`、`copyright`、`shortDescription`、`longDescription`、`category`（`Productivity`）與 NSIS `license` 路徑。
3. **MSIX 與 WinGet 封裝管線**
   - 建立 `packaging/msix/AppxManifest.xml.template`（含 `runFullTrust`、桌面端進入點、`StartupTask`、`zh-TW` / `en-US` 語言宣告）。
   - 建立 `scripts/build-msix.ps1`：呼叫 Windows SDK `makeappx.exe`（已確認本機位於 `10.0.26100.0\x64`）將 `cloudtime.exe` 與 `Assets` 打包為可直接上傳 Partner Center 的 `.msix` 套件（亦支援選用自簽測試憑證本機驗證）。
   - 建立 `packaging/winget/` Manifest 範本（`O-O1112.CloudTime.yaml`、`installer.yaml`、`locale.zh-TW.yaml`）。
   - 建立 [docs/spec/store_listing_kit.md](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/docs/spec/store_listing_kit.md)：彙整 Microsoft Store 上架表格填寫對照（應用簡介、搜尋關鍵字、隱私權申報答題指南、年齡分級 IARCS 建議、螢幕截圖尺寸規範）。

### 階段三：GitHub 倉庫初始化與 CI/CD 自動化

1. **版控衛生與開源文件**
   - 建立 `.gitignore`（忽略 `node_modules/`、`dist/`、`src-tauri/target/`、`*.db*`、`.env`、`*.msix` 等建置產物）。
   - 重構 [README.md](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/README.md)（加入產品定位、功能截圖位、安裝方式、開發指南、隱私承諾與授權徽章）。
   - 新增 `.github/ISSUE_TEMPLATE/bug_report.md` 與 `feature_request.md`。
2. **GitHub Actions 自動化工作流**
   - `.github/workflows/ci.yml`：每次 Push / PR 自動執行 `npm run test`、`npm run build`、`cargo test`。
   - `.github/workflows/release.yml`：推送 `v*` Tag（如 `v0.1.0`）時，在 `windows-latest` Runner 自動執行建置並產出 NSIS `.exe`、MSIX `.msix` 與 `SHA256SUMS.txt` 發布至 GitHub Releases。
3. **遠端建倉與上傳**
   - 透過已認證的 `gh` CLI（帳號 `O-O1112`）執行 `git init`、建立 Repository 並推送 `main` 分支（預設可設為 `public` 以配合免費 GitHub Pages 與 WinGet 分發，亦可依您需求調整為 `private`）。

### 階段四：官方網站規劃與實作（`website/` + GitHub Pages）

1. **頁面結構設計**
   - **`website/index.html`**：延續 CloudTime 圓潤幾何 Bento 美學（深海藍 `#151D2E`、雲灰 `#F3F6FB`、薄荷綠 `#2DD4BF`、電光藍 `#3B5BFF`、珊瑚紅 `#FB7185`），無 Emoji、純 SVG 吉祥物互動動畫：
     - **Hero 區**：浮動雲朵吉祥物 + 主標語 + 「下載 Windows 版（NSIS / MSIX）」與「查看 GitHub」行動按鈕
     - **核心亮點 Bento 格線**：4 步驟新手引導、多螢幕全螢幕鎖定與小記、黑名單即時守護、夜間戰績單曬圖
     - **雙重隱私承諾卡片**：純本地 SQLite + 零遙測說明
     - **FAQ 與系統需求**：Windows 10/11 (x64) 說明
   - **`website/privacy.html`**：中英雙語完整隱私權政策公開網頁（可直接貼入 Microsoft Store Partner Center 隱私權政策網址欄位）。
2. **自動部署工作流**
   - 新增 `.github/workflows/pages.yml`：當 `website/` 或 `main` 更新時自動部署至 GitHub Pages。

---

## 4. 驗證計畫

1. **自動化測試與建置**：執行 `npm run test`、`npm run build`、`cargo test` 全數通過。
2. **本地打包雙軌驗證**：執行 `npm run tauri build`（NSIS `.exe`）與 `scripts/build-msix.ps1`（`.msix`），驗證兩者皆零錯誤產出。
3. **官網預覽檢查**：本機靜態預覽 `website/index.html` 與 `website/privacy.html` 確認 RWD 與連結正確。
4. **GitHub 上傳與 CI 驗證**：確認 `git push` 成功後 GitHub Actions (`ci.yml`、`pages.yml`) 狀態。
