import React, { createContext, useContext } from 'react';
import type { Locale } from '../types/models';

const zhTW = {
  // Navigation & Global
  navOverview: '總覽',
  navAnalytics: '統計',
  navSettings: '設定',
  navReport: '戰績',
  langLabelZh: '繁中',
  langLabelEn: 'EN',

  // Overview
  speechResting: '「休息中…」',
  speechViolations: (n: number) => `「違規 ${n} 次」`,
  speechSteady: '「穩！」',
  speechSmartGrace: (reason: string): string =>
    reason === 'meeting' ? '「會議中，已自動順延 5m」' : '「心流專注中，順延 5m」',
  speechNearDailyLimit: '「今日額度快滿了，準備收尾吧」',
  speechBlackActive: '「正打開分心程式喔」',
  speechHighFocus: '「專注狀態極佳，繼續保持！」',
  smartAssistantTitle: '本機智慧助理',
  smartSuggestionEmpty: '目前規則完整，尚無待分類軟體建議',
  smartAcceptWhite: '設白名單',
  smartAcceptBlack: '設黑名單',
  smartDismissBtn: '略過',
  smartReasonLabel: (key: string): string => {
    switch (key) {
      case 'dev_tool':
        return '開發工具';
      case 'docs_work':
        return '文件與知識';
      case 'meeting':
        return '視訊會議';
      case 'video_stream':
        return '影音串流';
      case 'gaming':
        return '遊戲平台';
      case 'social_chat':
        return '社群動態';
      case 'dynamic_focus':
        return '行為高專注';
      case 'dynamic_distraction':
        return '晚間分心';
      default:
        return '智慧辨識';
    }
  },
  smartInsightsTitle: '作息黃金時段與節奏建議',
  bestFocusWindowLabel: '黃金專注時段',
  distractionPeakLabel: '最易分心高峰',
  recommendedCycleLabel: '建議專注／休息',
  applyCycleBtn: (s: number, r: number) => `一鍵套用 ${s}m / ${r}m`,
  appliedCycleNotice: (s: number, r: number) => `已套用 ${s}m 專注 / ${r}m 休息`,
  adviceMessage: (code: string, best: string | null, peak: string | null) => {
    switch (code) {
      case 'extend_flow':
        return `近 7 日專注表現穩定${best ? `（黃金時段 ${best}）` : ''}，可拉長單次專注減少打斷。`;
      case 'shorten_focus':
        return `近期違規或中斷較多${peak ? `（高峰 ${peak}）` : ''}，建議縮短週期為 25m 並定時換氣。`;
      case 'guard_peak':
        return `留意 ${peak ?? '晚間'} 分心高峰，建議打開黑名單即時警告與智慧心流保護。`;
      default:
        return '目前專注節奏均衡，維持現有規劃即可。';
    }
  },
  coachSummaryTitle: '本機教練今日評語',
  coachGood: '今天專注比率與自律度都在高檔，明天同一時段可繼續維持節奏。',
  coachWarn: '今日分心次數較多，建議將常駐的娛樂視窗加入黑名單並縮短單次週期。',
  coachBalanced: '今日整體表現平穩，睡前把明日最重要的 1 件事寫進小記吧。',
  toggleSmartFlow: (on: boolean) => `智慧心流緩衝：${on ? '開' : '關'}`,
  focusRadar: '專注雷達',
  switchesPerHr: (n: number | string) => `${n} 次/hr`,
  violation: '違規',
  todayWindowsAndApps: '今日視窗與程式時間',
  tabWindows: '視窗明細',
  tabApps: '程式彙總',
  noWindowRecords: '尚無視窗紀錄',
  noAppRecords: '尚無程式紀錄',
  addWhiteTitle: '加入白名單',
  addBlackTitle: '加入黑名單',
  btnPlusWhite: '+白',
  btnPlusBlack: '+黑',
  unfinishedTodos: '未完成小記',
  noneLabel: '無',
  deleteLabel: '刪除',
  pauseBtn15m: '暫停 15m',
  resumeTrackingBtn: (tLeft: string) => `恢復計時 (${tLeft})`,
  startRestBtn: (m: number) => `立即休息 ${m}m`,
  addManualTodoPlaceholder: '+ 新增未完成小記（Enter）',

  // Charts
  noData: '尚無資料',
  focusCurve: '專注曲線',
  thisWeek: '— 本週',
  lastWeek: '--- 上週',
  radarLabels: ['專注', '穩定', '達標', '作息', '克制'] as string[],
  weekDays: ['一', '二', '三', '四', '五', '六', '日'] as string[],
  heatmapTitle: '7 × 24 熱力圖',
  heatmapCellTitle: (day: string, hr: string) => `週${day} ${hr}:00`,
  treemapTitle: '比例方塊',
  legendWhite: '白',
  legendGray: '灰',
  legendBlack: '黑',

  // Analytics
  analyticsGallery: '統計圖庫',
  windowDrilldown: '視窗拆解',
  noDrilldown: '尚無明細',
  peakHour: '高峰',
  topTriggerApp: '來源',
  streakSnooze: '連勝 / 延後',

  // Settings
  rulesHeading: '專注節奏與偵測規則',
  dailyLimit: '每日使用上限',
  dailyLimitHint: '今天累計用電腦達此時間後，跳出一次全螢幕休息提醒',
  sessionDuration: '單次連續專注',
  sessionDurationHint: '每連續使用多久，全螢幕提醒起來活動護眼',
  restDuration: '每次休息長度',
  restDurationHint: '按下「開始休息」後的預設倒數放鬆分鐘數',
  snoozeDuration: '違規後再提醒間隔',
  snoozeDurationHint: '按「關閉 +1」跳過後，隔幾分鐘再次全螢幕提醒',
  idlePause: '無操作自動暫停',
  idlePauseHint: '鍵盤滑鼠靜止超過幾分鐘即暫停計時',
  reportTime: '每日戰績自動彈出',
  reportTimeHint: '每天這個時間點跳出今日總結戰績卡',
  toggleFloating: (on: boolean) => `桌面懸浮雲朵：${on ? '開' : '關'}`,
  floatingBehaviorLabel: '懸浮雲防遮擋模式',
  floatingBehaviorHint: '預設「點擊穿透」不會阻擋後方按鈕，游標滑過仍會顯示剩餘時間；按住 Ctrl 即可拖曳移動或雙擊開啟主畫面。',
  floatingDodge: '智慧閃身',
  floatingPassthrough: '點擊穿透',
  floatingFixed: '固定不動',
  toggleBlacklistWarn: (on: boolean) => `黑名單警告：${on ? '開' : '關'}`,
  toggleWhiteBreak: (on: boolean) => `白名單計入休息：${on ? '開' : '關'}`,
  rulesTogglesHint: '「白名單計入休息」開啟時，使用工作軟體也會照常累積單次專注倒數；關閉則工作期間暫停定時休息提醒。',
  whitelist: '白名單',
  blacklist: '黑名單',
  exportRulesBtn: '匯出規則',
  importRulesBtn: '匯入規則',
  rulesExportedNotice: '已匯出規則 JSON（cloudtime-rules.json）',
  rulesImportedNotice: (imported: number, skipped: number) =>
    `已匯入 ${imported} 筆新規則，略過 ${skipped} 筆重複／無效項目`,
  matchExe: 'exe',
  matchTitle: '標題',
  addRulePlaceholder: '+ App / 關鍵字',
  privacyRedactCount: (n: number) => `隱私遮罩詞（${n} 組）`,
  privacyRedactHint: '視窗標題包含這些關鍵字時，寫入本機紀錄前會自動遮罩為 [已遮罩]',
  redactPlaceholder: '+ 隱私關鍵字（如 銀行、keepass）',
  replayOnboarding: '重播引導',
  clearHistory: '清除紀錄',
  clearHistoryConfirm: '再按一次確認清除',
  uploadImageBtn: '圖檔',
  restoreDefaultBtn: '還原',
  msixStoreBadge: 'Microsoft Store',
  desktopBadge: 'Windows Desktop',
  msixStartupBtn: '商店啟動項設定',
  autostartBtn: (on: boolean) => `開機自啟：${on ? '開' : '關'}`,
  autostartOnNotice: '已開啟開機自動啟動',
  autostartOffNotice: '已關閉開機自動啟動',
  exportJsonBtn: '匯出 JSON',
  exportedNotice: (path: string) => `已匯出：${path}`,
  privacyLicenseBtn: '隱私與授權',
  privacyModalTitle: '隱私權政策與 MIT 授權聲明',
  closeBtn: '關閉',
  privacyLines: [
    '1. 100% 本機運行：前景程式與標題僅儲存於本機 SQLite，零遙測、零雲端傳輸、零廣告追蹤。',
    '2. 敏感詞遮罩：密碼管理員與無痕視窗會於寫入當下自動替換為 [已遮罩]。',
    '3. 資料主權：可隨時於設定頁匯出 JSON 備份或一鍵清除全部本機紀錄。',
    '4. 授權條款：MIT License (c) 2026 O-O1112 / CloudTime Contributors。',
  ],

  // Evening Report
  reportNotReady: '戰績卡未就緒',
  copiedReportImg: '已複製戰績圖片',
  savedNotice: (path: string) => `已儲存：${path}`,
  screenLabel: '螢幕',
  focusLabel: '專注',
  timesCount: (n: number) => `${n} 次`,
  noUsageYet: '尚無使用紀錄',
  copyReportBtn: '複製戰績圖',
  savePngBtn: '儲存 PNG',
  prevDayBtn: '前一天',
  nextDayBtn: '後一天',
  todayLabel: '今天',
  badgeTitles: {
    S: '自律大師',
    'A+': '優等生',
    B: '再五分鐘',
    C: '破防警告',
  } as Record<string, string>,

  // Fullscreen Alert & Blacklist Warning
  restingDialogue: '休息中，讓眼睛放鬆一下～',
  restingBadge: '休息中',
  timeUpBadge: '時間到',
  todoPlaceholder: '未完成小記（Enter 暫存）',
  addTodoBtn: '+ 記下',
  exitRestBtn: '退出休息 +1 (ESC)',
  restBtn: (m: number) => `休息 ${m}m`,
  dismissViolationBtn: '關閉 +1 (ESC)',
  blacklistActiveBadge: '黑名單已啟動',
  todayDuration: (d: string) => `今日 ${d}`,

  // Tray & Floating
  trayFocus: '專注',
  trayViolation: '違規',
  trayResume: '恢復',
  trayRest: '休息',
  floatingRest: (t: string) => `休息 ${t}`,
  floatingPaused: '已暫停',

  // Onboarding
  stepAria: (n: number) => `步驟 ${n}`,
  skipBtn: '略過',
  welcomeTitle: '歡迎來到 CloudTime',
  welcomeSub: '4 步驟完成您的專屬節奏與黑白名單',
  pillarStats: '視窗統計',
  pillarGuard: '滿版守護',
  pillarReport: '夜間戰績',
  rhythmPreview: '可變節奏預覽',
  restShort: (m: number) => `休 ${m}m`,
  whiteFocusTitle: '白名單（專注軟體）',
  whiteCustomPlaceholder: '+ 自訂白名單關鍵字',
  blackWarnTitle: '黑名單（啟動即滿版警告）',
  blackCustomPlaceholder: '+ 自訂黑名單關鍵字',
  dialogueLabel: '時間到提醒台詞',
  uploadOptionalMascot: '上傳自訂圖檔（選填）',
  statusOn: '已開啟',
  statusOff: '已關閉',
  floatingMascotLabel: '桌面懸浮吉祥物',
  blacklistFullscreenLabel: '黑名單滿版警告',
  prevStep: '上一步',
  nextStep: '下一步',
  finishOnboarding: '完成並開始使用',
};

const en: typeof zhTW = {
  // Navigation & Global
  navOverview: 'Overview',
  navAnalytics: 'Analytics',
  navSettings: 'Settings',
  navReport: 'Report',
  langLabelZh: '繁中',
  langLabelEn: 'EN',

  // Overview
  speechResting: '"Resting..."',
  speechViolations: (n: number) => `"${n} Violation${n === 1 ? '' : 's'}"`,
  speechSteady: '"Steady!"',
  speechSmartGrace: (reason: string): string =>
    reason === 'meeting' ? '"Meeting detected (+5m)"' : '"In deep flow (+5m)"',
  speechNearDailyLimit: '"Nearing daily limit — wrap up"',
  speechBlackActive: '"Distracting app open"',
  speechHighFocus: '"Great focus streak!"',
  smartAssistantTitle: 'Local Smart Assistant',
  smartSuggestionEmpty: 'Rules look clean — no unclassified suggestions right now',
  smartAcceptWhite: 'Whitelist',
  smartAcceptBlack: 'Blacklist',
  smartDismissBtn: 'Ignore',
  smartReasonLabel: (key: string): string => {
    switch (key) {
      case 'dev_tool':
        return 'Dev Tool';
      case 'docs_work':
        return 'Docs & Notes';
      case 'meeting':
        return 'Meeting';
      case 'video_stream':
        return 'Streaming';
      case 'gaming':
        return 'Gaming';
      case 'social_chat':
        return 'Social';
      case 'dynamic_focus':
        return 'Focus Habit';
      case 'dynamic_distraction':
        return 'Late Drift';
      default:
        return 'Detected';
    }
  },
  smartInsightsTitle: 'Peak Focus & Rhythm Advice',
  bestFocusWindowLabel: 'Best Focus Window',
  distractionPeakLabel: 'Distraction Peak',
  recommendedCycleLabel: 'Suggested Rhythm',
  applyCycleBtn: (s: number, r: number) => `Apply ${s}m / ${r}m`,
  appliedCycleNotice: (s: number, r: number) => `Applied ${s}m focus / ${r}m break`,
  adviceMessage: (code: string, best: string | null, peak: string | null) => {
    switch (code) {
      case 'extend_flow':
        return `Strong 7D consistency${best ? ` (${best})` : ''} — try longer sessions for uninterrupted flow.`;
      case 'shorten_focus':
        return `Frequent interruptions${peak ? ` around ${peak}` : ''} — try shorter 25m sprints with brisk breaks.`;
      case 'guard_peak':
        return `Watch ${peak ?? 'peak hours'} — enable blacklist warning and smart flow buffer.`;
      default:
        return 'Current focus cadence looks well balanced.';
    }
  },
  coachSummaryTitle: 'Local Coach Summary',
  coachGood: 'High focus and restraint today — keep the same core hours tomorrow.',
  coachWarn: 'Several distractions today — add repeat triggers to Blacklist and shorten session blocks.',
  coachBalanced: 'Solid balanced day — add tomorrow’s top priority into Quick Notes before logging off.',
  toggleSmartFlow: (on: boolean) => `Smart Flow Buffer: ${on ? 'On' : 'Off'}`,
  focusRadar: 'Focus Radar',
  switchesPerHr: (n: number | string) => `${n}/hr`,
  violation: 'Violations',
  todayWindowsAndApps: 'Today Windows & Apps',
  tabWindows: 'Windows',
  tabApps: 'Apps',
  noWindowRecords: 'No window activity yet',
  noAppRecords: 'No app activity yet',
  addWhiteTitle: 'Add to Whitelist',
  addBlackTitle: 'Add to Blacklist',
  btnPlusWhite: '+White',
  btnPlusBlack: '+Black',
  unfinishedTodos: 'Quick Notes',
  noneLabel: 'None',
  deleteLabel: 'Delete',
  pauseBtn15m: 'Pause 15m',
  resumeTrackingBtn: (tLeft: string) => `Resume (${tLeft})`,
  startRestBtn: (m: number) => `Break ${m}m`,
  addManualTodoPlaceholder: '+ Add quick note (Enter)',

  // Charts
  noData: 'No Data',
  focusCurve: 'Focus Curve',
  thisWeek: '— This Wk',
  lastWeek: '--- Last Wk',
  radarLabels: ['Focus', 'Steady', 'Goal', 'Routine', 'Restraint'],
  weekDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  heatmapTitle: '7 x 24 Heatmap',
  heatmapCellTitle: (day: string, hr: string) => `${day} ${hr}:00`,
  treemapTitle: 'App Share',
  legendWhite: 'Focus',
  legendGray: 'Neutral',
  legendBlack: 'Blocked',

  // Analytics
  analyticsGallery: 'Analytics Gallery',
  windowDrilldown: 'Window Breakdown',
  noDrilldown: 'No breakdown yet',
  peakHour: 'Peak Hour',
  topTriggerApp: 'Trigger',
  streakSnooze: 'Streak / Snooze',

  // Settings
  rulesHeading: 'Focus Rhythm & Rules',
  dailyLimit: 'Daily Screen Limit',
  dailyLimitHint: 'Shows a fullscreen reminder once today’s total screen time reaches this cap',
  sessionDuration: 'Focus Session',
  sessionDurationHint: 'Minutes of continuous active use before each break reminder',
  restDuration: 'Break Length',
  restDurationHint: 'Default countdown length when you start a break',
  snoozeDuration: 'Snooze After Dismiss',
  snoozeDurationHint: 'Minutes before re-alerting after dismissing an alert (+1)',
  idlePause: 'Auto-Pause on Idle',
  idlePauseHint: 'Pause tracking after this many minutes without mouse/keyboard input',
  reportTime: 'Evening Report Time',
  reportTimeHint: 'Daily time to automatically display your end-of-day scorecard',
  toggleFloating: (on: boolean) => `Floating Mascot: ${on ? 'On' : 'Off'}`,
  floatingBehaviorLabel: 'Mascot Anti-Block Mode',
  floatingBehaviorHint: 'Default Click-Through lets clicks pass straight to windows behind while still showing remaining time on hover; hold Ctrl to drag or double-click.',
  floatingDodge: 'Smart Dodge',
  floatingPassthrough: 'Click-Through',
  floatingFixed: 'Fixed',
  toggleBlacklistWarn: (on: boolean) => `Blacklist Alert: ${on ? 'On' : 'Off'}`,
  toggleWhiteBreak: (on: boolean) => `Whitelist Break Count: ${on ? 'On' : 'Off'}`,
  rulesTogglesHint: 'When "Whitelist Break Count" is On, focus apps still advance your break timer; turn Off to pause periodic break alerts while working in whitelisted apps.',
  whitelist: 'Whitelist',
  blacklist: 'Blacklist',
  exportRulesBtn: 'Export Rules',
  importRulesBtn: 'Import Rules',
  rulesExportedNotice: 'Exported rules JSON (cloudtime-rules.json)',
  rulesImportedNotice: (imported: number, skipped: number) =>
    `Imported ${imported} rule${imported === 1 ? '' : 's'}, skipped ${skipped}`,
  matchExe: 'exe',
  matchTitle: 'Title',
  addRulePlaceholder: '+ App / Keyword',
  privacyRedactCount: (n: number) => `Redacted keywords (${n})`,
  privacyRedactHint: 'Window titles containing these words are masked as [已遮罩] before saving',
  redactPlaceholder: '+ Privacy keyword (e.g. bank, vault)',
  replayOnboarding: 'Replay Guide',
  clearHistory: 'Clear Data',
  clearHistoryConfirm: 'Click again to confirm',
  uploadImageBtn: 'Image',
  restoreDefaultBtn: 'Reset',
  msixStoreBadge: 'Microsoft Store',
  desktopBadge: 'Windows Desktop',
  msixStartupBtn: 'Store Startup Settings',
  autostartBtn: (on: boolean) => `Autostart: ${on ? 'On' : 'Off'}`,
  autostartOnNotice: 'Autostart enabled',
  autostartOffNotice: 'Autostart disabled',
  exportJsonBtn: 'Export JSON',
  exportedNotice: (path: string) => `Exported: ${path}`,
  privacyLicenseBtn: 'Privacy & License',
  privacyModalTitle: 'Privacy Policy & MIT License',
  closeBtn: 'Close',
  privacyLines: [
    '1. 100% Local-First: Window names and titles stay strictly inside your local SQLite DB. Zero telemetry, cloud sync, or tracking.',
    '2. Sensitive Redaction: Password managers and private/incognito windows are automatically masked as [已遮罩] before storage.',
    '3. Full Data Control: Export a JSON backup or clear all local records anytime in Settings.',
    '4. License: MIT License (c) 2026 O-O1112 / CloudTime Contributors.',
  ],

  // Evening Report
  reportNotReady: 'Report card not ready',
  copiedReportImg: 'Copied report image',
  savedNotice: (path: string) => `Saved: ${path}`,
  screenLabel: 'Screen',
  focusLabel: 'Focus',
  timesCount: (n: number) => `${n}x`,
  noUsageYet: 'No usage data yet',
  copyReportBtn: 'Copy Image',
  savePngBtn: 'Save PNG',
  prevDayBtn: 'Prev Day',
  nextDayBtn: 'Next Day',
  todayLabel: 'Today',
  badgeTitles: {
    S: 'Focus Master',
    'A+': 'Top Performer',
    B: 'Five More Min',
    C: 'Needs Focus',
  },

  // Fullscreen Alert & Blacklist Warning
  restingDialogue: 'Resting... Give your eyes a break.',
  restingBadge: 'Resting',
  timeUpBadge: 'Time Up',
  todoPlaceholder: 'Quick note before break (Enter)',
  addTodoBtn: '+ Note',
  exitRestBtn: 'End Rest +1 (ESC)',
  restBtn: (m: number) => `Rest ${m}m`,
  dismissViolationBtn: 'Dismiss +1 (ESC)',
  blacklistActiveBadge: 'Blacklist Triggered',
  todayDuration: (d: string) => `Today ${d}`,

  // Tray & Floating
  trayFocus: 'Focus',
  trayViolation: 'Violations',
  trayResume: 'Resume',
  trayRest: 'Break',
  floatingRest: (t: string) => `Rest ${t}`,
  floatingPaused: 'Paused',

  // Onboarding
  stepAria: (n: number) => `Step ${n}`,
  skipBtn: 'Skip',
  welcomeTitle: 'Welcome to CloudTime',
  welcomeSub: 'Configure your rhythm and focus rules in 4 steps',
  pillarStats: 'App Stats',
  pillarGuard: 'Screen Guard',
  pillarReport: 'Daily Card',
  rhythmPreview: 'Live Rhythm Preview',
  restShort: (m: number) => `Rest ${m}m`,
  whiteFocusTitle: 'Whitelist (Focus Apps)',
  whiteCustomPlaceholder: '+ Custom whitelist keyword',
  blackWarnTitle: 'Blacklist (Fullscreen Guard)',
  blackCustomPlaceholder: '+ Custom blacklist keyword',
  dialogueLabel: 'Break Reminder Message',
  uploadOptionalMascot: 'Upload Custom Image (Optional)',
  statusOn: 'Enabled',
  statusOff: 'Disabled',
  floatingMascotLabel: 'Floating Mascot',
  blacklistFullscreenLabel: 'Blacklist Screen Guard',
  prevStep: 'Back',
  nextStep: 'Next',
  finishOnboarding: 'Finish & Start',
};

export type TranslationDict = typeof zhTW;

const I18nContext = createContext<{ locale: Locale; t: TranslationDict }>({
  locale: 'zh-TW',
  t: zhTW,
});

export function getTranslations(locale?: string | null): TranslationDict {
  return locale === 'en' ? en : zhTW;
}

export const I18nProvider: React.FC<{ locale?: string | null; children: React.ReactNode }> = ({
  locale,
  children,
}) => {
  const clean: Locale = locale === 'en' ? 'en' : 'zh-TW';
  const t = clean === 'en' ? en : zhTW;
  return React.createElement(I18nContext.Provider, { value: { locale: clean, t } }, children);
};

export function useI18n() {
  return useContext(I18nContext);
}
