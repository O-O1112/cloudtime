# CloudTime 上架市場檢查與填表指南（Microsoft Store / WinGet / GitHub Releases）

## 1. 上架資訊總覽

- **產品名稱**：`CloudTime`（副標／中文補充：`雲時螢幕時間小助手`）
- **套件識別碼（Partner Center 預留名稱後填入）**：
  - `Identity Name`：以 Partner Center 核發值為準（打包腳本預設 `O-O1112.CloudTime`，可用 `-IdentityName` 覆寫）
  - `Publisher`：以 Partner Center 會員設定頁提供的 `CN=...` 為準（打包腳本可用 `-Publisher` 與 `-PublisherDisplay` 覆寫）
- **類別**：生產力（`Productivity`）
- **授權**：MIT License（[LICENSE](file:///C:/Users/liguo/.gemini/antigravity/scratch/cloudtime/LICENSE)）
- **公開官網網址**：`https://o-o1112.github.io/cloudtime/`
- **隱私權政策網址（Microsoft Store 必填）**：`https://o-o1112.github.io/cloudtime/privacy.html`
- **技術支援網址**：`https://github.com/O-O1112/cloudtime/issues`

---

## 2. Microsoft Store 商店文案範本

### 簡短描述（Short Description）
> 本地優先、零遙測的 Windows 螢幕時間小助手，用溫柔可愛的雲朵吉祥物與多螢幕全螢幕提醒守護專注與視力健康。

### 詳細介紹（Description - 繁體中文）
CloudTime 是一款專為 Windows 11/10 打造的軟性自律與螢幕時間管理工具，堅持 **100% 本機運行、零遙測、零廣告、不連網收集資料**。

主要特色：
- **可變使用時間與休息節奏**：自由設定每日上限、單次專注時長、休息長度與閒置自動暫停。
- **白／黑／灰名單引擎**：依執行檔與視窗標題自訂規則；啟動黑名單程式立即彈出全螢幕警示，避免不自覺分心。
- **多螢幕全螢幕守護與鎖定小記**：時間到或休息中同步覆蓋所有螢幕，同時保留輸入欄位讓您記下未完成想法，不打斷靈感。
- **桌面透明懸浮吉祥物**：可自由拖曳且自動記憶位置，Hover 即顯示剩餘倒數，依專注狀態切換表情。
- **深度統計與夜間戰績單**：24H 時間軸、7x24 熱力圖、5 軸專注雷達、比例方塊、視窗標題拆解與每日 S/A+/B/C 戰績卡片（一鍵複製或匯出 PNG）。
- **極致隱私守護**：自動遮罩密碼管理員與無痕視窗標題為 `[已遮罩]`，並支援一鍵匯出 JSON 備份與清除全部紀錄。

### 關鍵字（最多 7 組）
`螢幕時間`, `專注計時`, `番茄鐘`, `防分心`, `休息提醒`, `時間管理`, `生產力`

---

## 3. Microsoft Store 審核注意事項與問卷對照

1. **受限能力說明（`runFullTrust`）**：
   - 因本程式須以 Win32 API（`GetForegroundWindow`、`GetLastInputInfo`）偵測前景視窗與閒置時間以進行本地專注計時，屬桌面 Bridge 必要權限。提交認證備忘（Notes for certification）可註明：
     > "CloudTime runs a local Win32 foreground window sampler strictly to calculate on-device screen time and break reminders. Zero keystrokes are captured and zero network requests are made."
2. **隱私問卷（Privacy Disclosures）**：
   - 是否連網傳輸個人資料：**否**（所有 SQLite 統計僅留存本機 `%LOCALAPPDATA%`）。
   - 隱私權政策連結：`https://o-o1112.github.io/cloudtime/privacy.html`
3. **年齡分級（Age Ratings / IARCS）**：
   - 工具類軟體，無暴力、賭博、使用者互動聊天室或付費內購，預估為 **全年齡 / Everyone (3+ / PEGI 3)**。
4. **商店截圖建議（1920x1080 PNG）**：
   - 截圖 1：4 步驟新手引導精靈（展示高質感動畫與流暢設定）
   - 截圖 2：總覽 Bento 儀表板（24H 時間軸 + 專注雷達 + 視窗時間拆解）
   - 截圖 3：深度統計頁面（7 天趨勢 + 比例方塊 Treemap + 違規歸因）
   - 截圖 4：多螢幕全螢幕休息提醒與未完成小記卡片
   - 截圖 5：夜間戰績單（S/A+ 評級卡）與設定頁隱私／資料匯出面板

---

## 4. 本機生成 MSIX 指令範例

```powershell
# 1. 編譯 Release 與 NSIS 安裝程式
npm run tauri build

# 2. 使用 Partner Center 核發的 Identity / Publisher 產出 .msix
powershell -ExecutionPolicy Bypass -File scripts/build-msix.ps1 `
  -Version "0.1.0.0" `
  -IdentityName "您的IdentityName" `
  -Publisher "CN=您的PartnerCenterPublisherGUID" `
  -PublisherDisplay "您的發行者名稱"
```
