# CloudTime 雲時 — Bug 排查修復與發行驗收報告

## 1. 本次排查並修復的關鍵問題

1. **全螢幕空白深色視窗（無法操作／卡住）**：
   - **根因**：[overlay.rs](../../src-tauri/src/overlay.rs) 原本在 WebView2 僅完成 HTML 載入（React 尚未掛載與繪製）時就顯示視窗，且關閉遮罩時僅執行 `hide()`，導致 Windows WebView2 恢復時呈現空白 `#0F172A` 原生背景並殘留背景快捷鍵監聽。
   - **修復**：新增 `overlay_ready` 指令與 `handle_overlay_ready`，待 [FullscreenAlertPage.tsx](../../src/pages/FullscreenAlertPage.tsx)、[BlacklistWarningPage.tsx](../../src/pages/BlacklistWarningPage.tsx) 及 [main.tsx](../../src/main.tsx) `ErrorBoundary` 完成 `requestAnimationFrame` 後才顯示視窗；遮罩關閉時維持 `hide()` 重用（僅於程式退出時 `destroy()`）兼顧不重複建立全量 WebView2，並於 `ErrorBoundary` 提供緊急「關閉視窗」按鈕。
2. **黑名單重複觸發與 +1 違規連發**：
   - **根因**：[rules.rs](../../src-tauri/src/rules.rs) 原以 `app::title` 作為冷卻鍵（視窗標題一變就 1 秒內連跳第二次）、彈窗開啟期間仍扣冷卻，且 `handle_dismiss_blacklist_warning` 未重設 `blacklist_warn_cooldown_sec`。
   - **修復**：改為以小寫 `app_name` 作為同一黑名單程式的冷卻鍵、視窗開啟期間暫停倒數冷卻，並於手動關閉黑名單警告後重設 120 秒冷卻。
3. **`cloudtime.exe` 自算時間與啟動 3 秒即鎖定**：
   - **修復**：[rules.rs](../../src-tauri/src/rules.rs) 於前景為 `cloudtime.exe` 時停止累計工作／每日時數與鎖定觸發（避免設定到一半被鎖）；[lib.rs](../../src-tauri/src/lib.rs) 於啟動時若當日已達 `daily_limit_min` 即預先標記 `daily_limit_alerted`，避免剛重開程式就立刻被每日上限鎖住。
4. **懸浮吉祥物寫入 SQLite 過於頻繁與系統匣彈窗閃爍**：
   - **修復**：[overlay.rs](../../src-tauri/src/overlay.rs) 過濾最小化／離屏異常座標（`< -150`）、限制拖曳移動 >= 8px 且間隔 >= 250ms 才寫入資料庫，並以 `TRAY_LAST_SHOWN_MS` / `TRAY_LAST_HIDDEN_MS` 時間防抖修正點擊系統匣圖示關閉時立即重開的問題。
5. **輸入框跳回、中文輸入法 IME 誤觸、滑桿節流與清除確認**：
   - **修復**：[SettingsPage.tsx](../../src/pages/SettingsPage.tsx) 與 [OnboardingWizard.tsx](../../src/components/OnboardingWizard.tsx) 改用本地草稿狀態（`dialogueDraft` 於 `onBlur`／`Enter` 提交，避免輸入清空就彈回）及滑桿 200ms 防抖／放開提交；所有 `Enter` 與全域 `Escape` 監聽均加入 `isComposing || keyCode === 229` IME 組字保護；「清除紀錄」加入「再按一次確認清除」雙重確認機制（含 [translations.ts](../../src/i18n/translations.ts) 雙語詞條）。
6. **背景舊版進程衝突提醒**：
   - 本機背景若有常駐舊版 `%LOCALAPPDATA%\CloudTime\cloudtime.exe`，因單實例機制會攔截新版本啟動視窗且佔用覆寫鎖；更新安裝前需先從系統匣「結束 CloudTime」關閉舊進程。
7. **戰績單專注度不一致與設定頁白話說明優化**：
   - **戰績單修正（[db.rs](../../src-tauri/src/db.rs)）**：`get_evening_report` 改為直接採用含違規扣分與灰／黑名單權重的 `ov.focus_quality_pct`，避免「違規 16 次、評級 C 卻顯示專注 100%」；應用程式列表分類改用 `dominant_category(w, g, b)` 依累積時長佔比決定主顏色。
   - **設定頁白話文案（[translations.ts](../../src/i18n/translations.ts)、[SettingsPage.tsx](../../src/pages/SettingsPage.tsx)）**：將「白計休息」、「懸浮」、「使用時間」等過於精簡之詞條改為白話中英文名稱並補上單行說明副標。
8. **完整功能補齊與介面精煉**：
   - **移除測試按鈕（[App.tsx](../../src/App.tsx)、[OverviewPage.tsx](../../src/pages/OverviewPage.tsx)）**：移除頂部「時間到」測試按鈕及違規徽章誤觸發事件。
   - **總覽頁互動補齊（[OverviewPage.tsx](../../src/pages/OverviewPage.tsx)）**：於 Hero 卡片補上「暫停 15m / 恢復計時」與「立即休息」按鈕；於底部「未完成小記」補上輸入框與 `+ 記下`（含 IME 組字保護）。
   - **設定頁隱藏能力開放（[SettingsPage.tsx](../../src/pages/SettingsPage.tsx)）**：補上「違規後再提醒間隔 (`snooze_min`)」滑桿與「隱私遮罩詞 (`redact_keywords`)」標籤增刪介面。
   - **戰績單歷史日期瀏覽（[EveningReportPage.tsx](../../src/pages/EveningReportPage.tsx)）**：補上 `< 前一天 / 後一天 >` 日期切換列。
   - **系統匣右鍵捷徑與清除同步（[tray.rs](../../src-tauri/src/tray.rs)、[commands.rs](../../src-tauri/src/commands.rs)）**：系統匣右鍵選單補上「立即開始休息」與「暫停 15 分鐘 / 恢復」。
9. **純本機智慧引擎升級**：
   - **心流與視訊會議智慧緩衝（[rules.rs](../../src-tauri/src/rules.rs)、[models.rs](../../src-tauri/src/models.rs)、[SettingsPage.tsx](../../src/pages/SettingsPage.tsx)）**：新增 `smart_flow_protection`（設定頁可開關），到達單次專注上限時若處於視訊會議（含 Zoom / Teams / Google Meet / Webex / Discord）或無違規白名單心流，自動給予最多 2 次每次 `+5 分鐘` 延後緩衝。
   - **灰色軟體智慧分類推薦與洞察引擎（[smart.rs](../../src-tauri/src/smart.rs)、[db.rs](../../src-tauri/src/db.rs)、[commands.rs](../../src-tauri/src/commands.rs)）**：新增 `get_smart_insights` 命令，於本機分析未分類軟體推薦一鍵加入黑白名單、計算 7×24 黃金專注與分心高峰時段。
   - **前端整合（[OverviewPage.tsx](../../src/pages/OverviewPage.tsx)、[AnalyticsPage.tsx](../../src/pages/AnalyticsPage.tsx)、[EveningReportPage.tsx](../../src/pages/EveningReportPage.tsx)、[FloatingMascotPage.tsx](../../src/pages/FloatingMascotPage.tsx)）**：總覽新增智慧助理推薦卡、統計頁新增作息洞察與一鍵套用建議週期按鈕、戰績單加入本機教練評語。
10. **桌面懸浮雲點擊穿透預設與防誤判閃身修正**：
    - **後端 Win32 點擊穿透與移動校正（[overlay.rs](../../src-tauri/src/overlay.rs)、[models.rs](../../src-tauri/src/models.rs)、[db.rs](../../src-tauri/src/db.rs)）**：將 `floating_behavior` 預設改為 `passthrough`（含單次設定升級遷移），支援按住 `Ctrl` 抓取；巡檢發送 `floating://hovered` 與 `floating://dodged` 事件，並在 [FloatingMascotPage.tsx](../../src/pages/FloatingMascotPage.tsx) 與 [SettingsPage.tsx](../../src/pages/SettingsPage.tsx) 提供三段行為切換。
11. **v0.2.0 架構強化、效能快取與隱私合規修復**：
    - **隱私刪除完整對齊（[db.rs](../../src-tauri/src/db.rs)）**：修復 `clear_history()` 補齊 `DELETE FROM todos;` 與 `PRIVACY.md` 承諾一致，並加入 `prune_old_activity(180)` 避免歷史資料無限膨脹。
    - **破除 1 Hz 熱路徑 I/O 與安全鎖定（[state.rs](../../src-tauri/src/state.rs)、[lib.rs](../../src-tauri/src/lib.rs)、[commands.rs](../../src-tauri/src/commands.rs)、[tray.rs](../../src-tauri/src/tray.rs)、[overlay.rs](../../src-tauri/src/overlay.rs)）**：加入 `AppState` 設定與規則記憶體快取（避免每秒讀取 5 MB Base64 吉祥物設定）、15 秒記憶體彙整批次寫盤與離開自動 flush、移除正式程式碼全部 49 處 Mutex `.unwrap()` 改採 `lock_recover` 防止鎖中毒崩潰，並重用多螢幕遮罩視窗。
    - **設定安全與官網門面修復（[tauri.conf.json](../../src-tauri/tauri.conf.json)、[website/index.html](../../website/index.html)）**：移除打包 CSP 殘留開發埠、串接 `.env.example` 環境變數、修復官網「專注中」文案錯置與 `?lang=en` 頁尾語系切換，並補齊 Open Graph / canonical / `robots.txt` / `sitemap.xml` 與清除文件本機路徑殘留。
12. **v0.2.0 追蹤防繞過、動態行為推薦與規則包擴充**：
    - **提權進程辨識備援（[monitor.rs](../../src-tauri/src/monitor.rs)）**：`process_exe_from_pid` 於 `OpenProcess` 遇管理員權限失敗時，自動降級透過 Win32 `CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS)` 反查 `.exe` 名稱，防止高權限軟體靜默變成 `Unknown` 繞過黑名單。
    - **防標題誤判優先序（[rules.rs](../../src-tauri/src/rules.rs)、[App.tsx](../../src/App.tsx)）**：`classify_window` 調整為先判定 `Black exe` → `White exe` → `Black title` → `White title`，避免專業工具編輯含 `youtube`／`shorts` 等字樣檔案時遭標題規則誤殺；採納／刪除規則後同步刷新 `smartInsights`。
    - **動態行為推薦與規則 JSON 匯出入（[smart.rs](../../src-tauri/src/smart.rs)、[db.rs](../../src-tauri/src/db.rs)、[commands.rs](../../src-tauri/src/commands.rs)、[SettingsPage.tsx](../../src/pages/SettingsPage.tsx)）**：新增針對未列於靜態名單之高頻軟體的日間連續專注（`dynamic_focus`）／夜間高分心（`dynamic_distraction`）自動建議，並補上雙語「匯出規則 / 匯入規則 JSON」備份與去重機制。
