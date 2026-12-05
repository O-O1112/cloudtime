[繁體中文](README.md) | [English](README.en.md)

# CloudTime 雲時 — Windows 螢幕時間與專注小助手

> 100% 本地優先（Local-First）、零遙測的 Windows 11/10 桌面自律助手。結合圓潤幾何 Bento 視覺設計、桌面透明懸浮吉祥物、多螢幕全螢幕休息／黑名單守護、鎖定期間「未完成代辦小記」、深度統計圖表與夜間戰績單。

- **官方網站**：https://o-o1112.github.io/cloudtime/
- **隱私權政策**：https://o-o1112.github.io/cloudtime/privacy.html
- **授權條款**：[MIT License](LICENSE)

## 介面預覽

<table>
  <tr>
    <td><img src="website/assets/screenshots/overview-zh.png" alt="CloudTime 儀表板總覽" /></td>
    <td><img src="website/assets/screenshots/analytics-zh.png" alt="CloudTime 深度統計圖表" /></td>
  </tr>
  <tr>
    <td><img src="website/assets/screenshots/alert-zh.png" alt="CloudTime 多螢幕休息守護" /></td>
    <td><img src="website/assets/screenshots/report-zh.png" alt="CloudTime 夜間戰績單" /></td>
  </tr>
</table>

## 核心功能

- **4 步驟動畫新用戶引導**：首次啟動流暢設定每日上限、單次專注／休息節奏、預設黑白名單與吉祥物台詞（設定頁支援隨時重播）。
- **Win32 低耗能前景偵測**：追蹤應用程式執行檔與視窗標題，支援鍵鼠閒置自動暫停，並自動將密碼管理員／無痕視窗標題遮罩為 `[已遮罩]`。
- **多螢幕全螢幕提醒與休息守護**：時間到或休息中同步覆蓋所有螢幕，保留「未完成代辦小記」輸入；按 `關閉 +1 (ESC)`、`退出休息 +1 (ESC)`、`ESC` 或 `ALT+F4` 均會明確記錄違規並追蹤違規後超用時長。
- **黑名單啟動即時攔截**：開啟黑名單程式時立即全螢幕警告並附帶冷卻防重複，記錄實際觸發程式名稱。
- **深度統計與夜間戰績單**：24H 時間軸、7×24 熱力圖、5 軸專注雷達、比例方塊 Treemap、視窗明細與每日 S / A+ / B / C 戰績單（支援複製圖片與匯出 PNG）。
- **純本機智慧引擎**：視訊會議與白名單深度心流自動緩衝順延（`smart_flow_protection`）、灰色未分類軟體一鍵加入黑白名單推薦、7×24 黃金專注時段與一鍵調參建議，以及多情境小雲朵對話。
- **上架就緒與資料主權**：支援開機自動啟動（NSIS `tauri-plugin-autostart` / MSIX `StartupTask`）、一鍵匯出 JSON 個人備份與一鍵清除紀錄。

## 安裝與下載

- **Windows 安裝程式（NSIS）** 與 **Microsoft Store 套件（MSIX）**：前往 [Releases](https://github.com/O-O1112/cloudtime/releases/latest) 下載。

## 本機開發與雙軌打包

### 環境需求
- Windows 11 / 10 (x64)
- Node.js 22+ 與 npm
- Rust (`cargo` / `rustc`)
- Windows 10/11 SDK（如需打包 `.msix`，須含 `makeappx.exe`）

### 常用指令

```powershell
# 1. 安裝依賴與執行測試
npm install
npm run test
cd src-tauri && cargo test && cd ..

# 2. 開發預覽
npm run tauri dev

# 3. 產生桌面圖示與 Microsoft Store MSIX 視覺資產
python scripts/generate-store-assets.py

# 4. 編譯 Release 與 NSIS 安裝程式
npm run tauri build

# 5. 打包 Microsoft Store .msix 套件
powershell -ExecutionPolicy Bypass -File scripts/build-msix.ps1
```

## 目錄結構

- `src/`：React + TypeScript + Tailwind CSS 前端介面與圖表元件
- `src-tauri/`：Rust 核心後端（Win32 前景偵測、SQLite 儲存、多視窗遮罩、系統匣、開機自啟）
- `packaging/`：Microsoft Store `AppxManifest.xml.template`、MSIX 資產與 WinGet Manifest 範本
- `scripts/`：商店圖示資產生成與 `.msix` 打包腳本
- `website/`：GitHub Pages 官方宣傳網站與公開隱私權條款頁
- `tests/`：前端統計、評級與引導精靈單元測試
- `docs/`：實作規劃書、上架填表指南（`docs/spec/store_listing_kit.md`）與驗收紀錄
