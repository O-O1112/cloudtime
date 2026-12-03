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

## 2. v0.1.1 發行與本地建置產物

- **GitHub Release**：https://github.com/O-O1112/cloudtime/releases/tag/v0.1.1 （`Release Windows Bundles` run `47106065021` 成功發佈）
- **Windows 安裝程式 (NSIS)**：[CloudTime_0.1.1_x64-setup.exe](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/target/release/bundle/nsis/CloudTime_0.1.1_x64-setup.exe)（本地 `3,229,187` bytes；GitHub Release SHA256：`0B9512A8EA9ACCC6F758FA665B348D46CDA81F033CF4AD58D424FF8C963CE7EA`）
- **Microsoft Store MSIX 套件**：[CloudTime_0.1.1.0_x64.msix](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/src-tauri/target/release/bundle/msix/CloudTime_0.1.1.0_x64.msix)（本地 `4,509,139` bytes；GitHub Release SHA256：`502FBF4FCCD1D53CA34672125F5640BEE373A20A06140ED3770536380F12EF36`）

## 3. 驗證結果

- `npm run test`：`Test Files 2 passed (2)`、`Tests 8 passed (8)`（包含 IME `Escape` 忽略測試、雙重點擊清除確認、台詞草稿編輯及中英文 `OnboardingWizard` 測試）
- `npm run build`：`tsc && vite build` 通過（`67 modules transformed`，JS `286.65 kB` / CSS `33.89 kB`）
- `cargo test`：`11 passed; 0 failed; 0 ignored`（包含黑名單同程式換標題不連跳、前景 `cloudtime.exe` 不累計時數等測試，無任何程式碼警告）
- `npm run tauri build` + `scripts/build-msix.ps1`：均以 exit code 0 成功建置。
