use crate::models::{
    AppCategory, AppSettings, AppUsageRow, DailyTrendRow, DeepAnalytics, DrilldownItem,
    EveningReport, HourlyBucket, OverviewStats, RadarScores, RuleImportSummary, RuleItem,
    SettingsPatch, SmartInsights, TodoItem, ViolationInsights, WindowUsageRow,
};
use crate::state::PendingActivityTick;
use chrono::{Datelike, Duration, Local, NaiveDate, TimeZone};
use rusqlite::{params, Connection, OptionalExtension};
use std::collections::{BTreeMap, HashMap};
use std::path::Path;

pub const DEFAULT_REDACT_KEYWORDS: &[&str] = &[
    "1password",
    "bitwarden",
    "keepass",
    "lastpass",
    "inprivate",
    "incognito",
    "無痕",
    "私密瀏覽",
    "網路銀行",
    "bank",
];

pub struct Database {
    conn: Connection,
}

impl Database {
    pub fn open(path: &Path) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let conn = Connection::open(path).map_err(|e| e.to_string())?;
        conn.pragma_update(None, "journal_mode", "WAL")
            .map_err(|e| e.to_string())?;
        conn.pragma_update(None, "foreign_keys", "ON")
            .map_err(|e| e.to_string())?;
        let db = Self { conn };
        db.migrate()?;
        db.seed_defaults()?;
        Ok(db)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> Result<Self, String> {
        let conn = Connection::open_in_memory().map_err(|e| e.to_string())?;
        let db = Self { conn };
        db.migrate()?;
        db.seed_defaults()?;
        Ok(db)
    }

    fn migrate(&self) -> Result<(), String> {
        self.conn
            .execute_batch(
                "
                CREATE TABLE IF NOT EXISTS activity_intervals (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    date_key TEXT NOT NULL,
                    app_name TEXT NOT NULL,
                    window_title TEXT NOT NULL,
                    category TEXT NOT NULL,
                    started_at INTEGER NOT NULL,
                    ended_at INTEGER NOT NULL,
                    duration_sec INTEGER NOT NULL,
                    is_post_violation INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS idx_intervals_date ON activity_intervals(date_key, started_at);
                CREATE INDEX IF NOT EXISTS idx_intervals_app ON activity_intervals(date_key, app_name);

                CREATE TABLE IF NOT EXISTS rules (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    pattern TEXT NOT NULL,
                    match_type TEXT NOT NULL,
                    category TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    UNIQUE(pattern, match_type)
                );

                CREATE TABLE IF NOT EXISTS violations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    date_key TEXT NOT NULL,
                    occurred_at INTEGER NOT NULL,
                    trigger_app TEXT NOT NULL,
                    trigger_title TEXT NOT NULL,
                    dismiss_method TEXT NOT NULL,
                    extra_used_sec INTEGER NOT NULL DEFAULT 0
                );
                CREATE INDEX IF NOT EXISTS idx_violations_date ON violations(date_key, occurred_at);

                CREATE TABLE IF NOT EXISTS todos (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    content TEXT NOT NULL,
                    created_at INTEGER NOT NULL,
                    completed_at INTEGER,
                    source TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                ",
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    fn seed_defaults(&self) -> Result<(), String> {
        let env_report_time = std::env::var("CLOUDTIME_DEFAULT_REPORT_TIME")
            .ok()
            .filter(|v| is_valid_hhmm(v.trim()))
            .map(|v| v.trim().to_string())
            .unwrap_or_else(|| "22:00".to_string());

        let defaults: &[(&str, &str)] = &[
            ("daily_limit_min", "360"),
            ("session_min", "45"),
            ("rest_min", "5"),
            ("snooze_min", "5"),
            ("idle_threshold_sec", "180"),
            ("report_time", &env_report_time),
            ("last_report_date", ""),
            ("custom_dialogue", "時間到囉！起來喝水吧～"),
            ("custom_mascot_data_url", ""),
            ("floating_enabled", "true"),
            ("floating_behavior", "passthrough"),
            ("floating_x", "1220"),
            ("floating_y", "640"),
            ("whitelist_counts_for_break", "true"),
            ("blacklist_warning_enabled", "true"),
            ("smart_flow_protection", "true"),
            ("onboarding_completed", "false"),
            ("locale", "zh-TW"),
            (
                "redact_keywords",
                &serde_json::to_string(&DEFAULT_REDACT_KEYWORDS).unwrap_or_default(),
            ),
        ];

        for (k, v) in defaults {
            self.conn
                .execute(
                    "INSERT OR IGNORE INTO settings (key, value) VALUES (?1, ?2)",
                    params![k, v],
                )
                .map_err(|e| e.to_string())?;
        }

        let v2_migrated: Option<String> = self
            .conn
            .query_row(
                "SELECT value FROM settings WHERE key = 'floating_behavior_passthrough_v1'",
                [],
                |r| r.get(0),
            )
            .ok();
        if v2_migrated.is_none() {
            let _ = self.conn.execute(
                "UPDATE settings SET value = 'passthrough' WHERE key = 'floating_behavior' AND value = 'dodge'",
                [],
            );
            let _ = self.conn.execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES ('floating_behavior_passthrough_v1', '1')",
                [],
            );
        }

        let rule_count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM rules", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;

        if rule_count == 0 {
            let now = Local::now().timestamp();
            let seed_rules: &[(&str, &str, &str)] = &[
                ("Code.exe", "exe", "white"),
                ("Figma.exe", "exe", "white"),
                ("Notion.exe", "exe", "white"),
                ("GitHub", "title", "white"),
                ("YouTube", "title", "black"),
                ("steam.exe", "exe", "black"),
                ("Twitch", "title", "black"),
            ];
            for (pattern, match_type, category) in seed_rules {
                self.conn
                    .execute(
                        "INSERT OR IGNORE INTO rules (pattern, match_type, category, created_at) VALUES (?1, ?2, ?3, ?4)",
                        params![pattern, match_type, category, now],
                    )
                    .map_err(|e| e.to_string())?;
            }
        }
        Ok(())
    }

    pub fn get_setting(&self, key: &str) -> Result<Option<String>, String> {
        self.conn
            .query_row(
                "SELECT value FROM settings WHERE key = ?1",
                params![key],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), String> {
        self.conn
            .execute(
                "INSERT INTO settings (key, value) VALUES (?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                params![key, value],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_settings(&self) -> Result<AppSettings, String> {
        let mut map = HashMap::new();
        let mut stmt = self
            .conn
            .prepare("SELECT key, value FROM settings")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(|e| e.to_string())?;
        for row in rows {
            let (k, v) = row.map_err(|e| e.to_string())?;
            map.insert(k, v);
        }

        let parse_u32 = |k: &str, d: u32| -> u32 {
            map.get(k).and_then(|v| v.parse::<u32>().ok()).unwrap_or(d)
        };
        let parse_i32 = |k: &str, d: i32| -> i32 {
            map.get(k).and_then(|v| v.parse::<i32>().ok()).unwrap_or(d)
        };
        let parse_bool = |k: &str, d: bool| -> bool {
            map.get(k).map(|v| v == "true").unwrap_or(d)
        };

        let redact_keywords = map
            .get("redact_keywords")
            .and_then(|v| serde_json::from_str::<Vec<String>>(v).ok())
            .unwrap_or_else(|| DEFAULT_REDACT_KEYWORDS.iter().map(|s| s.to_string()).collect());

        let custom_mascot_data_url = map
            .get("custom_mascot_data_url")
            .filter(|v| !v.is_empty())
            .cloned();

        Ok(AppSettings {
            daily_limit_min: parse_u32("daily_limit_min", 360),
            session_min: parse_u32("session_min", 45),
            rest_min: parse_u32("rest_min", 5),
            snooze_min: parse_u32("snooze_min", 5),
            idle_threshold_sec: parse_u32("idle_threshold_sec", 180),
            report_time: map
                .get("report_time")
                .cloned()
                .unwrap_or_else(|| "22:00".to_string()),
            last_report_date: map.get("last_report_date").cloned().unwrap_or_default(),
            custom_dialogue: map
                .get("custom_dialogue")
                .cloned()
                .unwrap_or_else(|| "時間到囉！起來喝水吧～".to_string()),
            custom_mascot_data_url,
            floating_enabled: parse_bool("floating_enabled", true),
            floating_behavior: match map.get("floating_behavior").map(|s| s.as_str()) {
                Some("dodge") => "dodge".to_string(),
                Some("fixed") => "fixed".to_string(),
                _ => "passthrough".to_string(),
            },
            floating_x: parse_i32("floating_x", 1220),
            floating_y: parse_i32("floating_y", 640),
            whitelist_counts_for_break: parse_bool("whitelist_counts_for_break", true),
            blacklist_warning_enabled: parse_bool("blacklist_warning_enabled", true),
            smart_flow_protection: parse_bool("smart_flow_protection", true),
            onboarding_completed: parse_bool("onboarding_completed", false),
            locale: match map.get("locale").map(|s| s.as_str()) {
                Some("en") => "en".to_string(),
                _ => "zh-TW".to_string(),
            },
            redact_keywords,
        })
    }

    pub fn update_settings(&self, patch: &SettingsPatch) -> Result<AppSettings, String> {
        if let Some(v) = patch.daily_limit_min {
            let clamped = v.clamp(15, 1440);
            self.set_setting("daily_limit_min", &clamped.to_string())?;
        }
        if let Some(v) = patch.session_min {
            let clamped = v.clamp(5, 180);
            self.set_setting("session_min", &clamped.to_string())?;
        }
        if let Some(v) = patch.rest_min {
            let clamped = v.clamp(1, 60);
            self.set_setting("rest_min", &clamped.to_string())?;
        }
        if let Some(v) = patch.snooze_min {
            let clamped = v.clamp(1, 60);
            self.set_setting("snooze_min", &clamped.to_string())?;
        }
        if let Some(v) = patch.idle_threshold_sec {
            let clamped = v.clamp(30, 1800);
            self.set_setting("idle_threshold_sec", &clamped.to_string())?;
        }
        if let Some(ref rt) = patch.report_time {
            if is_valid_hhmm(rt) {
                self.set_setting("report_time", rt)?;
            } else {
                return Err("時間格式錯誤，請使用 HH:MM".to_string());
            }
        }
        if let Some(ref dlg) = patch.custom_dialogue {
            let trimmed: String = dlg.trim().chars().take(120).collect();
            if !trimmed.is_empty() {
                self.set_setting("custom_dialogue", &trimmed)?;
            }
        }
        if let Some(v) = patch.floating_enabled {
            self.set_setting("floating_enabled", if v { "true" } else { "false" })?;
        }
        if let Some(ref b) = patch.floating_behavior {
            let clean = match b.as_str() {
                "dodge" => "dodge",
                "passthrough" => "passthrough",
                "fixed" => "fixed",
                _ => return Err("不支援的懸浮行為 / Unsupported floating behavior".to_string()),
            };
            self.set_setting("floating_behavior", clean)?;
        }
        if let Some(x) = patch.floating_x {
            self.set_setting("floating_x", &x.clamp(-3840, 7680).to_string())?;
        }
        if let Some(y) = patch.floating_y {
            self.set_setting("floating_y", &y.clamp(-2160, 4320).to_string())?;
        }
        if let Some(v) = patch.whitelist_counts_for_break {
            self.set_setting("whitelist_counts_for_break", if v { "true" } else { "false" })?;
        }
        if let Some(v) = patch.blacklist_warning_enabled {
            self.set_setting("blacklist_warning_enabled", if v { "true" } else { "false" })?;
        }
        if let Some(v) = patch.smart_flow_protection {
            self.set_setting("smart_flow_protection", if v { "true" } else { "false" })?;
        }
        if let Some(v) = patch.onboarding_completed {
            self.set_setting("onboarding_completed", if v { "true" } else { "false" })?;
        }
        if let Some(ref loc) = patch.locale {
            let clean = match loc.as_str() {
                "en" => "en",
                "zh-TW" => "zh-TW",
                _ => return Err("不支援的語系設定 / Unsupported locale".to_string()),
            };
            self.set_setting("locale", clean)?;
            if patch.custom_dialogue.is_none() {
                if let Ok(Some(cur_dlg)) = self.get_setting("custom_dialogue") {
                    if clean == "en" && cur_dlg == "時間到囉！起來喝水吧～" {
                        self.set_setting("custom_dialogue", "Time for a break! Stretch and hydrate.")?;
                    } else if clean == "zh-TW" && cur_dlg == "Time for a break! Stretch and hydrate." {
                        self.set_setting("custom_dialogue", "時間到囉！起來喝水吧～")?;
                    }
                }
            }
        }
        if let Some(ref kws) = patch.redact_keywords {
            let sanitized: Vec<String> = kws
                .iter()
                .map(|s| s.trim().to_lowercase())
                .filter(|s| !s.is_empty() && s.chars().count() <= 40)
                .take(50)
                .collect();
            let json = serde_json::to_string(&sanitized).map_err(|e| e.to_string())?;
            self.set_setting("redact_keywords", &json)?;
        }
        self.get_settings()
    }

    pub fn record_activity_tick(
        &self,
        date_key: &str,
        app_name: &str,
        window_title: &str,
        category: AppCategory,
        ts: i64,
        step_sec: i64,
        is_post_violation: bool,
    ) -> Result<(), String> {
        let last: Option<(i64, String, String, String, String, i64, i64)> = self
            .conn
            .query_row(
                "SELECT id, date_key, app_name, window_title, category, ended_at, is_post_violation
                 FROM activity_intervals
                 ORDER BY id DESC LIMIT 1",
                [],
                |r| {
                    Ok((
                        r.get(0)?,
                        r.get(1)?,
                        r.get(2)?,
                        r.get(3)?,
                        r.get(4)?,
                        r.get(5)?,
                        r.get(6)?,
                    ))
                },
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let post_flag = if is_post_violation { 1 } else { 0 };
        if let Some((id, l_date, l_app, l_title, l_cat, l_end, l_post)) = last {
            if l_date == date_key
                && l_app == app_name
                && l_title == window_title
                && l_cat == category.as_str()
                && l_post == post_flag
                && (ts - l_end).abs() <= (step_sec + 4)
            {
                self.conn
                    .execute(
                        "UPDATE activity_intervals
                         SET ended_at = ?1, duration_sec = duration_sec + ?2
                         WHERE id = ?3",
                        params![ts, step_sec, id],
                    )
                    .map_err(|e| e.to_string())?;
                return Ok(());
            }
        }

        self.conn
            .execute(
                "INSERT INTO activity_intervals
                 (date_key, app_name, window_title, category, started_at, ended_at, duration_sec, is_post_violation)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    date_key,
                    app_name,
                    window_title,
                    category.as_str(),
                    ts - step_sec,
                    ts,
                    step_sec,
                    post_flag
                ],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    /// Commits a batch of coalesced activity ticks in a single SQLite transaction.
    pub fn flush_activity_batch(&self, ticks: &[PendingActivityTick]) -> Result<(), String> {
        if ticks.is_empty() {
            return Ok(());
        }
        self.conn
            .execute_batch("BEGIN IMMEDIATE;")
            .map_err(|e| e.to_string())?;
        let res = (|| -> Result<(), String> {
            for t in ticks {
                self.record_activity_tick(
                    &t.date_key,
                    &t.app_name,
                    &t.window_title,
                    t.category,
                    t.ts,
                    t.step_sec,
                    t.is_post_violation,
                )?;
                if t.is_post_violation {
                    if let Some(vid) = t.active_violation_id {
                        if t.step_sec > 0 {
                            self.add_extra_sec_to_violation(vid, t.step_sec as u64)?;
                        }
                    }
                }
            }
            Ok(())
        })();
        match res {
            Ok(()) => self
                .conn
                .execute_batch("COMMIT;")
                .map_err(|e| e.to_string()),
            Err(err) => {
                let _ = self.conn.execute_batch("ROLLBACK;");
                Err(err)
            }
        }
    }

    pub fn prune_old_activity(&self, keep_days: i64) -> Result<usize, String> {
        let cutoff = (Local::now() - Duration::days(keep_days.max(30)))
            .format("%Y-%m-%d")
            .to_string();
        let removed_intervals = self
            .conn
            .execute(
                "DELETE FROM activity_intervals WHERE date_key < ?1",
                params![cutoff],
            )
            .map_err(|e| e.to_string())?;
        let removed_violations = self
            .conn
            .execute(
                "DELETE FROM violations WHERE date_key < ?1",
                params![cutoff],
            )
            .map_err(|e| e.to_string())?;
        Ok(removed_intervals + removed_violations)
    }

    pub fn list_rules(&self) -> Result<Vec<RuleItem>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT id, pattern, match_type, category, created_at
                 FROM rules ORDER BY category ASC, id DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| {
                Ok(RuleItem {
                    id: r.get(0)?,
                    pattern: r.get(1)?,
                    match_type: r.get(2)?,
                    category: AppCategory::from_str(&r.get::<_, String>(3)?),
                    created_at: r.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut list = Vec::new();
        for row in rows {
            list.push(row.map_err(|e| e.to_string())?);
        }
        Ok(list)
    }

    pub fn add_rule(
        &self,
        pattern: &str,
        match_type: &str,
        category: AppCategory,
    ) -> Result<RuleItem, String> {
        let clean_pat: String = pattern.trim().chars().take(80).collect();
        if clean_pat.is_empty() {
            return Err("規則關鍵字不可為空".to_string());
        }
        let clean_type = match match_type {
            "exe" | "title" => match_type,
            _ => return Err("match_type 必須為 exe 或 title".to_string()),
        };
        let now = Local::now().timestamp();
        self.conn
            .execute(
                "INSERT INTO rules (pattern, match_type, category, created_at)
                 VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(pattern, match_type) DO UPDATE SET category = excluded.category",
                params![clean_pat, clean_type, category.as_str(), now],
            )
            .map_err(|e| e.to_string())?;

        self.conn
            .query_row(
                "SELECT id, pattern, match_type, category, created_at
                 FROM rules WHERE pattern = ?1 AND match_type = ?2",
                params![clean_pat, clean_type],
                |r| {
                    Ok(RuleItem {
                        id: r.get(0)?,
                        pattern: r.get(1)?,
                        match_type: r.get(2)?,
                        category: AppCategory::from_str(&r.get::<_, String>(3)?),
                        created_at: r.get(4)?,
                    })
                },
            )
            .map_err(|e| e.to_string())
    }

    pub fn delete_rule(&self, id: i64) -> Result<(), String> {
        self.conn
            .execute("DELETE FROM rules WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn export_rules_json(&self) -> Result<String, String> {
        let rules = self.list_rules()?;
        let items: Vec<serde_json::Value> = rules
            .into_iter()
            .map(|r| {
                serde_json::json!({
                    "pattern": r.pattern,
                    "match_type": r.match_type,
                    "category": r.category.as_str(),
                })
            })
            .collect();
        let payload = serde_json::json!({
            "app": "CloudTime",
            "schema_version": 1,
            "exported_at": Local::now().to_rfc3339(),
            "rules": items,
        });
        serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())
    }

    pub fn import_rules_json(&self, raw_json: &str) -> Result<RuleImportSummary, String> {
        #[derive(serde::Deserialize)]
        struct IncomingRule {
            pattern: String,
            match_type: String,
            category: String,
        }
        #[derive(serde::Deserialize)]
        struct RulesEnvelope {
            rules: Vec<IncomingRule>,
        }

        let entries: Vec<IncomingRule> = if let Ok(env) = serde_json::from_str::<RulesEnvelope>(raw_json) {
            env.rules
        } else if let Ok(arr) = serde_json::from_str::<Vec<IncomingRule>>(raw_json) {
            arr
        } else {
            return Err("規則 JSON 格式錯誤，請確認包含 rules 陣列".to_string());
        };

        let existing = self.list_rules()?;
        let mut seen: std::collections::HashSet<(String, String)> = existing
            .into_iter()
            .map(|r| (r.pattern.trim().to_lowercase(), r.match_type))
            .collect();

        let mut imported = 0usize;
        let mut skipped = 0usize;

        for entry in entries.into_iter().take(200) {
            let clean_pat: String = entry.pattern.trim().chars().take(80).collect();
            let clean_type = entry.match_type.trim().to_lowercase();
            let cat = match entry.category.trim().to_lowercase().as_str() {
                "white" => AppCategory::White,
                "black" => AppCategory::Black,
                _ => {
                    skipped += 1;
                    continue;
                }
            };
            if clean_pat.is_empty() || (clean_type != "exe" && clean_type != "title") {
                skipped += 1;
                continue;
            }
            let key = (clean_pat.to_lowercase(), clean_type.clone());
            if seen.contains(&key) {
                skipped += 1;
                continue;
            }
            self.add_rule(&clean_pat, &clean_type, cat)?;
            seen.insert(key);
            imported += 1;
        }

        Ok(RuleImportSummary { imported, skipped })
    }

    pub fn record_violation(
        &self,
        date_key: &str,
        occurred_at: i64,
        trigger_app: &str,
        trigger_title: &str,
        dismiss_method: &str,
    ) -> Result<i64, String> {
        self.conn
            .execute(
                "INSERT INTO violations (date_key, occurred_at, trigger_app, trigger_title, dismiss_method, extra_used_sec)
                 VALUES (?1, ?2, ?3, ?4, ?5, 0)",
                params![
                    date_key,
                    occurred_at,
                    trigger_app,
                    trigger_title,
                    dismiss_method
                ],
            )
            .map_err(|e| e.to_string())?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn add_extra_sec_to_violation(&self, violation_id: i64, sec: u64) -> Result<(), String> {
        self.conn
            .execute(
                "UPDATE violations SET extra_used_sec = extra_used_sec + ?1 WHERE id = ?2",
                params![sec as i64, violation_id],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn count_violations_for_date(&self, date_key: &str) -> Result<u32, String> {
        let cnt: i64 = self
            .conn
            .query_row(
                "SELECT COUNT(*) FROM violations WHERE date_key = ?1",
                params![date_key],
                |r| r.get(0),
            )
            .map_err(|e| e.to_string())?;
        Ok(cnt.max(0) as u32)
    }

    pub fn get_daily_used_sec(&self, date_key: &str, include_white: bool) -> Result<u64, String> {
        let sql = if include_white {
            "SELECT COALESCE(SUM(duration_sec), 0) FROM activity_intervals WHERE date_key = ?1"
        } else {
            "SELECT COALESCE(SUM(duration_sec), 0) FROM activity_intervals WHERE date_key = ?1 AND category != 'white'"
        };
        let total: i64 = self
            .conn
            .query_row(sql, params![date_key], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        Ok(total.max(0) as u64)
    }

    pub fn get_daily_blacklist_sec(&self, date_key: &str) -> Result<u64, String> {
        let total: i64 = self
            .conn
            .query_row(
                "SELECT COALESCE(SUM(duration_sec), 0) FROM activity_intervals WHERE date_key = ?1 AND category = 'black'",
                params![date_key],
                |r| r.get(0),
            )
            .map_err(|e| e.to_string())?;
        Ok(total.max(0) as u64)
    }

    pub fn list_todos(&self, include_completed: bool) -> Result<Vec<TodoItem>, String> {
        let sql = if include_completed {
            "SELECT id, content, created_at, completed_at, source FROM todos ORDER BY completed_at IS NOT NULL, id DESC"
        } else {
            "SELECT id, content, created_at, completed_at, source FROM todos WHERE completed_at IS NULL ORDER BY id DESC"
        };
        let mut stmt = self.conn.prepare(sql).map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |r| {
                Ok(TodoItem {
                    id: r.get(0)?,
                    content: r.get(1)?,
                    created_at: r.get(2)?,
                    completed_at: r.get(3)?,
                    source: r.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut out = Vec::new();
        for row in rows {
            out.push(row.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn add_todo(&self, content: &str, source: &str) -> Result<TodoItem, String> {
        let clean: String = content.trim().chars().take(160).collect();
        if clean.is_empty() {
            return Err("待辦小記不可為空白".to_string());
        }
        let clean_source = if source == "lock_screen" {
            "lock_screen"
        } else {
            "manual"
        };
        let now = Local::now().timestamp();
        self.conn
            .execute(
                "INSERT INTO todos (content, created_at, completed_at, source) VALUES (?1, ?2, NULL, ?3)",
                params![clean, now, clean_source],
            )
            .map_err(|e| e.to_string())?;
        let id = self.conn.last_insert_rowid();
        Ok(TodoItem {
            id,
            content: clean,
            created_at: now,
            completed_at: None,
            source: clean_source.to_string(),
        })
    }

    pub fn toggle_todo(&self, id: i64) -> Result<TodoItem, String> {
        let current: Option<i64> = self
            .conn
            .query_row(
                "SELECT completed_at FROM todos WHERE id = ?1",
                params![id],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?
            .flatten();

        let new_completed = if current.is_some() {
            None
        } else {
            Some(Local::now().timestamp())
        };

        self.conn
            .execute(
                "UPDATE todos SET completed_at = ?1 WHERE id = ?2",
                params![new_completed, id],
            )
            .map_err(|e| e.to_string())?;

        self.conn
            .query_row(
                "SELECT id, content, created_at, completed_at, source FROM todos WHERE id = ?1",
                params![id],
                |r| {
                    Ok(TodoItem {
                        id: r.get(0)?,
                        content: r.get(1)?,
                        created_at: r.get(2)?,
                        completed_at: r.get(3)?,
                        source: r.get(4)?,
                    })
                },
            )
            .map_err(|e| e.to_string())
    }

    pub fn delete_todo(&self, id: i64) -> Result<(), String> {
        self.conn
            .execute("DELETE FROM todos WHERE id = ?1", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn clear_history(&self) -> Result<(), String> {
        self.conn
            .execute_batch(
                "
                DELETE FROM activity_intervals;
                DELETE FROM violations;
                DELETE FROM todos;
                ",
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn get_overview_stats(&self, date_key: &str) -> Result<OverviewStats, String> {
        let settings = self.get_settings()?;
        let mut hourly: Vec<HourlyBucket> = (0..24)
            .map(|h| HourlyBucket {
                hour: h,
                white_sec: 0,
                gray_sec: 0,
                black_sec: 0,
            })
            .collect();

        let mut white_sec: u64 = 0;
        let mut gray_sec: u64 = 0;
        let mut black_sec: u64 = 0;
        let mut app_totals: HashMap<String, (u64, u64, u64)> = HashMap::new();
        let mut window_totals: HashMap<(String, String), (u64, u64, u64)> = HashMap::new();
        let mut interval_count: u64 = 0;
        let mut pulse_bars: Vec<(String, u8)> = Vec::new();

        let mut stmt = self
            .conn
            .prepare(
                "SELECT app_name, window_title, category, started_at, duration_sec
                 FROM activity_intervals
                 WHERE date_key = ?1 AND LOWER(app_name) != 'cloudtime.exe'
                 ORDER BY started_at ASC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![date_key], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, i64>(3)?,
                    r.get::<_, i64>(4)?,
                ))
            })
            .map_err(|e| e.to_string())?;

        let mut recent_intervals: Vec<(String, u64)> = Vec::new();

        for row in rows {
            let (app, title, cat_str, started_at, dur_i64) = row.map_err(|e| e.to_string())?;
            let dur = dur_i64.max(0) as u64;
            let cat = AppCategory::from_str(&cat_str);
            interval_count += 1;

            match cat {
                AppCategory::White => white_sec += dur,
                AppCategory::Gray => gray_sec += dur,
                AppCategory::Black => black_sec += dur,
            }

            let entry = app_totals.entry(app.clone()).or_insert((0, 0, 0));
            match cat {
                AppCategory::White => entry.0 += dur,
                AppCategory::Gray => entry.1 += dur,
                AppCategory::Black => entry.2 += dur,
            }

            let win_entry = window_totals.entry((app, title)).or_insert((0, 0, 0));
            match cat {
                AppCategory::White => win_entry.0 += dur,
                AppCategory::Gray => win_entry.1 += dur,
                AppCategory::Black => win_entry.2 += dur,
            }

            let hr = local_hour_from_ts(started_at) as usize;
            if hr < 24 {
                match cat {
                    AppCategory::White => hourly[hr].white_sec += dur,
                    AppCategory::Gray => hourly[hr].gray_sec += dur,
                    AppCategory::Black => hourly[hr].black_sec += dur,
                }
            }

            let color = match cat {
                AppCategory::White => "#2DD4BF",
                AppCategory::Gray => "#637BFF",
                AppCategory::Black => "#FB7185",
            }
            .to_string();
            recent_intervals.push((color, dur));
        }

        let total_sec = white_sec + gray_sec + black_sec;
        let max_recent = recent_intervals
            .iter()
            .rev()
            .take(16)
            .map(|(_, d)| *d)
            .max()
            .unwrap_or(1)
            .max(1);
        for (c, d) in recent_intervals.into_iter().rev().take(16).collect::<Vec<_>>().into_iter().rev() {
            let pct = (((d as f64 / max_recent as f64) * 75.0) + 25.0).round() as u8;
            pulse_bars.push((c, pct.min(100)));
        }
        while pulse_bars.len() < 16 {
            pulse_bars.insert(0, ("#334155".to_string(), 20));
        }

        let mut all_apps: Vec<AppUsageRow> = app_totals
            .into_iter()
            .map(|(app_name, (w, g, b))| {
                let duration_sec = w + g + b;
                AppUsageRow {
                    app_name,
                    category: dominant_category(w, g, b),
                    duration_sec,
                    percentage: if total_sec > 0 {
                        (duration_sec as f64 / total_sec as f64) * 100.0
                    } else {
                        0.0
                    },
                }
            })
            .collect();
        all_apps.sort_by(|a, b| b.duration_sec.cmp(&a.duration_sec));
        all_apps.truncate(40);
        let top_apps: Vec<AppUsageRow> = all_apps.iter().take(6).cloned().collect();

        let mut top_windows: Vec<WindowUsageRow> = window_totals
            .into_iter()
            .map(|((app_name, window_title), (w, g, b))| {
                let duration_sec = w + g + b;
                WindowUsageRow {
                    app_name,
                    window_title,
                    category: dominant_category(w, g, b),
                    duration_sec,
                    percentage: if total_sec > 0 {
                        (duration_sec as f64 / total_sec as f64) * 100.0
                    } else {
                        0.0
                    },
                }
            })
            .collect();
        top_windows.sort_by(|a, b| b.duration_sec.cmp(&a.duration_sec));
        top_windows.truncate(40);

        let violations = self.count_violations_for_date(date_key)?;
        let violation_hourly = self.get_violation_hourly_24(date_key)?;

        let hours_active = (total_sec as f64 / 3600.0).max(0.25);
        let switches_per_hour = if total_sec == 0 {
            0.0
        } else {
            (interval_count as f64 / hours_active * 10.0).round() / 10.0
        };

        let focus_quality_pct = compute_focus_quality(white_sec, gray_sec, black_sec, violations);
        let limit_sec = (settings.daily_limit_min as u64 * 60).max(1);
        let goal_progress_pct = ((total_sec as f64 / limit_sec as f64) * 100.0)
            .round()
            .min(100.0) as u8;

        let radar = compute_radar(
            focus_quality_pct,
            switches_per_hour,
            goal_progress_pct,
            violations,
            &hourly,
        );

        Ok(OverviewStats {
            date_key: date_key.to_string(),
            total_sec,
            white_sec,
            gray_sec,
            black_sec,
            focus_quality_pct,
            switches_per_hour,
            goal_progress_pct,
            hourly,
            top_apps,
            all_apps,
            top_windows,
            radar,
            violation_hourly,
            pulse_bars,
        })
    }

    fn get_violation_hourly_24(&self, date_key: &str) -> Result<Vec<u32>, String> {
        let mut buckets = vec![0u32; 24];
        let mut stmt = self
            .conn
            .prepare("SELECT occurred_at FROM violations WHERE date_key = ?1")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![date_key], |r| r.get::<_, i64>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            let ts = row.map_err(|e| e.to_string())?;
            let hr = local_hour_from_ts(ts) as usize;
            if hr < 24 {
                buckets[hr] += 1;
            }
        }
        Ok(buckets)
    }

    pub fn get_deep_analytics(&self, range_days: u32) -> Result<DeepAnalytics, String> {
        let days = range_days.clamp(7, 30);
        let today = Local::now().date_naive();

        let mut trend = Vec::new();
        let mut app_totals: HashMap<String, (AppCategory, u64)> = HashMap::new();
        let mut heatmap = vec![vec![0u8; 24]; 7];
        let mut heat_white = vec![vec![0u64; 24]; 7];
        let mut heat_black = vec![vec![0u64; 24]; 7];

        let start_date = today - Duration::days((days as i64) - 1);
        let start_key = start_date.format("%Y-%m-%d").to_string();

        let mut by_date: BTreeMap<String, (u64, u64, u64)> = BTreeMap::new();
        for i in 0..days {
            let d = start_date + Duration::days(i as i64);
            by_date.insert(d.format("%Y-%m-%d").to_string(), (0, 0, 0));
        }

        let mut stmt = self
            .conn
            .prepare(
                "SELECT date_key, app_name, category, started_at, duration_sec
                 FROM activity_intervals
                 WHERE date_key >= ?1 AND LOWER(app_name) != 'cloudtime.exe'",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![start_key], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, i64>(3)?,
                    r.get::<_, i64>(4)?,
                ))
            })
            .map_err(|e| e.to_string())?;

        for row in rows {
            let (dk, app, cat_s, started_at, dur_i64) = row.map_err(|e| e.to_string())?;
            let dur = dur_i64.max(0) as u64;
            let cat = AppCategory::from_str(&cat_s);

            if let Some(day_acc) = by_date.get_mut(&dk) {
                match cat {
                    AppCategory::White => day_acc.0 += dur,
                    AppCategory::Gray => day_acc.1 += dur,
                    AppCategory::Black => day_acc.2 += dur,
                }
            }

            let entry = app_totals.entry(app).or_insert((cat, 0));
            entry.1 += dur;
            if cat == AppCategory::Black {
                entry.0 = AppCategory::Black;
            }

            if let Ok(nd) = NaiveDate::parse_from_str(&dk, "%Y-%m-%d") {
                let wd = nd.weekday().num_days_from_monday() as usize;
                let hr = local_hour_from_ts(started_at) as usize;
                if wd < 7 && hr < 24 {
                    if cat == AppCategory::Black {
                        heat_black[wd][hr] += dur;
                    } else {
                        heat_white[wd][hr] += dur;
                    }
                }
            }
        }

        for wd in 0..7 {
            for hr in 0..24 {
                let b = heat_black[wd][hr];
                let w = heat_white[wd][hr];
                heatmap[wd][hr] = if b >= 600 && b >= w / 2 {
                    4
                } else if w >= 2400 {
                    3
                } else if w >= 1200 {
                    2
                } else if w + b > 120 {
                    1
                } else {
                    0
                };
            }
        }

        let mut v_by_date: HashMap<String, u32> = HashMap::new();
        let mut v_stmt = self
            .conn
            .prepare("SELECT date_key, COUNT(*) FROM violations WHERE date_key >= ?1 GROUP BY date_key")
            .map_err(|e| e.to_string())?;
        let v_rows = v_stmt
            .query_map(params![start_key], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))
            })
            .map_err(|e| e.to_string())?;
        for row in v_rows {
            let (dk, cnt) = row.map_err(|e| e.to_string())?;
            v_by_date.insert(dk, cnt.max(0) as u32);
        }

        let mut trend_all: Vec<DailyTrendRow> = Vec::new();
        for (dk, (w, g, b)) in &by_date {
            let label = NaiveDate::parse_from_str(dk, "%Y-%m-%d")
                .map(weekday_zh)
                .unwrap_or_else(|_| dk.clone());
            trend_all.push(DailyTrendRow {
                label,
                date_key: dk.clone(),
                white_sec: *w,
                gray_sec: *g,
                black_sec: *b,
                violations: *v_by_date.get(dk).unwrap_or(&0),
            });
        }

        // For 30D trend chart, aggregate or return last 7/14/30 cleanly; show 7 bars if 7D, 10 buckets or 30 if 30D
        if days == 7 {
            trend = trend_all;
        } else {
            for (idx, chunk) in trend_all.chunks(4).enumerate() {
                let w: u64 = chunk.iter().map(|c| c.white_sec).sum();
                let g: u64 = chunk.iter().map(|c| c.gray_sec).sum();
                let b: u64 = chunk.iter().map(|c| c.black_sec).sum();
                let v: u32 = chunk.iter().map(|c| c.violations).sum();
                trend.push(DailyTrendRow {
                    label: format!("P{}", idx + 1),
                    date_key: chunk.first().map(|c| c.date_key.clone()).unwrap_or_default(),
                    white_sec: w,
                    gray_sec: g,
                    black_sec: b,
                    violations: v,
                });
            }
        }

        let total_range_sec: u64 = app_totals.values().map(|(_, d)| *d).sum();
        let mut treemap: Vec<AppUsageRow> = app_totals
            .into_iter()
            .map(|(app_name, (category, duration_sec))| AppUsageRow {
                app_name,
                category,
                duration_sec,
                percentage: if total_range_sec > 0 {
                    (duration_sec as f64 / total_range_sec as f64) * 100.0
                } else {
                    0.0
                },
            })
            .collect();
        treemap.sort_by(|a, b| b.duration_sec.cmp(&a.duration_sec));
        let available_apps: Vec<String> = treemap.iter().take(12).map(|a| a.app_name.clone()).collect();
        treemap.truncate(5);

        let current_week_focus = self.compute_week_focus_series(today)?;
        let prev_week_focus = self.compute_week_focus_series(today - Duration::days(7))?;
        let streak_days = self.compute_streak_days(today)?;
        let violation_insights = self.compute_violation_insights(&start_key)?;

        Ok(DeepAnalytics {
            trend,
            treemap,
            current_week_focus,
            prev_week_focus,
            heatmap,
            streak_days,
            violation_insights,
            available_apps,
        })
    }

    fn compute_week_focus_series(&self, end_date: NaiveDate) -> Result<Vec<u8>, String> {
        let mut out = Vec::with_capacity(7);
        for offset in (0..7).rev() {
            let d = (end_date - Duration::days(offset)).format("%Y-%m-%d").to_string();
            let (w, g, b): (i64, i64, i64) = self
                .conn
                .query_row(
                    "SELECT
                        COALESCE(SUM(CASE WHEN category='white' THEN duration_sec ELSE 0 END), 0),
                        COALESCE(SUM(CASE WHEN category='gray' THEN duration_sec ELSE 0 END), 0),
                        COALESCE(SUM(CASE WHEN category='black' THEN duration_sec ELSE 0 END), 0)
                     FROM activity_intervals WHERE date_key = ?1",
                    params![d],
                    |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
                )
                .map_err(|e| e.to_string())?;
            let v = self.count_violations_for_date(&d)?;
            out.push(compute_focus_quality(w as u64, g as u64, b as u64, v));
        }
        Ok(out)
    }

    fn compute_streak_days(&self, today: NaiveDate) -> Result<u32, String> {
        let mut streak = 0u32;
        for offset in 0..60 {
            let d = (today - Duration::days(offset)).format("%Y-%m-%d").to_string();
            let used = self.get_daily_used_sec(&d, true)?;
            if used == 0 {
                if offset == 0 {
                    continue;
                }
                break;
            }
            let v = self.count_violations_for_date(&d)?;
            if v <= 2 {
                streak += 1;
            } else {
                break;
            }
        }
        Ok(streak)
    }

    fn compute_violation_insights(&self, start_key: &str) -> Result<ViolationInsights, String> {
        let mut hour_counts = [0u32; 24];
        let mut app_counts: HashMap<String, u32> = HashMap::new();
        let mut total_extra: u64 = 0;
        let mut total_count: u32 = 0;

        let mut stmt = self
            .conn
            .prepare(
                "SELECT occurred_at, trigger_app, extra_used_sec
                 FROM violations WHERE date_key >= ?1",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![start_key], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, i64>(2)?,
                ))
            })
            .map_err(|e| e.to_string())?;

        for row in rows {
            let (ts, app, extra) = row.map_err(|e| e.to_string())?;
            total_count += 1;
            total_extra += extra.max(0) as u64;
            let hr = local_hour_from_ts(ts) as usize;
            if hr < 24 {
                hour_counts[hr] += 1;
            }
            *app_counts.entry(app).or_insert(0) += 1;
        }

        let peak_hour = if total_count == 0 {
            None
        } else {
            hour_counts
                .iter()
                .enumerate()
                .max_by_key(|(_, c)| *c)
                .map(|(h, _)| h as u8)
        };

        let top_trigger_app = app_counts
            .into_iter()
            .max_by_key(|(_, c)| *c)
            .map(|(app, _)| app);

        let avg_extra_min = if total_count == 0 {
            0
        } else {
            ((total_extra as f64 / total_count as f64) / 60.0).round() as u32
        };

        Ok(ViolationInsights {
            peak_hour,
            top_trigger_app,
            avg_extra_min,
            total_count,
        })
    }

    pub fn get_app_drilldown(
        &self,
        app_name: &str,
        range_days: u32,
    ) -> Result<Vec<DrilldownItem>, String> {
        let days = range_days.clamp(1, 30);
        let start_key = (Local::now().date_naive() - Duration::days((days as i64) - 1))
            .format("%Y-%m-%d")
            .to_string();

        let mut stmt = self
            .conn
            .prepare(
                "SELECT window_title, category, SUM(duration_sec) as total_d
                 FROM activity_intervals
                 WHERE date_key >= ?1 AND app_name = ?2
                 GROUP BY window_title, category
                 ORDER BY total_d DESC
                 LIMIT 20",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![start_key, app_name], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, i64>(2)?,
                ))
            })
            .map_err(|e| e.to_string())?;

        let mut raw = Vec::new();
        let mut sum_sec: u64 = 0;
        for row in rows {
            let (title, cat_s, dur_i64) = row.map_err(|e| e.to_string())?;
            let d = dur_i64.max(0) as u64;
            sum_sec += d;
            raw.push((title, AppCategory::from_str(&cat_s), d));
        }

        Ok(raw
            .into_iter()
            .map(|(title, category, duration_sec)| DrilldownItem {
                title,
                category,
                duration_sec,
                percentage: if sum_sec > 0 {
                    (duration_sec as f64 / sum_sec as f64) * 100.0
                } else {
                    0.0
                },
            })
            .collect())
    }

    pub fn get_evening_report(&self, date_key: &str) -> Result<EveningReport, String> {
        let ov = self.get_overview_stats(date_key)?;
        let violations = self.count_violations_for_date(date_key)?;
        let focus_pct = ov.focus_quality_pct;

        let (rank, badge_title) = compute_rank(focus_pct, violations);

        let max_hr = ov
            .hourly
            .iter()
            .map(|h| h.white_sec + h.gray_sec + h.black_sec)
            .max()
            .unwrap_or(1)
            .max(1);
        let peak_24h: Vec<u8> = ov
            .hourly
            .chunks(2)
            .map(|pair| {
                let sum: u64 = pair.iter().map(|h| h.white_sec + h.gray_sec + h.black_sec).sum();
                ((sum as f64 / (max_hr as f64 * 2.0)) * 100.0).round().min(100.0) as u8
            })
            .collect();

        let mut top_apps = ov.top_apps;
        top_apps.truncate(3);

        Ok(EveningReport {
            date_key: date_key.to_string(),
            rank,
            badge_title,
            total_sec: ov.total_sec,
            focus_pct,
            violations,
            top_apps,
            peak_24h,
            radar: ov.radar,
        })
    }

    pub fn export_all_json(&self) -> Result<String, String> {
        let settings = self.get_settings()?;
        let rules = self.list_rules()?;
        let todos = self.list_todos(true)?;

        let mut v_stmt = self
            .conn
            .prepare(
                "SELECT id, date_key, occurred_at, trigger_app, trigger_title, dismiss_method, extra_used_sec
                 FROM violations ORDER BY occurred_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let violations: Vec<serde_json::Value> = v_stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i64>(0)?,
                    "date_key": row.get::<_, String>(1)?,
                    "occurred_at": row.get::<_, i64>(2)?,
                    "trigger_app": row.get::<_, String>(3)?,
                    "trigger_title": row.get::<_, String>(4)?,
                    "dismiss_method": row.get::<_, String>(5)?,
                    "extra_used_sec": row.get::<_, i64>(6)?,
                }))
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let mut i_stmt = self
            .conn
            .prepare(
                "SELECT id, date_key, app_name, window_title, category, started_at, ended_at, duration_sec, is_post_violation
                 FROM activity_intervals ORDER BY started_at DESC",
            )
            .map_err(|e| e.to_string())?;
        let intervals: Vec<serde_json::Value> = i_stmt
            .query_map([], |row| {
                Ok(serde_json::json!({
                    "id": row.get::<_, i64>(0)?,
                    "date_key": row.get::<_, String>(1)?,
                    "app_name": row.get::<_, String>(2)?,
                    "window_title": row.get::<_, String>(3)?,
                    "category": row.get::<_, String>(4)?,
                    "started_at": row.get::<_, i64>(5)?,
                    "ended_at": row.get::<_, i64>(6)?,
                    "duration_sec": row.get::<_, i64>(7)?,
                    "is_post_violation": row.get::<_, i64>(8)? != 0,
                }))
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let payload = serde_json::json!({
            "exported_at": Local::now().to_rfc3339(),
            "app": "CloudTime",
            "settings": settings,
            "rules": rules,
            "todos": todos,
            "violations": violations,
            "activity_intervals": intervals,
        });
        serde_json::to_string_pretty(&payload).map_err(|e| e.to_string())
    }

    pub fn get_smart_insights(&self, range_days: u32) -> Result<SmartInsights, String> {
        let days = range_days.clamp(1, 30) as i64;
        let today = Local::now().date_naive();
        let start_date = (today - Duration::days(days - 1))
            .format("%Y-%m-%d")
            .to_string();

        let settings = self.get_settings()?;
        let rules = self.list_rules()?;

        let mut stmt = self
            .conn
            .prepare(
                "SELECT date_key, app_name, window_title, category, started_at, duration_sec
                 FROM activity_intervals
                 WHERE date_key >= ?1",
            )
            .map_err(|e| e.to_string())?;
        let interval_rows = stmt
            .query_map(params![start_date], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    AppCategory::from_str(&row.get::<_, String>(3)?),
                    row.get::<_, i64>(4)?,
                    row.get::<_, i64>(5)?.max(0) as u64,
                ))
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let mut hourly_buckets: Vec<(u8, u64, u64)> = Vec::with_capacity(interval_rows.len());
        let mut suggestion_rows: Vec<(String, String, AppCategory, u8, u64)> = Vec::new();
        let mut day_totals: BTreeMap<String, (u64, u64, u64)> = BTreeMap::new();

        for (dk, app, title, cat, started_at, dur) in interval_rows {
            let hour = local_hour_from_ts(started_at);
            let white_part = if cat == AppCategory::White { dur } else { 0 };
            hourly_buckets.push((hour, white_part, dur));
            if cat == AppCategory::Gray {
                suggestion_rows.push((app, title, cat, hour, dur));
            }
            let entry = day_totals.entry(dk).or_insert((0, 0, 0));
            match cat {
                AppCategory::White => entry.0 += dur,
                AppCategory::Gray => entry.1 += dur,
                AppCategory::Black => entry.2 += dur,
            }
        }

        let mut v_stmt = self
            .conn
            .prepare("SELECT date_key, occurred_at FROM violations WHERE date_key >= ?1")
            .map_err(|e| e.to_string())?;
        let v_rows = v_stmt
            .query_map(params![start_date], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?))
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let mut viol_hours = [0u32; 24];
        let mut day_viols: HashMap<String, u32> = HashMap::new();
        for (dk, occurred_at) in v_rows {
            let h = local_hour_from_ts(occurred_at);
            if (h as usize) < 24 {
                viol_hours[h as usize] += 1;
            }
            *day_viols.entry(dk).or_insert(0) += 1;
        }

        let focus_pcts: Vec<u8> = day_totals
            .into_iter()
            .map(|(dk, (w, g, b))| {
                let v = *day_viols.get(&dk).unwrap_or(&0);
                compute_focus_quality(w, g, b, v)
            })
            .collect();

        let suggestions = crate::smart::build_smart_suggestions_with_behavior(&suggestion_rows, &rules);
        Ok(crate::smart::compute_smart_insights(
            &hourly_buckets,
            &viol_hours,
            &focus_pcts,
            settings.session_min,
            suggestions,
        ))
    }
}

pub fn compute_rank(focus_pct: u8, violations: u32) -> (String, String) {
    if violations == 0 && focus_pct >= 80 {
        ("S".to_string(), "自律大師".to_string())
    } else if violations <= 2 && focus_pct >= 70 {
        ("A+".to_string(), "優等生".to_string())
    } else if violations <= 4 {
        ("B".to_string(), "再五分鐘".to_string())
    } else {
        ("C".to_string(), "破防警告".to_string())
    }
}

fn dominant_category(w: u64, g: u64, b: u64) -> AppCategory {
    if b >= w && b >= g && b > 0 {
        AppCategory::Black
    } else if w >= g && w > 0 {
        AppCategory::White
    } else {
        AppCategory::Gray
    }
}

fn compute_focus_quality(white: u64, gray: u64, black: u64, violations: u32) -> u8 {
    let total = white + gray + black;
    if total == 0 {
        return 100;
    }
    let ratio_score = ((white as f64 * 1.0 + gray as f64 * 0.7) / total as f64) * 100.0;
    let penalty = (violations as f64) * 4.0;
    (ratio_score - penalty).clamp(0.0, 100.0).round() as u8
}

fn compute_radar(
    focus_pct: u8,
    switches_per_hour: f64,
    goal_pct: u8,
    violations: u32,
    hourly: &[HourlyBucket],
) -> RadarScores {
    let stability = (100.0 - (switches_per_hour * 3.0)).clamp(20.0, 100.0).round() as u8;
    let restraint = (100i32 - (violations as i32 * 14)).clamp(10, 100) as u8;
    let late_night_black: u64 = hourly[23].black_sec + hourly[0].black_sec + hourly[1].black_sec;
    let routine = if late_night_black > 1800 {
        55
    } else if late_night_black > 300 {
        78
    } else {
        95
    };

    RadarScores {
        focus: focus_pct,
        stability,
        goal: goal_pct.max(30),
        routine,
        restraint,
    }
}

fn local_hour_from_ts(ts: i64) -> u8 {
    Local
        .timestamp_opt(ts, 0)
        .single()
        .map(|dt| dt.format("%H").to_string().parse::<u8>().unwrap_or(0))
        .unwrap_or(0)
}

fn weekday_zh(date: NaiveDate) -> String {
    match date.weekday() {
        chrono::Weekday::Mon => "一",
        chrono::Weekday::Tue => "二",
        chrono::Weekday::Wed => "三",
        chrono::Weekday::Thu => "四",
        chrono::Weekday::Fri => "五",
        chrono::Weekday::Sat => "六",
        chrono::Weekday::Sun => "日",
    }
    .to_string()
}

fn is_valid_hhmm(s: &str) -> bool {
    let parts: Vec<&str> = s.split(':').collect();
    if parts.len() != 2 {
        return false;
    }
    match (parts[0].parse::<u32>(), parts[1].parse::<u32>()) {
        (Ok(h), Ok(m)) => h < 24 && m < 60 && parts[0].len() == 2 && parts[1].len() == 2,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_interval_merging_and_sql_injection_safety() {
        let db = Database::open_in_memory().unwrap();
        let malicious_title = "'; DROP TABLE rules; -- YouTube";
        db.record_activity_tick(
            "2026-12-01",
            "chrome.exe",
            malicious_title,
            AppCategory::Black,
            1000,
            5,
            false,
        )
        .unwrap();
        db.record_activity_tick(
            "2026-12-01",
            "chrome.exe",
            malicious_title,
            AppCategory::Black,
            1005,
            5,
            false,
        )
        .unwrap();

        let ov = db.get_overview_stats("2026-12-01").unwrap();
        assert_eq!(ov.black_sec, 10);
        // Verify rules table still intact
        assert!(!db.list_rules().unwrap().is_empty());

        let exported = db.export_all_json().unwrap();
        assert!(exported.contains("\"app\": \"CloudTime\""));
        assert!(exported.contains("activity_intervals"));
    }

    #[test]
    fn test_todos_and_violations_flow() {
        let db = Database::open_in_memory().unwrap();
        let todo = db.add_todo("補完單元測試", "lock_screen").unwrap();
        assert!(todo.completed_at.is_none());
        let toggled = db.toggle_todo(todo.id).unwrap();
        assert!(toggled.completed_at.is_some());

        db.record_violation("2026-12-01", 1000, "chrome.exe", "YouTube", "esc")
            .unwrap();
        assert_eq!(db.count_violations_for_date("2026-12-01").unwrap(), 1);
    }

    #[test]
    fn test_settings_clamping_and_validation() {
        let db = Database::open_in_memory().unwrap();
        let updated = db
            .update_settings(&SettingsPatch {
                session_min: Some(999),
                rest_min: Some(0),
                ..Default::default()
            })
            .unwrap();
        assert_eq!(updated.session_min, 180);
        assert_eq!(updated.rest_min, 1);

        let updated_loc = db
            .update_settings(&SettingsPatch {
                locale: Some("en".to_string()),
                ..Default::default()
            })
            .unwrap();
        assert_eq!(updated_loc.locale, "en");
        assert!(db
            .update_settings(&SettingsPatch {
                locale: Some("fr".to_string()),
                ..Default::default()
            })
            .is_err());

        let err = db.update_settings(&SettingsPatch {
            report_time: Some("99:99".to_string()),
            ..Default::default()
        });
        assert!(err.is_err());
    }

    #[test]
    fn test_evening_report_focus_consistency_and_dominant_app_category() {
        let db = Database::open_in_memory().unwrap();
        // Mostly Gray usage for chrome.exe (1800s) + brief Black snippet (10s)
        db.record_activity_tick("2026-12-03", "chrome.exe", "Tauri Docs", AppCategory::Gray, 1000, 1800, false)
            .unwrap();
        db.record_activity_tick("2026-12-03", "chrome.exe", "YouTube", AppCategory::Black, 2800, 10, false)
            .unwrap();
        for i in 0..4 {
            db.record_violation("2026-12-03", 3000 + i * 10, "chrome.exe", "YouTube", "esc")
                .unwrap();
        }

        let ov = db.get_overview_stats("2026-12-03").unwrap();
        let report = db.get_evening_report("2026-12-03").unwrap();

        assert_eq!(report.focus_pct, ov.focus_quality_pct);
        assert!(report.focus_pct < 60);
        assert_eq!(report.rank, "B");
        assert_eq!(ov.top_apps[0].app_name, "chrome.exe");
        assert_eq!(ov.top_apps[0].category, AppCategory::Gray);
    }

    #[test]
    fn test_db_smart_insights_suggests_unclassified_tools() {
        let db = Database::open_in_memory().unwrap();
        let now = Local::now().timestamp();
        let today = Local::now().format("%Y-%m-%d").to_string();
        db.record_activity_tick(&today, "Cursor.exe", "smart.rs - Cursor", AppCategory::Gray, now, 1800, false)
            .unwrap();
        let insights = db.get_smart_insights(7).unwrap();
        assert_eq!(insights.suggestions.len(), 1);
        assert_eq!(insights.suggestions[0].pattern, "Cursor.exe");
        assert_eq!(insights.suggestions[0].suggested_category, AppCategory::White);
    }

    #[test]
    fn test_clear_history_deletes_intervals_violations_and_todos() {
        let db = Database::open_in_memory().unwrap();
        db.record_activity_tick("2026-12-10", "Code.exe", "main.rs", AppCategory::White, 1000, 30, false)
            .unwrap();
        db.record_violation("2026-12-10", 1030, "chrome.exe", "YouTube", "esc")
            .unwrap();
        db.add_todo("待辦清理驗證", "lock_screen").unwrap();

        db.clear_history().unwrap();

        let ov = db.get_overview_stats("2026-12-10").unwrap();
        assert_eq!(ov.white_sec, 0);
        assert_eq!(db.count_violations_for_date("2026-12-10").unwrap(), 0);
        assert!(db.list_todos(true).unwrap().is_empty());
    }

    #[test]
    fn test_flush_activity_batch_and_prune_old_activity() {
        let db = Database::open_in_memory().unwrap();
        let today = Local::now().format("%Y-%m-%d").to_string();
        let vid = db
            .record_violation(&today, 2000, "chrome.exe", "YouTube", "esc")
            .unwrap();
        let batch = vec![
            PendingActivityTick {
                date_key: today.clone(),
                app_name: "chrome.exe".to_string(),
                window_title: "YouTube".to_string(),
                category: AppCategory::Black,
                ts: 2015,
                step_sec: 15,
                is_post_violation: true,
                active_violation_id: Some(vid),
            },
            PendingActivityTick {
                date_key: "2020-01-01".to_string(),
                app_name: "Code.exe".to_string(),
                window_title: "legacy".to_string(),
                category: AppCategory::White,
                ts: 1000,
                step_sec: 20,
                is_post_violation: false,
                active_violation_id: None,
            },
        ];
        db.flush_activity_batch(&batch).unwrap();

        let ov_recent = db.get_overview_stats(&today).unwrap();
        assert_eq!(ov_recent.black_sec, 15);
        let extra: i64 = db
            .conn
            .query_row("SELECT extra_used_sec FROM violations WHERE id = ?1", [vid], |r| r.get(0))
            .unwrap();
        assert_eq!(extra, 15);

        let removed = db.prune_old_activity(180).unwrap();
        assert_eq!(removed, 1);
        assert_eq!(db.get_overview_stats("2020-01-01").unwrap().white_sec, 0);
        assert_eq!(db.get_overview_stats(&today).unwrap().black_sec, 15);
    }

    #[test]
    fn test_export_and_import_rules_json_deduplicates_cleanly() {
        let db = Database::open_in_memory().unwrap();
        let exported = db.export_rules_json().unwrap();
        assert!(exported.contains("\"rules\""));

        let payload = r#"{
            "rules": [
                { "pattern": "Blender.exe", "match_type": "exe", "category": "white" },
                { "pattern": "Code.exe", "match_type": "exe", "category": "white" },
                { "pattern": "   ", "match_type": "title", "category": "black" }
            ]
        }"#;
        let summary = db.import_rules_json(payload).unwrap();
        assert_eq!(summary.imported, 1);
        assert_eq!(summary.skipped, 2);
        assert!(db.list_rules().unwrap().iter().any(|r| r.pattern == "Blender.exe"));
    }
}
