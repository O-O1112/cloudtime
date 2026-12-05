# 雲時（CloudTime）純本機智慧引擎升級計畫（方案 1）

## 1. 目標
在不依賴任何外部付費 API、隱私視窗標題完全不出本機的前提下，讓 `cloudtime` 桌面端從「固定時間與手動關鍵字規則」升級為具備 **情境感知與主動輔助能力** 的本機智慧引擎。

## 2. 分模組改造設計

### A. 智慧心流與會議保護引擎（`src-tauri/src/rules.rs`、`models.rs`、`db.rs`）
- 在 `AppSettings` 新增 `smart_flow_protection: bool`（預設 `true`），並在 `LiveState` 新增 `smart_grace_active: bool` 與 `smart_grace_reason: String`。
- 當 `session_elapsed_sec >= session_limit` 時，`TrackerEngine::step_tick` 先判定：
  1. **視訊會議／通話保護**：前景程式或視窗標題含會議特徵（`zoom.exe`、`teams.exe`、`ms-teams.exe`、`meet.google.com`、`webex`、`discord` 語音等）。
  2. **高專注白名單心流**：前景為白名單工作程式且本次週期未曾觸發違規或黑名單。
- 符合上述條件且目前週期緩衝次數 `< 2` 次時，自動給予 `+5 分鐘` 智慧緩衝並更新 `smart_grace_active = true` 與提示語，不突襲全螢幕鎖屏；緩衝耗盡後正常進入休息提醒。
- [SettingsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/SettingsPage.tsx) 新增「智慧心流與會議緩衝」開關按鈕。

### B. 灰色軟體智慧分類推薦（`src-tauri/src/smart.rs`、`commands.rs`）
- 新增純本機啟發式分類與洞察模組 `src-tauri/src/smart.rs`：
  - 掃描近 7 天尚未分類為白／黑名單且累計使用達門檻的 `Gray` 程式與視窗標題，依本機開發／筆記／通訊／影音／遊戲特徵庫計算高信賴度推薦（例如 `cursor.exe`、`antigravity.exe`、`figma.exe` → 建議白名單；`steam.exe`、`roblox`、標題含 `YouTube`／`Twitch`／`Bilibili`／`TikTok` → 建議黑名單）。
- 新增 Tauri 命令 `get_smart_insights` 供前端讀取推薦規則與洞察摘要。

### C. 作息黃金時段洞察與一鍵調參（`src-tauri/src/smart.rs`、`db.rs`、`src/pages/AnalyticsPage.tsx`、`src/pages/EveningReportPage.tsx`）
- 根據過去 7 天每小時 `white_sec` 與 `violations` 計算：
  - `best_focus_window`（黃金專注時段，如 `14:00–16:00`）
  - `distraction_peak_window`（最易分心高峰，如 `21:00–23:00`）
  - `recommended_session_min` 與 `recommended_rest_min`（依實測高專注穩定度動態建議 25／45／60 分鐘專注節奏）
  - `coach_summary`（本機生成的個人化簡評）
- 於 [OverviewPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/OverviewPage.tsx) 加入「**智慧助理建議卡片**」，支援一鍵加入黑白名單推薦或一鍵略過；於 [AnalyticsPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/AnalyticsPage.tsx) 顯示黃金時段／分心高峰洞察與「**一鍵套用建議週期**」按鈕；於 [EveningReportPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/EveningReportPage.tsx) 加入本機智慧教練總結。

### D. 小雲朵多情境感知對話（`src/pages/OverviewPage.tsx`、`src/pages/FloatingMascotPage.tsx`、`src/i18n/translations.ts`）
- 擴充 `OverviewPage` 與 `FloatingMascotPage` 的氣泡對話，依序反映：心流緩衝延後中、接近每日額度（>= 85%）、連續專注表現、當前灰色程式提醒或違規提醒。

## 3. 驗證計畫
1. **Rust 後端單元測試 (`cargo test`)**：涵蓋心流／會議緩衝延後與上限鎖定、灰色軟體智慧分類推薦、7×24 黃金時段與調參演算法。
2. **前端元件與雙語測試 (`npm test`)**：於 `tests/render.test.tsx` 驗證智慧助理卡片、一鍵採納規則、分析洞察與一鍵套用週期、繁中／EN 雙語文字渲染。
3. **TypeScript 與 Vite 建置 (`npm run build`)** 確認零型別或建置錯誤。
