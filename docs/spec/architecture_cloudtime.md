# CloudTime 架構與安全規格書

## 1. 系統模組劃分

- **`src-tauri/src/monitor.rs`**：Win32 前景視窗擷取（含 UWP `ApplicationFrameHost.exe` 子視窗解析）、`GetLastInputInfo` 鍵鼠閒置秒數偵測、敏感視窗標題遮罩（`[已遮罩]`）。
- **`src-tauri/src/rules.rs`**：黑名單 > 白名單 > 灰名單規則優先引擎，與 `TrackerEngine` 可變計時狀態機（`Tracking` / `Idle` / `Paused` / `Alerting` / `Resting` / `Snoozing`）。
- **`src-tauri/src/db.rs`**：本機 SQLite（WAL 模式）儲存活動區間、黑白名單規則、違規事件、鎖定期間未完成小記與系統設定，並提供 24H、7×24 熱力圖、雷達 5 軸、視窗標題拆解與夜間戰績單聚合查詢。
- **`src-tauri/src/overlay.rs`**：多螢幕全螢幕置頂遮罩（`alert-*`）、`ESC` / `ALT+F4` 關閉攔截並累計違規、桌面透明可拖曳懸浮吉祥物（`floating-mascot`）、系統匣彈窗（`tray-popover`）與夜間戰績單視窗（`evening-report`）。
- **`src-tauri/src/security.rs`**：自訂吉祥物圖片 Magic Bytes（PNG/JPEG/WebP/GIF，禁 SVG，上限 5 MB）與匯出 PNG Base64 嚴格校驗。

## 2. 安全與隱私邊界

- 全離線運行，不發起任何對外連線或遙測。
- `tauri.conf.json` 強制嚴格 CSP（禁止 `unsafe-eval` 與外網 `connect-src`）；`capabilities/default.json` 限制最小視窗權限。
- SQLite 全面採用 `rusqlite::params![]` 參數化查詢；Win32 僅用 `PROCESS_QUERY_LIMITED_INFORMATION` 讀取執行檔路徑，不注入亦不強制終止任何進程。
- 透過 `tauri-plugin-single-instance` 防止重複多開造成資料庫鎖定衝突。
