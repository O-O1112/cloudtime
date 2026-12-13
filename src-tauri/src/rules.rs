use crate::models::{AppCategory, AppSettings, LiveState, MascotMood, RuleItem, TrackerMode};

fn rule_matches(rule: &RuleItem, app_l: &str, title_l: &str) -> bool {
    let pat = rule.pattern.trim().to_lowercase();
    if pat.is_empty() {
        return false;
    }
    match rule.match_type.as_str() {
        "exe" => app_l == pat || app_l.contains(&pat),
        _ => title_l.contains(&pat) || app_l.contains(&pat),
    }
}

fn is_browser_exe(app_l: &str) -> bool {
    matches!(
        app_l,
        "chrome.exe"
            | "msedge.exe"
            | "firefox.exe"
            | "brave.exe"
            | "opera.exe"
            | "vivaldi.exe"
            | "arc.exe"
    )
}

pub fn classify_window(app_name: &str, window_title: &str, rules: &[RuleItem]) -> AppCategory {
    let app_l = app_name.to_lowercase();
    let title_l = window_title.to_lowercase();

    // 1. Explicit blacklisted executable always blocks
    if rules
        .iter()
        .any(|r| r.category == AppCategory::Black && r.match_type == "exe" && rule_matches(r, &app_l, &title_l))
    {
        return AppCategory::Black;
    }

    // 2. Explicit whitelisted desktop/work executable protects editors/tools from filename title false-positives
    //    (Browsers keep Black title priority so distracting web tabs remain catchable even if chrome.exe is whitelisted.)
    if !is_browser_exe(&app_l)
        && rules
            .iter()
            .any(|r| r.category == AppCategory::White && r.match_type == "exe" && rule_matches(r, &app_l, &title_l))
    {
        return AppCategory::White;
    }

    // 3. Title/keyword blacklist rules (catches browser tabs like YouTube / Bilibili)
    if rules
        .iter()
        .any(|r| r.category == AppCategory::Black && rule_matches(r, &app_l, &title_l))
    {
        return AppCategory::Black;
    }

    // 4. White rules (title rules and browser exe rules after Black title check)
    if rules
        .iter()
        .any(|r| r.category == AppCategory::White && rule_matches(r, &app_l, &title_l))
    {
        return AppCategory::White;
    }

    AppCategory::Gray
}

pub fn detect_meeting_context(app_name: &str, window_title: &str) -> bool {
    let app_l = app_name.to_lowercase();
    let title_l = window_title.to_lowercase();
    matches!(
        app_l.as_str(),
        "zoom.exe"
            | "teams.exe"
            | "ms-teams.exe"
            | "ciscowebexstart.exe"
            | "webex.exe"
            | "discord.exe"
    ) || title_l.contains("google meet")
        || title_l.contains("zoom meeting")
        || title_l.contains("microsoft teams")
        || title_l.contains("webex meeting")
        || (title_l.contains("discord")
            && (title_l.contains("voice")
                || title_l.contains("call")
                || title_l.contains("語音")))
}

#[derive(Debug, Clone)]
pub enum EngineAction {
    None,
    ShowAlertOverlay,
    CloseAlertOverlay,
    ShowEveningReport,
    ShowBlacklistWarning,
    CloseBlacklistWarning,
}

pub struct TrackerEngine {
    pub mode: TrackerMode,
    pub current_date_key: String,
    pub active_app: String,
    pub active_title: String,
    pub last_trigger_app: String,
    pub last_trigger_title: String,
    pub active_category: AppCategory,
    pub session_elapsed_sec: u64,
    pub rest_remaining_sec: u64,
    pub pause_remaining_sec: u64,
    pub snooze_remaining_sec: u64,
    pub daily_used_sec: u64,
    pub blacklist_used_sec: u64,
    pub today_violations: u32,
    pub active_violation_id: Option<i64>,
    pub post_violation_active: bool,
    pub daily_limit_alerted: bool,
    pub blacklist_warning_active: bool,
    pub last_blacklist_warn_key: Option<String>,
    pub blacklist_warn_cooldown_sec: u64,
    pub smart_grace_count: u32,
    pub smart_grace_bonus_sec: u64,
    pub smart_grace_reason: String,
    pub cycle_had_violation: bool,
}

impl TrackerEngine {
    pub fn new(
        date_key: String,
        daily_used_sec: u64,
        blacklist_used_sec: u64,
        today_violations: u32,
    ) -> Self {
        Self {
            mode: TrackerMode::Tracking,
            current_date_key: date_key,
            active_app: "CloudTime.exe".to_string(),
            active_title: "CloudTime".to_string(),
            last_trigger_app: "CloudTime.exe".to_string(),
            last_trigger_title: "CloudTime".to_string(),
            active_category: AppCategory::White,
            session_elapsed_sec: 0,
            rest_remaining_sec: 0,
            pause_remaining_sec: 0,
            snooze_remaining_sec: 0,
            daily_used_sec,
            blacklist_used_sec,
            today_violations,
            active_violation_id: None,
            post_violation_active: false,
            daily_limit_alerted: false,
            blacklist_warning_active: false,
            last_blacklist_warn_key: None,
            blacklist_warn_cooldown_sec: 0,
            smart_grace_count: 0,
            smart_grace_bonus_sec: 0,
            smart_grace_reason: String::new(),
            cycle_had_violation: false,
        }
    }

    pub fn reset_for_new_day(&mut self, new_date_key: String) {
        self.current_date_key = new_date_key;
        self.daily_used_sec = 0;
        self.blacklist_used_sec = 0;
        self.today_violations = 0;
        self.session_elapsed_sec = 0;
        self.active_violation_id = None;
        self.post_violation_active = false;
        self.daily_limit_alerted = false;
        self.blacklist_warning_active = false;
        self.last_blacklist_warn_key = None;
        self.blacklist_warn_cooldown_sec = 0;
        self.smart_grace_count = 0;
        self.smart_grace_bonus_sec = 0;
        self.smart_grace_reason.clear();
        self.cycle_had_violation = false;
        if self.mode == TrackerMode::Snoozing {
            self.mode = TrackerMode::Tracking;
            self.snooze_remaining_sec = 0;
        }
    }

    pub fn step_tick(
        &mut self,
        step_sec: u64,
        app_name: &str,
        window_title: &str,
        category: AppCategory,
        idle_seconds: u32,
        settings: &AppSettings,
        current_hhmm: &str,
    ) -> Vec<EngineAction> {
        let mut actions = Vec::new();
        self.active_app = app_name.to_string();
        self.active_title = window_title.to_string();
        self.active_category = category;
        if !app_name.eq_ignore_ascii_case("cloudtime.exe")
            && !matches!(self.mode, TrackerMode::Alerting | TrackerMode::Resting)
            && !self.blacklist_warning_active
        {
            self.last_trigger_app = app_name.to_string();
            self.last_trigger_title = window_title.to_string();
        }

        if !settings.onboarding_completed {
            return actions;
        }

        if current_hhmm >= settings.report_time.as_str()
            && settings.last_report_date != self.current_date_key
        {
            actions.push(EngineAction::ShowEveningReport);
        }

        match self.mode {
            TrackerMode::Paused => {
                if self.pause_remaining_sec <= step_sec {
                    self.pause_remaining_sec = 0;
                    self.mode = TrackerMode::Tracking;
                } else {
                    self.pause_remaining_sec -= step_sec;
                }
                return actions;
            }
            TrackerMode::Resting => {
                if self.rest_remaining_sec <= step_sec {
                    self.rest_remaining_sec = 0;
                    self.session_elapsed_sec = 0;
                    self.smart_grace_count = 0;
                    self.smart_grace_bonus_sec = 0;
                    self.smart_grace_reason.clear();
                    self.cycle_had_violation = false;
                    self.post_violation_active = false;
                    self.active_violation_id = None;
                    self.mode = TrackerMode::Tracking;
                    actions.push(EngineAction::CloseAlertOverlay);
                } else {
                    self.rest_remaining_sec -= step_sec;
                }
                return actions;
            }
            TrackerMode::Alerting => {
                return actions;
            }
            TrackerMode::Idle => {
                if idle_seconds < settings.idle_threshold_sec {
                    self.mode = TrackerMode::Tracking;
                } else {
                    return actions;
                }
            }
            TrackerMode::Tracking | TrackerMode::Snoozing => {
                if idle_seconds >= settings.idle_threshold_sec {
                    self.mode = TrackerMode::Idle;
                    return actions;
                }
            }
        }

        if app_name.eq_ignore_ascii_case("cloudtime.exe") {
            if self.blacklist_warning_active {
                self.blacklist_warning_active = false;
                actions.push(EngineAction::CloseBlacklistWarning);
            }
            return actions;
        }

        self.daily_used_sec += step_sec;
        if category == AppCategory::Black {
            self.blacklist_used_sec += step_sec;
            self.cycle_had_violation = true;
        }
        if !self.blacklist_warning_active {
            self.blacklist_warn_cooldown_sec =
                self.blacklist_warn_cooldown_sec.saturating_sub(step_sec);
        }

        let counts_toward_break = match category {
            AppCategory::White => settings.whitelist_counts_for_break,
            AppCategory::Gray | AppCategory::Black => true,
        };

        if self.mode == TrackerMode::Snoozing {
            if self.snooze_remaining_sec <= step_sec {
                self.snooze_remaining_sec = 0;
                if category != AppCategory::White {
                    self.mode = TrackerMode::Alerting;
                    if self.blacklist_warning_active {
                        self.blacklist_warning_active = false;
                        actions.push(EngineAction::CloseBlacklistWarning);
                    }
                    actions.push(EngineAction::ShowAlertOverlay);
                } else {
                    self.mode = TrackerMode::Tracking;
                }
            } else {
                self.snooze_remaining_sec -= step_sec;
            }
            return actions;
        }

        if counts_toward_break {
            self.session_elapsed_sec += step_sec;
        }

        let session_limit = (settings.session_min as u64).max(1) * 60;
        let effective_session_limit = session_limit + self.smart_grace_bonus_sec;
        let daily_limit = (settings.daily_limit_min as u64).max(1) * 60;

        if self.session_elapsed_sec >= effective_session_limit
            && (!self.daily_limit_alerted && self.daily_used_sec < daily_limit)
            && settings.smart_flow_protection
            && self.smart_grace_count < 2
        {
            if detect_meeting_context(app_name, window_title) {
                self.smart_grace_count += 1;
                self.smart_grace_bonus_sec += 300;
                self.smart_grace_reason = "meeting".to_string();
                return actions;
            }
            if category == AppCategory::White && !self.cycle_had_violation {
                self.smart_grace_count += 1;
                self.smart_grace_bonus_sec += 300;
                self.smart_grace_reason = "deep_flow".to_string();
                return actions;
            }
        }

        if self.session_elapsed_sec >= effective_session_limit
            || (!self.daily_limit_alerted && self.daily_used_sec >= daily_limit)
        {
            if self.daily_used_sec >= daily_limit {
                self.daily_limit_alerted = true;
            }
            self.mode = TrackerMode::Alerting;
            if self.blacklist_warning_active {
                self.blacklist_warning_active = false;
                actions.push(EngineAction::CloseBlacklistWarning);
            }
            actions.push(EngineAction::ShowAlertOverlay);
            return actions;
        }

        if settings.blacklist_warning_enabled && !app_name.eq_ignore_ascii_case("cloudtime.exe") {
            if category == AppCategory::Black {
                let app_key = app_name.to_lowercase();
                if !self.blacklist_warning_active
                    && (self.blacklist_warn_cooldown_sec == 0
                        || self.last_blacklist_warn_key.as_deref() != Some(&app_key))
                {
                    self.blacklist_warning_active = true;
                    self.last_blacklist_warn_key = Some(app_key);
                    self.blacklist_warn_cooldown_sec = 120;
                    actions.push(EngineAction::ShowBlacklistWarning);
                }
            } else if self.blacklist_warning_active {
                self.blacklist_warning_active = false;
                actions.push(EngineAction::CloseBlacklistWarning);
            }
        }

        actions
    }

    pub fn begin_rest(&mut self, rest_min: u32) {
        self.mode = TrackerMode::Resting;
        self.rest_remaining_sec = (rest_min as u64).max(1) * 60;
        self.post_violation_active = false;
        self.active_violation_id = None;
        self.smart_grace_count = 0;
        self.smart_grace_bonus_sec = 0;
        self.smart_grace_reason.clear();
        self.cycle_had_violation = false;
    }

    pub fn end_rest_early(&mut self, violation_id: i64) {
        self.rest_remaining_sec = 0;
        self.session_elapsed_sec = 0;
        self.today_violations += 1;
        self.active_violation_id = Some(violation_id);
        self.post_violation_active = true;
        self.smart_grace_count = 0;
        self.smart_grace_bonus_sec = 0;
        self.smart_grace_reason.clear();
        self.cycle_had_violation = true;
        self.mode = TrackerMode::Tracking;
    }

    pub fn dismiss_with_violation(&mut self, violation_id: i64, snooze_min: u32) {
        self.today_violations += 1;
        self.active_violation_id = Some(violation_id);
        self.post_violation_active = true;
        self.smart_grace_count = 0;
        self.smart_grace_bonus_sec = 0;
        self.smart_grace_reason.clear();
        self.cycle_had_violation = true;
        self.mode = TrackerMode::Snoozing;
        self.snooze_remaining_sec = (snooze_min as u64).max(1) * 60;
    }

    pub fn pause(&mut self, minutes: u32) {
        self.mode = TrackerMode::Paused;
        self.pause_remaining_sec = (minutes as u64).max(1) * 60;
    }

    pub fn resume(&mut self) {
        self.pause_remaining_sec = 0;
        self.mode = TrackerMode::Tracking;
    }

    pub fn to_live_state(&self, settings: &AppSettings) -> LiveState {
        let mascot_mood = match self.mode {
            TrackerMode::Alerting => MascotMood::Alert,
            TrackerMode::Resting => MascotMood::Happy,
            _ if self.today_violations >= 3 || self.active_category == AppCategory::Black => {
                MascotMood::Angry
            }
            _ => MascotMood::Normal,
        };

        LiveState {
            mode: self.mode,
            active_app: self.active_app.clone(),
            active_title: self.active_title.clone(),
            active_category: self.active_category,
            session_elapsed_sec: self.session_elapsed_sec,
            session_limit_sec: (settings.session_min as u64).max(1) * 60 + self.smart_grace_bonus_sec,
            rest_remaining_sec: self.rest_remaining_sec,
            pause_remaining_sec: self.pause_remaining_sec,
            daily_used_sec: self.daily_used_sec,
            daily_limit_sec: (settings.daily_limit_min as u64).max(1) * 60,
            blacklist_used_sec: self.blacklist_used_sec,
            today_violations: self.today_violations,
            mascot_mood,
            custom_dialogue: settings.custom_dialogue.clone(),
            smart_grace_active: self.smart_grace_bonus_sec > 0,
            smart_grace_reason: self.smart_grace_reason.clone(),
            smart_grace_count: self.smart_grace_count,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::AppSettings;

    fn sample_settings() -> AppSettings {
        AppSettings {
            daily_limit_min: 360,
            session_min: 1, // 60 sec
            rest_min: 2,    // 120 sec
            snooze_min: 1,  // 60 sec
            idle_threshold_sec: 180,
            report_time: "22:00".to_string(),
            last_report_date: "".to_string(),
            custom_dialogue: "時間到".to_string(),
            custom_mascot_data_url: None,
            floating_enabled: true,
            floating_behavior: "dodge".to_string(),
            floating_x: 100,
            floating_y: 100,
            whitelist_counts_for_break: true,
            blacklist_warning_enabled: true,
            smart_flow_protection: false,
            onboarding_completed: true,
            locale: "zh-TW".to_string(),
            redact_keywords: vec![],
        }
    }

    #[test]
    fn test_rule_priority_blacklist_over_whitelist() {
        let rules = vec![
            RuleItem {
                id: 1,
                pattern: "chrome.exe".to_string(),
                match_type: "exe".to_string(),
                category: AppCategory::White,
                created_at: 0,
            },
            RuleItem {
                id: 2,
                pattern: "YouTube".to_string(),
                match_type: "title".to_string(),
                category: AppCategory::Black,
                created_at: 0,
            },
        ];
        assert_eq!(
            classify_window("chrome.exe", "YouTube - Google Chrome", &rules),
            AppCategory::Black
        );
        assert_eq!(
            classify_window("chrome.exe", "GitHub Docs", &rules),
            AppCategory::White
        );
        assert_eq!(
            classify_window("notepad.exe", "notes.txt", &rules),
            AppCategory::Gray
        );
    }

    #[test]
    fn test_variable_session_rest_and_violation_dismissal() {
        let settings = sample_settings();
        let mut engine = TrackerEngine::new("2026-12-01".to_string(), 0, 0, 0);

        let actions = engine.step_tick(
            60,
            "chrome.exe",
            "YouTube",
            AppCategory::Black,
            0,
            &settings,
            "20:00",
        );
        assert!(matches!(actions.as_slice(), [EngineAction::ShowAlertOverlay]));
        assert_eq!(engine.mode, TrackerMode::Alerting);

        // Dismiss via ESC/ALT+F4 increments violation & enters Snoozing
        engine.dismiss_with_violation(10, settings.snooze_min);
        assert_eq!(engine.today_violations, 1);
        assert_eq!(engine.mode, TrackerMode::Snoozing);

        // Snooze expires while still on Blacklist -> Alert again
        let actions2 = engine.step_tick(
            60,
            "chrome.exe",
            "YouTube",
            AppCategory::Black,
            0,
            &settings,
            "20:01",
        );
        assert!(matches!(actions2.as_slice(), [EngineAction::ShowAlertOverlay]));

        // Rest restores Tracking without adding violation
        engine.begin_rest(settings.rest_min);
        assert_eq!(engine.mode, TrackerMode::Resting);
        assert_eq!(engine.rest_remaining_sec, 120);
        let actions3 = engine.step_tick(
            120,
            "chrome.exe",
            "YouTube",
            AppCategory::Black,
            0,
            &settings,
            "20:03",
        );
        assert!(matches!(actions3.as_slice(), [EngineAction::CloseAlertOverlay]));
        assert_eq!(engine.mode, TrackerMode::Tracking);
        assert_eq!(engine.today_violations, 1);
    }

    #[test]
    fn test_blacklist_launch_warning_and_cooldown() {
        let mut settings = sample_settings();
        settings.session_min = 45;
        let mut engine = TrackerEngine::new("2026-12-01".to_string(), 0, 0, 0);

        let a1 = engine.step_tick(1, "steam.exe", "Steam", AppCategory::Black, 0, &settings, "20:00");
        assert!(matches!(a1.as_slice(), [EngineAction::ShowBlacklistWarning]));

        // Staying on Steam within cooldown does not re-trigger warning
        let a2 = engine.step_tick(1, "steam.exe", "Steam", AppCategory::Black, 0, &settings, "20:00");
        assert!(a2.is_empty());

        // Switching to whitelist closes warning automatically
        let a3 = engine.step_tick(1, "Code.exe", "main.rs", AppCategory::White, 0, &settings, "20:00");
        assert!(matches!(a3.as_slice(), [EngineAction::CloseBlacklistWarning]));
    }

    #[test]
    fn test_early_exit_during_rest_counts_violation_and_resets() {
        let settings = sample_settings();
        let mut engine = TrackerEngine::new("2026-12-01".to_string(), 0, 0, 0);
        engine.session_elapsed_sec = 60;
        engine.begin_rest(settings.rest_min);
        assert_eq!(engine.mode, TrackerMode::Resting);

        engine.end_rest_early(42);
        assert_eq!(engine.mode, TrackerMode::Tracking);
        assert_eq!(engine.rest_remaining_sec, 0);
        assert_eq!(engine.session_elapsed_sec, 0);
        assert_eq!(engine.today_violations, 1);
        assert!(engine.post_violation_active);
        assert_eq!(engine.active_violation_id, Some(42));

        let next = engine.step_tick(1, "Code.exe", "main.rs", AppCategory::White, 0, &settings, "20:05");
        assert!(next.is_empty());
    }

    #[test]
    fn test_blacklist_title_change_and_dismiss_cooldown_do_not_double_trigger() {
        let mut settings = sample_settings();
        settings.session_min = 45;
        let mut engine = TrackerEngine::new("2026-12-01".to_string(), 0, 0, 0);

        let a1 = engine.step_tick(1, "chrome.exe", "YouTube - Video A", AppCategory::Black, 0, &settings, "20:00");
        assert!(matches!(a1.as_slice(), [EngineAction::ShowBlacklistWarning]));

        // Simulate user dismissing blacklist warning
        engine.blacklist_warning_active = false;
        engine.blacklist_warn_cooldown_sec = 120;

        // Changing window title within the same blacklisted app inside cooldown must not double-trigger
        let a2 = engine.step_tick(1, "chrome.exe", "YouTube - Video B", AppCategory::Black, 0, &settings, "20:00");
        assert!(a2.is_empty());

        // Switching to a different blacklisted exe triggers immediately
        let a3 = engine.step_tick(1, "steam.exe", "Steam", AppCategory::Black, 0, &settings, "20:00");
        assert!(matches!(a3.as_slice(), [EngineAction::ShowBlacklistWarning]));
    }

    #[test]
    fn test_cloudtime_foreground_does_not_accumulate_or_trigger_alert() {
        let mut settings = sample_settings();
        settings.session_min = 1; // 60 sec
        let mut engine = TrackerEngine::new("2026-12-01".to_string(), 0, 0, 0);
        engine.session_elapsed_sec = 59;

        let actions = engine.step_tick(
            5,
            "cloudtime.exe",
            "CloudTime",
            AppCategory::Gray,
            0,
            &settings,
            "20:00",
        );
        assert!(actions.is_empty());
        assert_eq!(engine.session_elapsed_sec, 59);
        assert_eq!(engine.daily_used_sec, 0);
        assert_eq!(engine.mode, TrackerMode::Tracking);
    }

    #[test]
    fn test_smart_flow_and_meeting_protection_defers_max_twice() {
        let mut settings = sample_settings();
        settings.smart_flow_protection = true;
        settings.session_min = 1; // 60 sec
        let mut engine = TrackerEngine::new("2026-12-01".to_string(), 0, 0, 0);

        // 1st threshold reached during deep whitelist work -> defer +300s
        let a1 = engine.step_tick(60, "Code.exe", "main.rs", AppCategory::White, 0, &settings, "14:00");
        assert!(a1.is_empty());
        assert_eq!(engine.smart_grace_count, 1);
        assert_eq!(engine.smart_grace_bonus_sec, 300);
        assert_eq!(engine.smart_grace_reason, "deep_flow");

        // 2nd threshold reached during Zoom meeting -> defer another +300s
        let a2 = engine.step_tick(300, "Zoom.exe", "Sprint Sync", AppCategory::Gray, 0, &settings, "14:05");
        assert!(a2.is_empty());
        assert_eq!(engine.smart_grace_count, 2);
        assert_eq!(engine.smart_grace_bonus_sec, 600);
        assert_eq!(engine.smart_grace_reason, "meeting");

        // 3rd threshold reached -> max cap hit, now shows alert overlay
        let a3 = engine.step_tick(300, "Code.exe", "main.rs", AppCategory::White, 0, &settings, "14:10");
        assert!(matches!(a3.as_slice(), [EngineAction::ShowAlertOverlay]));
        assert_eq!(engine.mode, TrackerMode::Alerting);
    }

    #[test]
    fn test_detect_meeting_context_supports_discord_voice() {
        assert!(detect_meeting_context("Discord.exe", "#dev-lobby - Discord"));
        assert!(detect_meeting_context("chrome.exe", "Discord | Voice Channel"));
        assert!(!detect_meeting_context("chrome.exe", "GitHub Pull Requests"));
    }

    #[test]
    fn test_white_exe_protects_against_black_title_false_positives() {
        let rules = vec![
            RuleItem {
                id: 1,
                pattern: "Code.exe".to_string(),
                match_type: "exe".to_string(),
                category: AppCategory::White,
                created_at: 0,
            },
            RuleItem {
                id: 2,
                pattern: "youtube".to_string(),
                match_type: "title".to_string(),
                category: AppCategory::Black,
                created_at: 0,
            },
            RuleItem {
                id: 3,
                pattern: "steam.exe".to_string(),
                match_type: "exe".to_string(),
                category: AppCategory::Black,
                created_at: 0,
            },
        ];

        // Code.exe editing youtube_api.ts stays White instead of false-positive Blacklist
        assert_eq!(
            classify_window("Code.exe", "youtube_api.ts - Visual Studio Code", &rules),
            AppCategory::White
        );
        // Browsers on YouTube still hit Blacklist title rule
        assert_eq!(
            classify_window("chrome.exe", "YouTube - Music", &rules),
            AppCategory::Black
        );
        // Explicit blacklisted exe always hits Blacklist
        assert_eq!(
            classify_window("steam.exe", "Library", &rules),
            AppCategory::Black
        );
    }
}
