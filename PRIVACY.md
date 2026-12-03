# CloudTime 隱私權政策 / Privacy Policy

生效日期 / Effective Date：2026-12-03

## 繁體中文（台灣）

CloudTime（以下簡稱「本軟體」）是一款 **100% 本地優先（Local-First）、零遙測** 的 Windows 桌面螢幕時間與專注輔助工具。我們尊重並保護您的個人隱私，說明如下：

1. **我們收集與處理的資料（僅限本機）**
   - 前景視窗的執行檔名稱（例如 `Code.exe`）與視窗標題。
   - 鍵鼠最後輸入的閒置時間長度（僅用於偵測使用者是否離開座位，**不記錄**任何按鍵內容、滑鼠座標或螢幕畫面）。
   - 使用者自行建立的白／黑／灰名單規則、設定偏好、未完成小記、違規次數與自訂吉祥物圖片。
2. **資料儲存與傳輸**
   - 所有資料皆僅儲存於您本機 `%LOCALAPPDATA%\com.cloudtime.assistant\cloudtime.db` SQLite 資料庫中。
   - 本軟體**不會**連線至任何外部伺服器，**沒有**廣告、分析 SDK、遙測追蹤或帳號系統，亦不會上傳任何使用紀錄或螢幕資訊。
3. **敏感標題自動遮罩**
   - 內建隱私遮罩詞清單（如 `1password`、`bitwarden`、`inprivate`、`無痕`、`網路銀行`、`bank` 等），命中時於記錄當下即直接替換為 `[已遮罩]`，不會留下原始視窗標題。
4. **資料控制權（匯出與刪除）**
   - 您可隨時於「設定」頁面一鍵 **匯出個人資料（JSON）**，或點擊 **清除紀錄** 立即清空本機歷史統計、違規與未完成小記。
   - 解除安裝並刪除 `%LOCALAPPDATA%\com.cloudtime.assistant\` 資料夾即可完整移除所有本機資料。
5. **聯絡方式**
   - 如有任何隱私疑問或建議，請透過 GitHub Issues 與維護者聯繫：https://github.com/O-O1112/cloudtime/issues

---

## English

CloudTime ("the Application") is a **100% local-first, zero-telemetry** Windows desktop screen-time and focus assistant.

1. **Data Processed Locally**
   - Foreground application executable name (e.g., `Code.exe`) and active window title.
   - Keyboard/mouse idle duration obtained from Windows `GetLastInputInfo` solely to pause tracking when you are away (we **never** log keystrokes, cursor coordinates, or screenshots).
   - User-configured whitelist/blacklist rules, timer preferences, quick-note todos, dismissal violation counts, and optional custom mascot images.
2. **Storage & Zero Network Transmission**
   - All data is stored strictly on your device inside `%LOCALAPPDATA%\com.cloudtime.assistant\cloudtime.db` (SQLite).
   - The Application makes **zero** network requests to analytics, advertising, telemetry, or cloud backends. Your activity data never leaves your PC.
3. **Sensitive Title Redaction**
   - Built-in redaction keywords (`1password`, `bitwarden`, `inprivate`, `incognito`, `bank`, etc.) automatically mask matching titles as `[已遮罩]` before storage.
4. **Your Data Rights**
   - You can **Export Data (JSON)** or **Clear History** at any time inside **Settings**, or uninstall and delete `%LOCALAPPDATA%\com.cloudtime.assistant\` for complete removal.
5. **Contact**
   - Questions or privacy inquiries: https://github.com/O-O1112/cloudtime/issues
