use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AppCategory {
    White,
    Black,
    Gray,
}

impl AppCategory {
    pub fn as_str(&self) -> &'static str {
        match self {
            AppCategory::White => "white",
            AppCategory::Black => "black",
            AppCategory::Gray => "gray",
        }
    }

    pub fn from_str(s: &str) -> Self {
        match s {
            "white" => AppCategory::White,
            "black" => AppCategory::Black,
            _ => AppCategory::Gray,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TrackerMode {
    Tracking,
    Idle,
    Paused,
    Alerting,
    Resting,
    Snoozing,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MascotMood {
    Normal,
    Alert,
    Angry,
    Happy,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LiveState {
    pub mode: TrackerMode,
    pub active_app: String,
    pub active_title: String,
    pub active_category: AppCategory,
    pub session_elapsed_sec: u64,
    pub session_limit_sec: u64,
    pub rest_remaining_sec: u64,
    pub pause_remaining_sec: u64,
    pub daily_used_sec: u64,
    pub daily_limit_sec: u64,
    pub blacklist_used_sec: u64,
    pub today_violations: u32,
    pub mascot_mood: MascotMood,
    pub custom_dialogue: String,
    pub smart_grace_active: bool,
    pub smart_grace_reason: String,
    pub smart_grace_count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuleItem {
    pub id: i64,
    pub pattern: String,
    pub match_type: String,
    pub category: AppCategory,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TodoItem {
    pub id: i64,
    pub content: String,
    pub created_at: i64,
    pub completed_at: Option<i64>,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub daily_limit_min: u32,
    pub session_min: u32,
    pub rest_min: u32,
    pub snooze_min: u32,
    pub idle_threshold_sec: u32,
    pub report_time: String,
    pub last_report_date: String,
    pub custom_dialogue: String,
    pub custom_mascot_data_url: Option<String>,
    pub floating_enabled: bool,
    pub floating_behavior: String,
    pub floating_x: i32,
    pub floating_y: i32,
    pub whitelist_counts_for_break: bool,
    pub blacklist_warning_enabled: bool,
    pub smart_flow_protection: bool,
    pub onboarding_completed: bool,
    pub locale: String,
    pub redact_keywords: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SettingsPatch {
    pub daily_limit_min: Option<u32>,
    pub session_min: Option<u32>,
    pub rest_min: Option<u32>,
    pub snooze_min: Option<u32>,
    pub idle_threshold_sec: Option<u32>,
    pub report_time: Option<String>,
    pub custom_dialogue: Option<String>,
    pub floating_enabled: Option<bool>,
    pub floating_behavior: Option<String>,
    pub floating_x: Option<i32>,
    pub floating_y: Option<i32>,
    pub whitelist_counts_for_break: Option<bool>,
    pub blacklist_warning_enabled: Option<bool>,
    pub smart_flow_protection: Option<bool>,
    pub onboarding_completed: Option<bool>,
    pub locale: Option<String>,
    pub redact_keywords: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HourlyBucket {
    pub hour: u8,
    pub white_sec: u64,
    pub gray_sec: u64,
    pub black_sec: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppUsageRow {
    pub app_name: String,
    pub category: AppCategory,
    pub duration_sec: u64,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowUsageRow {
    pub app_name: String,
    pub window_title: String,
    pub category: AppCategory,
    pub duration_sec: u64,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RadarScores {
    pub focus: u8,
    pub stability: u8,
    pub goal: u8,
    pub routine: u8,
    pub restraint: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OverviewStats {
    pub date_key: String,
    pub total_sec: u64,
    pub white_sec: u64,
    pub gray_sec: u64,
    pub black_sec: u64,
    pub focus_quality_pct: u8,
    pub switches_per_hour: f64,
    pub goal_progress_pct: u8,
    pub hourly: Vec<HourlyBucket>,
    pub top_apps: Vec<AppUsageRow>,
    pub all_apps: Vec<AppUsageRow>,
    pub top_windows: Vec<WindowUsageRow>,
    pub radar: RadarScores,
    pub violation_hourly: Vec<u32>,
    pub pulse_bars: Vec<(String, u8)>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyTrendRow {
    pub label: String,
    pub date_key: String,
    pub white_sec: u64,
    pub gray_sec: u64,
    pub black_sec: u64,
    pub violations: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ViolationInsights {
    pub peak_hour: Option<u8>,
    pub top_trigger_app: Option<String>,
    pub avg_extra_min: u32,
    pub total_count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DrilldownItem {
    pub title: String,
    pub category: AppCategory,
    pub duration_sec: u64,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeepAnalytics {
    pub trend: Vec<DailyTrendRow>,
    pub treemap: Vec<AppUsageRow>,
    pub current_week_focus: Vec<u8>,
    pub prev_week_focus: Vec<u8>,
    pub heatmap: Vec<Vec<u8>>,
    pub streak_days: u32,
    pub violation_insights: ViolationInsights,
    pub available_apps: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EveningReport {
    pub date_key: String,
    pub rank: String,
    pub badge_title: String,
    pub total_sec: u64,
    pub focus_pct: u8,
    pub violations: u32,
    pub top_apps: Vec<AppUsageRow>,
    pub peak_24h: Vec<u8>,
    pub radar: RadarScores,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuntimeInfo {
    pub version: String,
    pub is_msix: bool,
    pub autostart_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SmartSuggestion {
    pub pattern: String,
    pub match_type: String,
    pub suggested_category: AppCategory,
    pub duration_sec: u64,
    pub reason_key: String,
    pub confidence_pct: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SmartInsights {
    pub best_focus_window: Option<String>,
    pub distraction_peak_window: Option<String>,
    pub recommended_session_min: u32,
    pub recommended_rest_min: u32,
    pub avg_focus_pct: u8,
    pub peak_focus_pct: u8,
    pub advice_code: String,
    pub suggestions: Vec<SmartSuggestion>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuleImportSummary {
    pub imported: usize,
    pub skipped: usize,
}
