# CloudTime 雲時 — Bug 排查修復與發行驗收報告

## 1. 本次排查並修復的關鍵問題

1. **全螢幕空白深色視窗（無法操作／卡住）**：
   - **根因**：[overlay.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/overlay.rs) 原本在 WebView2 僅完成 HTML 載入（React 尚未掛載與繪製）時就顯示視窗，且關閉遮罩時僅執行 `hide()`，導致 Windows WebView2 恢復時呈現空白 `#0F172A` 原生背景並殘留背景快捷鍵監聽。
   - **修復**：新增 `overlay_ready` 指令與 `handle_overlay_ready`，待 [FullscreenAlertPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/FullscreenAlertPage.tsx)、[BlacklistWarningPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/BlacklistWarningPage.tsx) 及 [main.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/main.tsx) `ErrorBoundary` 完成 `requestAnimationFrame` 後才顯示視窗；關閉警告／鎖定時改為 `hide()` 並 `destroy()` 銷毀視窗，並於 `ErrorBoundary` 提供緊急「關閉視窗」按鈕。
2. **黑名單重複觸發與 +1 違規連發**：
   - **根因**：[rules.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/rules.rs) 原以 `app::title` 作為冷卻鍵（視窗標題一變就 1 秒內連跳第二次）、彈窗開啟期間仍扣冷卻，且 `handle_dismiss_blacklist_warning` 未重設 `blacklist_warn_cooldown_sec`。
   - **修復**：改為以小寫 `app_name` 作為同一黑名單程式的冷卻鍵、視窗開啟期間暫停倒數冷卻，並於手動關閉黑名單警告後重設 120 秒冷卻。
3. **`cloudtime.exe` 自算時間與啟動 3 秒即鎖定**：
   - **修復**：[rules.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/rules.rs) 於前景為 `cloudtime.exe` 時停止累計工作／每日時數與鎖定觸發（避免設定到一半被鎖）；[lib.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/lib.rs) 於啟動時若當日已達 `daily_limit_min` 即預先標記 `daily_limit_alerted`，避免剛重開程式就立刻被每日上限鎖住。
4. **懸浮吉祥物寫入 SQLite 過於頻繁與系統匣彈窗閃爍**：
   - **修復**：[overlay.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/overlay.rs) 過濾最小化／離屏異常座標（`< -150`）、限制拖曳移動 >= 8px 且間隔 >= 250ms 才寫入資料庫，並以 `TRAY_LAST_SHOWN_MS` / `TRAY_LAST_HIDDEN_MS` 時間防抖修正點擊系統匣圖示關閉時立即重開的問題。
5. **輸入框跳回、中文輸入法 IME 誤觸、滑桿節流與清除確認**：
   - **修復**：[SettingsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/SettingsPage.tsx) 與 [OnboardingWizard.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/components/OnboardingWizard.tsx) 改用本地草稿狀態（`dialogueDraft` 於 `onBlur`／`Enter` 提交，避免輸入清空就彈回）及滑桿 200ms 防抖／放開提交；所有 `Enter` 與全域 `Escape` 監聽均加入 `isComposing || keyCode === 229` IME 組字保護；「清除紀錄」加入「再按一次確認清除」雙重確認機制（含 [translations.ts](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/i18n/translations.ts) 雙語詞條）。
6. **背景舊版進程衝突提醒**：
   - 本機原背景常駐舊版 `C:\Users\liguo\AppData\Local\CloudTime\cloudtime.exe`（PID 30412），因單實例機制會攔截新版本啟動視窗且佔用覆寫鎖；更新安裝前需先從系統匣「結束 CloudTime」關閉舊進程。
7. **v0.1.2 戰績單專注度不一致與設定頁白話說明優化**：
   - **戰績單修正（[db.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/db.rs)）**：`get_evening_report` 改為直接採用含違規扣分與灰／黑名單權重的 `ov.focus_quality_pct`，避免「違規 16 次、評級 C 卻顯示專注 100%」；應用程式列表分類改用 `dominant_category(w, g, b)` 依累積時長佔比決定主顏色，不再因單次誤觸黑名單頁籤就把整條 `chrome.exe` 塗紅。
   - **設定頁白話文案（[translations.ts](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/i18n/translations.ts)、[SettingsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/SettingsPage.tsx)）**：將「白計休息」、「懸浮」、「使用時間」等過於精簡之詞條改為白話中英文名稱並補上單行說明副標。
8. **完整功能補齊與介面精煉**：
   - **移除測試按鈕（[App.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/App.tsx)、[OverviewPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/OverviewPage.tsx)）**：移除頂部「時間到」測試按鈕及違規徽章誤觸發事件。
   - **總覽頁互動補齊（[OverviewPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/OverviewPage.tsx)）**：於 Hero 卡片補上「暫停 15m / 恢復計時」與「立即休息」按鈕；於底部「未完成小記」補上輸入框與 `+ 記下`（含 IME 組字保護），可隨時手動新增待辦。
   - **設定頁隱藏能力開放（[SettingsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/SettingsPage.tsx)）**：補上「違規後再提醒間隔 (`snooze_min`)」滑桿與「隱私遮罩詞 (`redact_keywords`)」標籤增刪介面。
   - **戰績單歷史日期瀏覽（[EveningReportPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/EveningReportPage.tsx)）**：補上 `< 前一天 / 後一天 >` 日期切換列，並固定以選擇日期向後端查詢。
   - **系統匣右鍵捷徑與清除同步（[tray.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/tray.rs)、[commands.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/commands.rs)）**：系統匣右鍵選單補上「立即開始休息」與「暫停 15 分鐘 / 恢復」，切換懸浮吉祥物及清除資料均廣播事件同步各視窗。
9. **純本機智慧引擎升級（方案 1）**：
   - **心流與視訊會議智慧緩衝（[rules.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/rules.rs)、[models.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/models.rs)、[SettingsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/SettingsPage.tsx)）**：新增 `smart_flow_protection`（設定頁可開關），到達單次專注上限時若處於視訊會議或無違規白名單心流，自動給予最多 2 次每次 `+5 分鐘` 延後緩衝不強硬鎖屏，並於小雲朵與懸浮氣泡即時提示。
   - **灰色軟體智慧分類推薦與洞察引擎（[smart.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/smart.rs)、[db.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/db.rs)、[commands.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/commands.rs)）**：新增 `get_smart_insights` 命令，於本機分析未分類軟體推薦一鍵加入黑白名單、計算 7×24 黃金專注與分心高峰時段，動態推薦單次專注／休息節奏。
   - **前端整合（[OverviewPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/OverviewPage.tsx)、[AnalyticsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/AnalyticsPage.tsx)、[EveningReportPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/EveningReportPage.tsx)、[FloatingMascotPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/FloatingMascotPage.tsx)）**：總覽新增智慧助理推薦卡、統計頁新增作息洞察與一鍵套用建議週期按鈕、戰績單加入本機教練評語，小雲朵依心流／高專注／分心／接近上限狀態動態說話。

## 2. 最新本地建置與 GitHub Release

- **GitHub Release (`Latest`)**：https://github.com/O-O1112/cloudtime/releases/tag/v0.1.3
- **最新本地建置產物（`v0.1.3` 含純本機智慧引擎與全數補齊功能）**：
  - [cloudtime.exe](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/target/release/cloudtime.exe)（`12,968,448` bytes）
  - [CloudTime_0.1.3_x64-setup.exe](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/target/release/bundle/nsis/CloudTime_0.1.3_x64-setup.exe)（`3,253,073` bytes，SHA256：`1508256CDEB803D08BF4A23DD74F9FB097BBB149E654F55F712ECD184BF99293`）
  - [CloudTime_0.1.3.0_x64.msix](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/target/release/bundle/msix/CloudTime_0.1.3.0_x64.msix)（`4,551,182` bytes）

## 3. 驗證結果

- `npm test`（`vitest run`）：`Test Files 2 passed (2)`、`Tests 11 passed (11)`
- `npm run build`：`tsc && vite build` 通過（`67 modules transformed`，JS `304.23 kB` / CSS `34.85 kB`）
- `cargo test`：`16 passed; 0 failed; 0 ignored`
- `npm run tauri build` 與 `scripts/build-msix.ps1 -Version 0.1.3.0`：均於 Windows x64 完整編譯與封裝通過。
