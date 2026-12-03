# CloudTime 雲時 支援中英文（繁體中文 / English）實作計畫

## 1. 目標與範圍

讓 **CloudTime 桌面端所有視窗**、**系統匣選單**、**官方網站 (`website/`)** 與 **GitHub 說明文件 (`README`)** 完整支援 **繁體中文（`zh-TW`）** 與 **英文（`en`）** 雙語即時切換。

---

## 2. 設計決策

1. **輕量化內建詞庫（零額外 npm 依賴）**：
   - 新增 `src/i18n/translations.ts`，以強型別 `Locale = 'zh-TW' | 'en'` 提供 `useI18n(locale)` 與靜態查表，避免引入龐大第三方 i18n 框架增加打包體積。
2. **跨視窗即時同步（SQLite + Tauri Event）**：
   - 在 Rust `AppSettings` 與 SQLite `settings` 表加入 `locale`（預設 `"zh-TW"`；或首次啟動依系統語系自動判定，使用者於主介面標頭、新手引導或設定頁點選 `繁中 / EN` 即透過 `update_settings` 寫入 DB 並廣播 `settings://updated`，讓 `main`、`floating-mascot`、`tray-popover`、`alert-*`、`blacklist-warn-*` 與 `evening-report` 全視窗同步切換）。
3. **不破壞使用者自訂文字**：
   - 使用者自行輸入的提醒台詞（`custom_dialogue`）與小記／規則內容原樣保留；僅系統預設提醒台詞在切換語系時若仍為另一語系的預設值，自動對應切換為該語系預設句。

---

## 3. 分層實作項目

### 階段一：Rust 後端語系設定與系統匣同步
- [models.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/models.rs)：`AppSettings` 與 `SettingsPatch` 新增 `locale: String`。
- [db.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/db.rs)：`seed_defaults` 寫入 `"locale"`（Windows 偵測非 `zh` 時可預設 `"en"`，否則 `"zh-TW"`），於 `get_settings` / `update_settings` 驗證僅接受 `"zh-TW"` 或 `"en"`。
- [tray.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/tray.rs) 與 [commands.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/commands.rs)：新增 `refresh_tray_locale(app, locale)`，切換語系時即時更新系統匣右鍵選單文字與 Tooltip；[overlay.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/overlay.rs) 配合目前語系設定視窗標題。

### 階段二：前端 i18n 詞庫與全視窗介面雙語化
- 新增 [src/i18n/translations.ts](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/i18n/translations.ts) 與 [src/types/models.ts](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/types/models.ts) 更新 `AppSettings`。
- [App.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/App.tsx)：頂部導覽列右側新增精簡 `繁中 / EN` 切換膠囊按鈕，並將 `locale` 傳遞給各頁面。
- 全面雙語化所有頁面與圖表元件：
  - 頁面：[OnboardingWizard.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/components/OnboardingWizard.tsx)（步驟 1 也提供快速切換語系）、[OverviewPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/OverviewPage.tsx)、[AnalyticsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/AnalyticsPage.tsx)、[SettingsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/SettingsPage.tsx)、[EveningReportPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/EveningReportPage.tsx)、[FullscreenAlertPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/FullscreenAlertPage.tsx)、[BlacklistWarningPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/BlacklistWarningPage.tsx)、[TrayPopoverPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/TrayPopoverPage.tsx)、[FloatingMascotPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/FloatingMascotPage.tsx)。
  - 圖表：`DonutRatioChart`、`DualAreaTrendChart`、`FocusRadarChart`、`Heatmap7x24`、`Timeline24hChart`、`TreemapBlocks`、`WeeklyStackedChart`。

### 階段三：官網與 GitHub 雙語文件
- [website/index.html](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/website/index.html)：導覽列新增 `繁中 / EN` 切換按鈕，支援依瀏覽器語系自動偵測、`localStorage` 記憶與全頁雙語即時切換（[website/privacy.html](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/website/privacy.html) 已有完整雙語）。
- 新增 [README.en.md](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/README.en.md)，並在 [README.md](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/README.md) 頂部加上 `[繁體中文](README.md) | [English](README.en.md)` 導覽。

### 階段四：測試、雙軌打包與 GitHub 更新
- 於 [tests/render.test.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/tests/render.test.tsx) 新增英文切換渲染測試，於 Rust `db.rs` 新增 `locale` 驗證測試。
- 執行 `npm run test`、`npm run build`、`cargo test`、`npm run tauri build`（NSIS `.exe`）與 `scripts/build-msix.ps1`（`.msix`）。
- 推送更新至 GitHub `O-O1112/cloudtime` 觸發 CI 與 GitHub Pages 自動部署官網。
