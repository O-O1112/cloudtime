# CloudTime 螢幕時間小助手 實作與打包驗收報告

## 1. 違規計算漏洞修復（提前退出休息、觸發程式覆寫與 ESC 聚焦）

1. **提前「退出休息 +1 (ESC)」計入違規**：
   - 在 [rules.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/rules.rs) 將 `end_rest_early(violation_id)` 改為遞增 `today_violations += 1` 並標記 `post_violation_active = true`、`active_violation_id = Some(violation_id)`。
   - 在 [overlay.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/overlay.rs) 的 `handle_dismiss_alert` 中，於 `TrackerMode::Resting` 提前結束時呼叫 `db.record_violation` 寫入資料庫並發送 `violations://updated` 事件；正常倒數至 0 結束休息則維持 0 違規。
   - 在 [FullscreenAlertPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/FullscreenAlertPage.tsx) 將休息中按鈕標籤明確更新為「退出休息 +1 (ESC)」。
2. **修正觸發程式名稱被 `cloudtime.exe` 覆寫**：
   - 在 [rules.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/rules.rs) 的 `TrackerEngine` 新增 `last_trigger_app` 與 `last_trigger_title`；當前景為 `cloudtime.exe` 或處於 `Alerting` / `Resting` / `blacklist_warning_active` 時不再覆寫觸發來源。
   - [overlay.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/overlay.rs) 的 `handle_dismiss_alert` 與 `handle_dismiss_blacklist_warning` 改用 `last_trigger_app` / `last_trigger_title` 寫入 `violations`，確保統計頁面正確記錄實際觸發的黑名單或逾時程式名稱（例如 `RobloxPlayerBeta.exe`）。
3. **強化全螢幕 `ESC` 聚焦捕捉與統計刷新**：
   - [BlacklistWarningPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/BlacklistWarningPage.tsx) 加入 `rootRef`（`tabIndex={-1}`）自動聚焦與 80ms 二次聚焦，並於 `window` capture 階段監聽 `Escape`；[FullscreenAlertPage.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/pages/FullscreenAlertPage.tsx) 同步改為 `window` capture 監聽與 80ms 二次聚焦。
   - [App.tsx](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src/App.tsx) 於 `violations://updated` 時一併刷新系統匣 `tray` 視窗的 `getOverviewStats()`。

## 2. WebView2 死機修復回顧

- [overlay.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/overlay.rs)、[commands.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/commands.rs) 與 [lib.rs](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/src/lib.rs) 已將所有 `WebviewWindowBuilder::build()` 移至背景執行緒搭配 `WINDOW_BUILD_LOCK` 與 `.visible(false)` + `PageLoadEvent::Finished` 顯示，解除 Windows WebView2 主執行緒重入死鎖與純色 `#0F172A` 卡死問題。

## 3. 最新產出執行檔與安裝程式

`npm run tauri build`（`task-741`）已以 exit code 0 完成打包：

- **免安裝獨立執行檔**：[cloudtime.exe](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/target/release/cloudtime.exe)（`12,671,488` bytes）
- **Windows 安裝程式 (NSIS)**：[CloudTime_0.1.0_x64-setup.exe](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/target/release/bundle/nsis/CloudTime_0.1.0_x64-setup.exe)（`3,179,388` bytes / `3.03 MiB`）

## 4. 驗證結果

| 驗證項目 | 指令 | 結果 |
| :--- | :--- | :--- |
| 前端測試 | `npm run test` | `Test Files 2 passed (2)`, `Tests 5 passed (5)` |
| 前端建置 | `npm run build` (`tsc && vite build`) | `66 modules transformed`，產出 JS `268.85 kB` / CSS `36.59 kB` |
| Rust 單元測試 | `cargo test` | `9 passed; 0 failed; 0 ignored`（含 `test_early_exit_during_rest_counts_violation_and_resets`） |
| Tauri Release 打包 | `npm run tauri build` | exit code 0，產出上述最新 `.exe` 與 NSIS 安裝檔 |
