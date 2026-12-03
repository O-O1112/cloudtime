import React, { createContext, useContext } from 'react';
import type { Locale } from '../types/models';

const zhTW = {
  // Navigation & Global
  navOverview: '總覽',
  navAnalytics: '統計',
  navSettings: '設定',
  navReport: '戰績',
  btnTriggerAlert: '時間到',
  langLabelZh: '繁中',
  langLabelEn: 'EN',

  // Overview
  speechResting: '「休息中…」',
  speechViolations: (n: number) => `「違規 ${n} 次」`,
  speechSteady: '「穩！」',
  focusRadar: '專注雷達',
  switchesPerHr: (n: number | string) => `${n} 次/hr`,
  violation: '違規',
  testOverlayTitle: '測試全螢幕提醒',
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
  rulesHeading: '規則',
  dailyLimit: '每日上限',
  sessionDuration: '使用時間',
  restDuration: '休息長度',
  idlePause: '閒置暫停',
  reportTime: '戰績時間',
  toggleFloating: (on: boolean) => `懸浮：${on ? '開' : '關'}`,
  toggleBlacklistWarn: (on: boolean) => `黑名單警告：${on ? '開' : '關'}`,
  toggleWhiteBreak: (on: boolean) => `白計休息：${on ? '開' : '關'}`,
  whitelist: '白名單',
  blacklist: '黑名單',
  matchExe: 'exe',
  matchTitle: '標題',
  addRulePlaceholder: '+ App / 關鍵字',
  privacyRedactCount: (n: number) => `隱私遮罩詞：${n} 組`,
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
  btnTriggerAlert: 'Break Now',
  langLabelZh: '繁中',
  langLabelEn: 'EN',

  // Overview
  speechResting: '"Resting..."',
  speechViolations: (n: number) => `"${n} Violation${n === 1 ? '' : 's'}"`,
  speechSteady: '"Steady!"',
  focusRadar: 'Focus Radar',
  switchesPerHr: (n: number | string) => `${n}/hr`,
  violation: 'Violations',
  testOverlayTitle: 'Test Fullscreen Alert',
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
  rulesHeading: 'Rhythm & Rules',
  dailyLimit: 'Daily Limit',
  sessionDuration: 'Focus Session',
  restDuration: 'Break Length',
  idlePause: 'Idle Pause',
  reportTime: 'Report Time',
  toggleFloating: (on: boolean) => `Mascot: ${on ? 'On' : 'Off'}`,
  toggleBlacklistWarn: (on: boolean) => `Blacklist: ${on ? 'On' : 'Off'}`,
  toggleWhiteBreak: (on: boolean) => `White Count: ${on ? 'On' : 'Off'}`,
  whitelist: 'Whitelist',
  blacklist: 'Blacklist',
  matchExe: 'exe',
  matchTitle: 'Title',
  addRulePlaceholder: '+ App / Keyword',
  privacyRedactCount: (n: number) => `Redacted keywords: ${n}`,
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
