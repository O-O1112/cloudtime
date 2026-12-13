export type AppCategory = 'white' | 'black' | 'gray';
export type Locale = 'zh-TW' | 'en';
export type FloatingBehavior = 'dodge' | 'passthrough' | 'fixed';

export type TrackerMode =
  | 'tracking'
  | 'idle'
  | 'paused'
  | 'alerting'
  | 'resting'
  | 'snoozing';

export type MascotMood = 'normal' | 'alert' | 'angry' | 'happy';

export interface LiveState {
  mode: TrackerMode;
  active_app: string;
  active_title: string;
  active_category: AppCategory;
  session_elapsed_sec: number;
  session_limit_sec: number;
  rest_remaining_sec: number;
  pause_remaining_sec: number;
  daily_used_sec: number;
  daily_limit_sec: number;
  blacklist_used_sec: number;
  today_violations: number;
  mascot_mood: MascotMood;
  custom_dialogue: string;
  smart_grace_active: boolean;
  smart_grace_reason: string;
  smart_grace_count: number;
}

export interface RuleItem {
  id: number;
  pattern: string;
  match_type: 'exe' | 'title';
  category: AppCategory;
  created_at: number;
}

export interface TodoItem {
  id: number;
  content: string;
  created_at: number;
  completed_at: number | null;
  source: 'lock_screen' | 'manual';
}

export interface AppSettings {
  daily_limit_min: number;
  session_min: number;
  rest_min: number;
  snooze_min: number;
  idle_threshold_sec: number;
  report_time: string;
  last_report_date: string;
  custom_dialogue: string;
  custom_mascot_data_url: string | null;
  floating_enabled: boolean;
  floating_behavior: FloatingBehavior;
  floating_x: number;
  floating_y: number;
  whitelist_counts_for_break: boolean;
  blacklist_warning_enabled: boolean;
  smart_flow_protection: boolean;
  onboarding_completed: boolean;
  locale: Locale;
  redact_keywords: string[];
}

export type SettingsPatch = Partial<Omit<AppSettings, 'last_report_date' | 'custom_mascot_data_url'>>;

export interface HourlyBucket {
  hour: number;
  white_sec: number;
  gray_sec: number;
  black_sec: number;
}

export interface AppUsageRow {
  app_name: string;
  category: AppCategory;
  duration_sec: number;
  percentage: number;
}

export interface WindowUsageRow {
  app_name: string;
  window_title: string;
  category: AppCategory;
  duration_sec: number;
  percentage: number;
}

export interface RadarScores {
  focus: number;
  stability: number;
  goal: number;
  routine: number;
  restraint: number;
}

export interface OverviewStats {
  date_key: string;
  total_sec: number;
  white_sec: number;
  gray_sec: number;
  black_sec: number;
  focus_quality_pct: number;
  switches_per_hour: number;
  goal_progress_pct: number;
  hourly: HourlyBucket[];
  top_apps: AppUsageRow[];
  all_apps: AppUsageRow[];
  top_windows: WindowUsageRow[];
  radar: RadarScores;
  violation_hourly: number[];
  pulse_bars: [string, number][];
}

export interface DailyTrendRow {
  label: string;
  date_key: string;
  white_sec: number;
  gray_sec: number;
  black_sec: number;
  violations: number;
}

export interface ViolationInsights {
  peak_hour: number | null;
  top_trigger_app: string | null;
  avg_extra_min: number;
  total_count: number;
}

export interface DrilldownItem {
  title: string;
  category: AppCategory;
  duration_sec: number;
  percentage: number;
}

export interface DeepAnalytics {
  trend: DailyTrendRow[];
  treemap: AppUsageRow[];
  current_week_focus: number[];
  prev_week_focus: number[];
  heatmap: number[][];
  streak_days: number;
  violation_insights: ViolationInsights;
  available_apps: string[];
}

export interface EveningReport {
  date_key: string;
  rank: string;
  badge_title: string;
  total_sec: number;
  focus_pct: number;
  violations: number;
  top_apps: AppUsageRow[];
  peak_24h: number[];
  radar: RadarScores;
}

export interface RuntimeInfo {
  version: string;
  is_msix: boolean;
  autostart_enabled: boolean;
}

export interface SmartSuggestion {
  pattern: string;
  match_type: 'exe' | 'title';
  suggested_category: AppCategory;
  duration_sec: number;
  reason_key: string;
  confidence_pct: number;
}

export interface SmartInsights {
  best_focus_window: string | null;
  distraction_peak_window: string | null;
  recommended_session_min: number;
  recommended_rest_min: number;
  avg_focus_pct: number;
  peak_focus_pct: number;
  advice_code: 'extend_flow' | 'shorten_focus' | 'guard_peak' | 'steady';
  suggestions: SmartSuggestion[];
}

export interface RuleImportSummary {
  imported: number;
  skipped: number;
}
