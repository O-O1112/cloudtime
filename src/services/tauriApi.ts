import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  AppCategory,
  AppSettings,
  DeepAnalytics,
  DrilldownItem,
  EveningReport,
  LiveState,
  OverviewStats,
  RuleImportSummary,
  RuleItem,
  RuntimeInfo,
  SettingsPatch,
  TodoItem,
} from '../types/models';

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

const previewLang =
  typeof window !== 'undefined' && !isTauriRuntime()
    ? new URLSearchParams(window.location.search).get('lang')
    : null;
const isPreviewEn = previewLang === 'en';

// Browser-preview mock state for non-Tauri development
const mockSettings: AppSettings = {
  daily_limit_min: 360,
  session_min: 45,
  rest_min: 5,
  snooze_min: 5,
  idle_threshold_sec: 180,
  report_time: '22:00',
  last_report_date: '',
  custom_dialogue: isPreviewEn
    ? 'Time for a break! Stretch and hydrate.'
    : '時間到囉！起來喝水吧～',
  custom_mascot_data_url: null,
  floating_enabled: true,
  floating_behavior: 'passthrough',
  floating_x: 1220,
  floating_y: 640,
  whitelist_counts_for_break: true,
  blacklist_warning_enabled: true,
  smart_flow_protection: true,
  onboarding_completed: true,
  locale: isPreviewEn ? 'en' : 'zh-TW',
  redact_keywords: ['1password', 'bitwarden', 'keepass', 'inprivate', '無痕', '銀行'],
};

let mockLive: LiveState = {
  mode: 'tracking',
  active_app: 'Code.exe',
  active_title: 'cloudtime',
  active_category: 'white',
  session_elapsed_sec: 1860,
  session_limit_sec: 2700,
  rest_remaining_sec: 0,
  pause_remaining_sec: 0,
  daily_used_sec: 16320,
  daily_limit_sec: 21600,
  blacklist_used_sec: 1920,
  today_violations: 2,
  mascot_mood: 'normal',
  custom_dialogue: mockSettings.custom_dialogue,
  smart_grace_active: false,
  smart_grace_reason: '',
  smart_grace_count: 0,
};

let mockRules: RuleItem[] = [
  { id: 1, pattern: 'Code.exe', match_type: 'exe', category: 'white', created_at: 1700000000 },
  { id: 2, pattern: 'Figma.exe', match_type: 'exe', category: 'white', created_at: 1700000000 },
  { id: 3, pattern: 'Notion.exe', match_type: 'exe', category: 'white', created_at: 1700000000 },
  { id: 4, pattern: 'YouTube', match_type: 'title', category: 'black', created_at: 1700000000 },
  { id: 5, pattern: 'steam.exe', match_type: 'exe', category: 'black', created_at: 1700000000 },
];

let mockTodos: TodoItem[] = [
  { id: 1, content: '補完登入 API 測試', created_at: 1700000000, completed_at: null, source: 'lock_screen' },
  { id: 2, content: '檢查 SQLite 索引', created_at: 1700000100, completed_at: null, source: 'manual' },
];

export const tauriApi = {
  async getLiveState(): Promise<LiveState> {
    if (isTauriRuntime()) return invoke('get_live_state');
    return { ...mockLive };
  },

  async getOverviewStats(dateKey?: string): Promise<OverviewStats> {
    if (isTauriRuntime()) return invoke('get_overview_stats', { dateKey });
    const hourly = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      white_sec: hour >= 9 && hour <= 18 ? 1800 : hour < 3 ? 600 : 300,
      gray_sec: hour >= 9 && hour <= 22 ? 900 : 120,
      black_sec: hour >= 19 && hour <= 23 ? 1100 : 120,
    }));
    return {
      date_key: dateKey || '2026-12-01',
      total_sec: 16320,
      white_sec: 11800,
      gray_sec: 2600,
      black_sec: 1920,
      focus_quality_pct: 92,
      switches_per_hour: 4.0,
      goal_progress_pct: 76,
      hourly,
      top_apps: [
        { app_name: 'Code.exe', category: 'white', duration_sec: 8880, percentage: 54 },
        { app_name: 'Figma.exe', category: 'white', duration_sec: 3900, percentage: 24 },
        { app_name: 'chrome.exe', category: 'gray', duration_sec: 2280, percentage: 14 },
        { app_name: 'YouTube', category: 'black', duration_sec: 1260, percentage: 8 },
      ],
      all_apps: [
        { app_name: 'Code.exe', category: 'white', duration_sec: 8880, percentage: 54 },
        { app_name: 'Figma.exe', category: 'white', duration_sec: 3900, percentage: 24 },
        { app_name: 'chrome.exe', category: 'gray', duration_sec: 2280, percentage: 14 },
        { app_name: 'YouTube', category: 'black', duration_sec: 1260, percentage: 8 },
      ],
      top_windows: [
        { app_name: 'Code.exe', window_title: 'cloudtime - Visual Studio Code', category: 'white', duration_sec: 8880, percentage: 54 },
        { app_name: 'Figma.exe', window_title: 'CloudTime UI Spec', category: 'white', duration_sec: 3900, percentage: 24 },
        { app_name: 'chrome.exe', window_title: 'Tauri v2 Docs', category: 'gray', duration_sec: 2280, percentage: 14 },
        { app_name: 'chrome.exe', window_title: 'YouTube - Google Chrome', category: 'black', duration_sec: 1260, percentage: 8 },
      ],
      radar: { focus: 92, stability: 88, goal: 76, routine: 84, restraint: 72 },
      violation_hourly: Array.from({ length: 24 }, (_, h) => (h === 23 ? 2 : h === 21 ? 1 : 0)),
      pulse_bars: [
        ['#2DD4BF', 55], ['#2DD4BF', 75], ['#2DD4BF', 90], ['#637BFF', 45],
        ['#2DD4BF', 80], ['#2DD4BF', 95], ['#FB7185', 60], ['#2DD4BF', 70],
        ['#2DD4BF', 85], ['#637BFF', 50], ['#2DD4BF', 88], ['#2DD4BF', 92],
        ['#FB7185', 40], ['#2DD4BF', 78], ['#2DD4BF', 94], ['#5EEAD4', 100],
      ],
    };
  },

  async getDeepAnalytics(rangeDays: number): Promise<DeepAnalytics> {
    if (isTauriRuntime()) return invoke('get_deep_analytics', { rangeDays });
    const labels = ['一', '二', '三', '四', '五', '六', '日'];
    return {
      trend: labels.map((label, i) => ({
        label,
        date_key: `2026-11-2${i + 3}`,
        white_sec: 12000 + i * 600,
        gray_sec: 5400,
        black_sec: i >= 5 ? 7200 : 3200,
        violations: i >= 5 ? 3 : 1,
      })),
      treemap: [
        { app_name: 'Code.exe', category: 'white', duration_sec: 28000, percentage: 45 },
        { app_name: 'Figma.exe', category: 'white', duration_sec: 15000, percentage: 24 },
        { app_name: 'YouTube', category: 'black', duration_sec: 7500, percentage: 12 },
        { app_name: 'chrome.exe', category: 'gray', duration_sec: 6800, percentage: 11 },
        { app_name: 'Discord.exe', category: 'gray', duration_sec: 4900, percentage: 8 },
      ],
      current_week_focus: [82, 86, 79, 88, 91, 76, 84],
      prev_week_focus: [72, 74, 70, 76, 80, 68, 75],
      heatmap: [
        [0,0,0,0,0,0,1,2,3,3,2,1,2,3,3,2,1,2,3,4,4,2,1,0],
        [0,0,0,0,0,1,2,3,3,2,2,2,3,2,1,2,3,3,2,1,2,1,0,0],
        [0,0,0,0,0,0,2,3,2,1,3,3,2,4,4,2,1,2,3,4,4,2,1,0],
        [0,0,0,0,0,1,2,2,3,3,2,2,3,1,1,2,3,3,2,1,1,0,0,0],
        [0,0,0,0,0,0,1,3,3,2,2,1,2,4,3,1,2,3,2,4,3,1,0,0],
        [0,0,0,0,0,0,0,1,2,1,2,4,4,3,2,1,2,3,4,4,3,2,1,0],
        [0,0,0,0,0,0,0,1,1,2,3,2,4,4,2,1,2,2,3,4,4,2,0,0],
      ],
      streak_days: 12,
      violation_insights: {
        peak_hour: 23,
        top_trigger_app: 'chrome.exe',
        avg_extra_min: 18,
        total_count: mockLive.today_violations,
      },
      available_apps: ['chrome.exe', 'Code.exe', 'Figma.exe'],
    };
  },

  async getAppDrilldown(appName: string, rangeDays: number): Promise<DrilldownItem[]> {
    if (isTauriRuntime()) return invoke('get_app_drilldown', { appName, rangeDays });
    if (appName.toLowerCase().includes('code')) {
      return [
        { title: 'cloudtime - Visual Studio Code', category: 'white', duration_sec: 6720, percentage: 76 },
        { title: 'rules.rs - tests', category: 'white', duration_sec: 2160, percentage: 24 },
      ];
    }
    return [
      { title: 'GitHub - cloudtime', category: 'white', duration_sec: 6000, percentage: 44 },
      { title: 'YouTube', category: 'black', duration_sec: 4800, percentage: 35 },
      { title: 'Tauri Docs', category: 'gray', duration_sec: 2800, percentage: 21 },
    ];
  },

  async getEveningReport(dateKey?: string): Promise<EveningReport> {
    if (isTauriRuntime()) return invoke('get_evening_report', { dateKey });
    return {
      date_key: dateKey || '2026-12-01',
      rank: mockLive.today_violations <= 2 ? 'A+' : 'B',
      badge_title: mockLive.today_violations <= 2 ? '優等生' : '再五分鐘',
      total_sec: 22500,
      focus_pct: 78,
      violations: mockLive.today_violations,
      top_apps: [
        { app_name: 'Code.exe', category: 'white', duration_sec: 7800, percentage: 46 },
        { app_name: 'Figma.exe', category: 'white', duration_sec: 6300, percentage: 37 },
        { app_name: 'YouTube', category: 'black', duration_sec: 3900, percentage: 17 },
      ],
      peak_24h: [10, 12, 8, 10, 35, 68, 25, 18, 75, 92, 48, 20],
      radar: { focus: 78, stability: 85, goal: 84, routine: 80, restraint: 72 },
    };
  },

  async getSettings(): Promise<AppSettings> {
    if (isTauriRuntime()) return invoke('get_settings');
    return { ...mockSettings };
  },

  async updateSettings(patch: SettingsPatch): Promise<AppSettings> {
    if (isTauriRuntime()) return invoke('update_settings', { patch });
    Object.assign(mockSettings, patch);
    mockLive.session_limit_sec = mockSettings.session_min * 60;
    mockLive.daily_limit_sec = mockSettings.daily_limit_min * 60;
    mockLive.custom_dialogue = mockSettings.custom_dialogue;
    return { ...mockSettings };
  },

  async uploadCustomMascot(bytes: number[]): Promise<AppSettings> {
    if (isTauriRuntime()) return invoke('upload_custom_mascot', { bytes });
    const blob = new Blob([new Uint8Array(bytes)]);
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.readAsDataURL(blob);
    });
    mockSettings.custom_mascot_data_url = dataUrl;
    return { ...mockSettings };
  },

  async clearCustomMascot(): Promise<AppSettings> {
    if (isTauriRuntime()) return invoke('clear_custom_mascot');
    mockSettings.custom_mascot_data_url = null;
    return { ...mockSettings };
  },

  async listRules(): Promise<RuleItem[]> {
    if (isTauriRuntime()) return invoke('list_rules');
    return [...mockRules];
  },

  async addRule(pattern: string, matchType: 'exe' | 'title', category: AppCategory): Promise<RuleItem> {
    if (isTauriRuntime()) return invoke('add_rule', { pattern, matchType, category });
    const item: RuleItem = {
      id: Date.now(),
      pattern,
      match_type: matchType,
      category,
      created_at: Math.floor(Date.now() / 1000),
    };
    mockRules = [item, ...mockRules];
    return item;
  },

  async deleteRule(id: number): Promise<void> {
    if (isTauriRuntime()) return invoke('delete_rule', { id });
    mockRules = mockRules.filter((r) => r.id !== id);
  },

  async listTodos(includeCompleted = false): Promise<TodoItem[]> {
    if (isTauriRuntime()) return invoke('list_todos', { includeCompleted });
    return includeCompleted ? [...mockTodos] : mockTodos.filter((t) => t.completed_at === null);
  },

  async addTodo(content: string, source: 'lock_screen' | 'manual'): Promise<TodoItem> {
    if (isTauriRuntime()) return invoke('add_todo', { content, source });
    const item: TodoItem = {
      id: Date.now(),
      content,
      created_at: Math.floor(Date.now() / 1000),
      completed_at: null,
      source,
    };
    mockTodos = [item, ...mockTodos];
    return item;
  },

  async toggleTodo(id: number): Promise<TodoItem> {
    if (isTauriRuntime()) return invoke('toggle_todo', { id });
    mockTodos = mockTodos.map((t) =>
      t.id === id ? { ...t, completed_at: t.completed_at ? null : Math.floor(Date.now() / 1000) } : t,
    );
    return mockTodos.find((t) => t.id === id)!;
  },

  async deleteTodo(id: number): Promise<void> {
    if (isTauriRuntime()) return invoke('delete_todo', { id });
    mockTodos = mockTodos.filter((t) => t.id !== id);
  },

  async startRest(restMinutes?: number): Promise<LiveState> {
    if (isTauriRuntime()) return invoke('start_rest', { restMinutes });
    mockLive = { ...mockLive, mode: 'resting', rest_remaining_sec: (restMinutes ?? mockSettings.rest_min) * 60 };
    return { ...mockLive };
  },

  async dismissAlert(method: 'button' | 'esc' | 'alt_f4'): Promise<void> {
    if (isTauriRuntime()) return invoke('dismiss_alert', { method });
    if (mockLive.mode === 'resting') {
      mockLive = { ...mockLive, mode: 'tracking', rest_remaining_sec: 0, session_elapsed_sec: 0 };
    } else {
      mockLive = { ...mockLive, mode: 'snoozing', today_violations: mockLive.today_violations + 1 };
    }
  },

  async pauseTracking(minutes: number): Promise<LiveState> {
    if (isTauriRuntime()) return invoke('pause_tracking', { minutes });
    mockLive = { ...mockLive, mode: minutes === 0 ? 'tracking' : 'paused', pause_remaining_sec: minutes * 60 };
    return { ...mockLive };
  },

  async triggerTestAlert(): Promise<void> {
    if (isTauriRuntime()) return invoke('trigger_test_alert');
    mockLive = { ...mockLive, mode: 'alerting' };
  },

  async openMainTab(tab: string): Promise<void> {
    if (isTauriRuntime()) return invoke('open_main_tab', { tab });
  },

  async openEveningReport(): Promise<void> {
    if (isTauriRuntime()) return invoke('open_evening_report');
  },

  async clearHistoryData(): Promise<void> {
    if (isTauriRuntime()) return invoke('clear_history_data');
    mockLive.today_violations = 0;
  },

  async dismissBlacklistWarning(method: 'button' | 'esc' | 'alt_f4' = 'button'): Promise<void> {
    if (isTauriRuntime()) return invoke('dismiss_blacklist_warning', { method });
  },

  async copyReportImage(base64Png: string): Promise<void> {
    if (isTauriRuntime()) return invoke('copy_report_image', { base64Png });
  },

  async saveReportPng(base64Png: string): Promise<string> {
    if (isTauriRuntime()) return invoke('save_report_png', { base64Png });
    return 'Pictures/CloudTime/preview.png';
  },

  async getRuntimeInfo(): Promise<RuntimeInfo> {
    if (isTauriRuntime()) return invoke('get_runtime_info');
    return { version: '0.2.0', is_msix: false, autostart_enabled: false };
  },

  async setAutostartEnabled(enabled: boolean): Promise<RuntimeInfo> {
    if (isTauriRuntime()) return invoke('set_autostart_enabled', { enabled });
    return { version: '0.2.0', is_msix: false, autostart_enabled: enabled };
  },

  async exportUserData(): Promise<string> {
    if (isTauriRuntime()) return invoke('export_user_data');
    return 'Documents/CloudTime/CloudTime_資料備份_preview.json';
  },

  async exportRulesJson(): Promise<string> {
    if (isTauriRuntime()) return invoke('export_rules_json');
    return JSON.stringify(
      {
        app: 'CloudTime',
        schema_version: 1,
        rules: mockRules.map((r) => ({
          pattern: r.pattern,
          match_type: r.match_type,
          category: r.category,
        })),
      },
      null,
      2,
    );
  },

  async importRulesJson(rawJson: string): Promise<RuleImportSummary> {
    if (isTauriRuntime()) return invoke('import_rules_json', { rawJson });
    const parsed = JSON.parse(rawJson);
    const list: Array<{ pattern?: string; match_type?: string; category?: string }> = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.rules)
      ? parsed.rules
      : [];
    let imported = 0;
    let skipped = 0;
    for (const entry of list) {
      const pat = (entry.pattern ?? '').trim();
      const mt = entry.match_type === 'exe' ? 'exe' : entry.match_type === 'title' ? 'title' : null;
      const cat = entry.category === 'white' ? 'white' : entry.category === 'black' ? 'black' : null;
      if (!pat || !mt || !cat) {
        skipped++;
        continue;
      }
      if (mockRules.some((r) => r.pattern.toLowerCase() === pat.toLowerCase() && r.match_type === mt)) {
        skipped++;
        continue;
      }
      mockRules.push({
        id: Date.now() + imported,
        pattern: pat,
        match_type: mt,
        category: cat,
        created_at: Math.floor(Date.now() / 1000),
      });
      imported++;
    }
    return { imported, skipped };
  },

  async notifyOverlayReady(label: string): Promise<void> {
    if (isTauriRuntime()) return invoke('overlay_ready', { label });
  },

  async getSmartInsights(rangeDays = 7) {
    if (isTauriRuntime()) return invoke<import('../types/models').SmartInsights>('get_smart_insights', { rangeDays });
    return {
      best_focus_window: '14:00-16:00',
      distraction_peak_window: '21:00-23:00',
      recommended_session_min: 55,
      recommended_rest_min: 10,
      avg_focus_pct: 89,
      peak_focus_pct: 95,
      advice_code: 'extend_flow' as const,
      suggestions: [
        {
          pattern: 'Cursor.exe',
          match_type: 'exe' as const,
          suggested_category: 'white' as const,
          duration_sec: 2520,
          reason_key: 'dev_tool',
          confidence_pct: 96,
        },
        {
          pattern: 'Bilibili',
          match_type: 'title' as const,
          suggested_category: 'black' as const,
          duration_sec: 1140,
          reason_key: 'video_stream',
          confidence_pct: 94,
        },
      ],
    };
  },

  async onTick(cb: (state: LiveState) => void): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen<LiveState>('state://tick', (e) => cb(e.payload));
    }
    return () => {};
  },

  async onTodosUpdated(cb: () => void): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen('todos://updated', () => cb());
    }
    return () => {};
  },

  async onViolationsUpdated(cb: () => void): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen('violations://updated', () => cb());
    }
    return () => {};
  },

  async onSettingsUpdated(cb: (s: AppSettings) => void): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen<AppSettings>('settings://updated', (e) => cb(e.payload));
    }
    return () => {};
  },

  async onNavigate(cb: (tab: string) => void): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen<string>('ui://navigate', (e) => cb(e.payload));
    }
    return () => {};
  },

  async onFocusOverlay(cb: () => void): Promise<UnlistenFn> {
    if (isTauriRuntime()) {
      return listen('ui://focus-overlay', () => cb());
    }
    return () => {};
  },
};
