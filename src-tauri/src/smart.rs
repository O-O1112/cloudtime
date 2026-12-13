use crate::models::{AppCategory, RuleItem, SmartInsights, SmartSuggestion};
use std::collections::HashMap;

struct HeuristicCandidate {
    pattern: &'static str,
    match_type: &'static str,
    category: AppCategory,
    reason_key: &'static str,
    confidence_pct: u8,
}

const WHITE_EXE_HINTS: &[(&str, &str, u8)] = &[
    ("code.exe", "dev_tool", 96),
    ("cursor.exe", "dev_tool", 96),
    ("antigravity.exe", "dev_tool", 96),
    ("idea64.exe", "dev_tool", 95),
    ("pycharm64.exe", "dev_tool", 95),
    ("webstorm64.exe", "dev_tool", 95),
    ("devenv.exe", "dev_tool", 95),
    ("rustrover64.exe", "dev_tool", 95),
    ("windowsterminal.exe", "dev_tool", 90),
    ("wt.exe", "dev_tool", 90),
    ("powershell.exe", "dev_tool", 88),
    ("pwsh.exe", "dev_tool", 88),
    ("figma.exe", "docs_work", 94),
    ("notion.exe", "docs_work", 94),
    ("obsidian.exe", "docs_work", 94),
    ("winword.exe", "docs_work", 92),
    ("excel.exe", "docs_work", 92),
    ("powerpnt.exe", "docs_work", 90),
    ("onenote.exe", "docs_work", 90),
    ("zoom.exe", "meeting", 90),
    ("teams.exe", "meeting", 90),
    ("ms-teams.exe", "meeting", 90),
];

const BLACK_EXE_HINTS: &[(&str, &str, u8)] = &[
    ("steam.exe", "gaming", 96),
    ("steamwebhelper.exe", "gaming", 94),
    ("robloxplayerbeta.exe", "gaming", 98),
    ("epicgameslauncher.exe", "gaming", 95),
    ("genshinimpact.exe", "gaming", 97),
    ("valorant.exe", "gaming", 97),
    ("league of legends.exe", "gaming", 97),
    ("spotify.exe", "video_stream", 82),
];

const WHITE_TITLE_HINTS: &[(&str, &str, &str, u8)] = &[
    ("github", "GitHub", "dev_tool", 92),
    ("gitlab", "GitLab", "dev_tool", 90),
    ("stackoverflow", "StackOverflow", "dev_tool", 88),
    ("google docs", "Google Docs", "docs_work", 90),
    ("google sheets", "Google Sheets", "docs_work", 90),
    ("notion", "Notion", "docs_work", 90),
    ("google meet", "Google Meet", "meeting", 89),
    ("microsoft teams", "Microsoft Teams", "meeting", 89),
];

const BLACK_TITLE_HINTS: &[(&str, &str, &str, u8)] = &[
    ("youtube", "YouTube", "video_stream", 93),
    ("twitch", "Twitch", "video_stream", 95),
    ("bilibili", "Bilibili", "video_stream", 94),
    ("netflix", "Netflix", "video_stream", 96),
    ("tiktok", "TikTok", "video_stream", 97),
    ("shorts", "Shorts", "video_stream", 92),
    ("reels", "Reels", "social_chat", 91),
    ("instagram", "Instagram", "social_chat", 90),
    ("threads", "Threads", "social_chat", 88),
];

fn match_candidate(app_name: &str, window_title: &str) -> Option<HeuristicCandidate> {
    let app_l = app_name.trim().to_lowercase();
    let title_l = window_title.trim().to_lowercase();

    // Check distracting browser titles before generic browser/exe hints
    for &(needle, canonical, reason_key, conf) in BLACK_TITLE_HINTS {
        if title_l.contains(needle) {
            return Some(HeuristicCandidate {
                pattern: canonical,
                match_type: "title",
                category: AppCategory::Black,
                reason_key,
                confidence_pct: conf,
            });
        }
    }

    for &(exe_pat, reason_key, conf) in BLACK_EXE_HINTS {
        if app_l == exe_pat {
            return Some(HeuristicCandidate {
                pattern: app_name_static_or_match(exe_pat),
                match_type: "exe",
                category: AppCategory::Black,
                reason_key,
                confidence_pct: conf,
            });
        }
    }

    for &(needle, canonical, reason_key, conf) in WHITE_TITLE_HINTS {
        if title_l.contains(needle) {
            return Some(HeuristicCandidate {
                pattern: canonical,
                match_type: "title",
                category: AppCategory::White,
                reason_key,
                confidence_pct: conf,
            });
        }
    }

    for &(exe_pat, reason_key, conf) in WHITE_EXE_HINTS {
        if app_l == exe_pat {
            return Some(HeuristicCandidate {
                pattern: app_name_static_or_match(exe_pat),
                match_type: "exe",
                category: AppCategory::White,
                reason_key,
                confidence_pct: conf,
            });
        }
    }

    None
}

fn app_name_static_or_match(lower: &str) -> &'static str {
    match lower {
        "code.exe" => "Code.exe",
        "cursor.exe" => "Cursor.exe",
        "antigravity.exe" => "Antigravity.exe",
        "idea64.exe" => "idea64.exe",
        "pycharm64.exe" => "pycharm64.exe",
        "webstorm64.exe" => "webstorm64.exe",
        "devenv.exe" => "devenv.exe",
        "rustrover64.exe" => "rustrover64.exe",
        "windowsterminal.exe" => "WindowsTerminal.exe",
        "wt.exe" => "wt.exe",
        "powershell.exe" => "powershell.exe",
        "pwsh.exe" => "pwsh.exe",
        "figma.exe" => "Figma.exe",
        "notion.exe" => "Notion.exe",
        "obsidian.exe" => "Obsidian.exe",
        "winword.exe" => "WINWORD.EXE",
        "excel.exe" => "EXCEL.EXE",
        "powerpnt.exe" => "POWERPNT.EXE",
        "onenote.exe" => "ONENOTE.EXE",
        "zoom.exe" => "Zoom.exe",
        "teams.exe" => "Teams.exe",
        "ms-teams.exe" => "ms-teams.exe",
        "steam.exe" => "steam.exe",
        "steamwebhelper.exe" => "steamwebhelper.exe",
        "robloxplayerbeta.exe" => "RobloxPlayerBeta.exe",
        "epicgameslauncher.exe" => "EpicGamesLauncher.exe",
        "genshinimpact.exe" => "GenshinImpact.exe",
        "valorant.exe" => "VALORANT.exe",
        "league of legends.exe" => "League of Legends.exe",
        "spotify.exe" => "Spotify.exe",
        _ => "Unknown.exe",
    }
}

fn is_already_covered(pattern: &str, existing_rules: &[RuleItem]) -> bool {
    let pat_l = pattern.to_lowercase();
    existing_rules.iter().any(|r| {
        let r_pat = r.pattern.trim().to_lowercase();
        !r_pat.is_empty() && (r_pat == pat_l || r_pat.contains(&pat_l) || pat_l.contains(&r_pat))
    })
}

/// Suggests rule classifications for unclassified Gray usage rows `(app_name, window_title, category, duration_sec)`.
pub fn build_smart_suggestions(
    rows: &[(String, String, AppCategory, u64)],
    existing_rules: &[RuleItem],
) -> Vec<SmartSuggestion> {
    let adapted: Vec<(String, String, AppCategory, u8, u64)> = rows
        .iter()
        .map(|(a, t, c, d)| (a.clone(), t.clone(), *c, 12u8, *d))
        .collect();
    build_smart_suggestions_inner(&adapted, existing_rules, false)
}

/// Combines known application signatures with behavioral time-of-day & bout scoring
/// so unfamiliar tools or late-night distractions outside the static table are still detected.
pub fn build_smart_suggestions_with_behavior(
    rows: &[(String, String, AppCategory, u8, u64)],
    existing_rules: &[RuleItem],
) -> Vec<SmartSuggestion> {
    build_smart_suggestions_inner(rows, existing_rules, true)
}

fn is_generic_shell_or_browser(app_l: &str) -> bool {
    matches!(
        app_l,
        "chrome.exe"
            | "msedge.exe"
            | "firefox.exe"
            | "brave.exe"
            | "opera.exe"
            | "arc.exe"
            | "explorer.exe"
            | "searchhost.exe"
            | "shellexperiencehost.exe"
            | "lockapp.exe"
            | "cloudtime.exe"
            | "desktop"
            | "unknown"
            | ""
    )
}

fn build_smart_suggestions_inner(
    rows: &[(String, String, AppCategory, u8, u64)],
    existing_rules: &[RuleItem],
    enable_behavioral: bool,
) -> Vec<SmartSuggestion> {
    let mut grouped: HashMap<(String, String, AppCategory, String, u8), u64> = HashMap::new();

    #[derive(Default)]
    struct UnknownStat {
        display_name: String,
        total_sec: u64,
        work_hour_sec: u64,
        late_hour_sec: u64,
        bouts: u32,
    }
    let mut unknown_apps: HashMap<String, UnknownStat> = HashMap::new();

    for (app, title, cat, hour, dur) in rows {
        if *cat != AppCategory::Gray || *dur == 0 {
            continue;
        }
        if let Some(cand) = match_candidate(app, title) {
            if is_already_covered(cand.pattern, existing_rules) {
                continue;
            }
            let key = (
                cand.pattern.to_string(),
                cand.match_type.to_string(),
                cand.category,
                cand.reason_key.to_string(),
                cand.confidence_pct,
            );
            *grouped.entry(key).or_insert(0) += *dur;
            continue;
        }

        let app_l = app.trim().to_lowercase();
        if is_generic_shell_or_browser(&app_l) || is_already_covered(app, existing_rules) {
            continue;
        }
        let stat = unknown_apps.entry(app_l).or_default();
        if stat.display_name.is_empty() {
            stat.display_name = app.trim().to_string();
        }
        stat.total_sec += *dur;
        stat.bouts += 1;
        if (8..=18).contains(hour) {
            stat.work_hour_sec += *dur;
        }
        if *hour >= 20 || *hour <= 3 {
            stat.late_hour_sec += *dur;
        }
    }

    let mut out: Vec<SmartSuggestion> = grouped
        .into_iter()
        .filter(|(_, dur)| *dur >= 120)
        .map(|((pattern, match_type, cat, reason_key, confidence_pct), duration_sec)| SmartSuggestion {
            pattern,
            match_type,
            suggested_category: cat,
            duration_sec,
            reason_key,
            confidence_pct,
        })
        .collect();

    if enable_behavioral {
        for (_, stat) in unknown_apps {
            if stat.total_sec < 600 || stat.display_name.is_empty() {
                continue;
            }
            let avg_bout = stat.total_sec / u64::from(stat.bouts.max(1));
            if stat.work_hour_sec * 100 >= stat.total_sec * 70 && avg_bout >= 120 {
                let conf = (68 + (stat.total_sec / 600).min(16)) as u8;
                out.push(SmartSuggestion {
                    pattern: stat.display_name,
                    match_type: "exe".to_string(),
                    suggested_category: AppCategory::White,
                    duration_sec: stat.total_sec,
                    reason_key: "dynamic_focus".to_string(),
                    confidence_pct: conf.min(86),
                });
            } else if stat.late_hour_sec * 100 >= stat.total_sec * 65 {
                let conf = (66 + (stat.total_sec / 600).min(15)) as u8;
                out.push(SmartSuggestion {
                    pattern: stat.display_name,
                    match_type: "exe".to_string(),
                    suggested_category: AppCategory::Black,
                    duration_sec: stat.total_sec,
                    reason_key: "dynamic_distraction".to_string(),
                    confidence_pct: conf.min(84),
                });
            }
        }
    }

    out.sort_by(|a, b| {
        b.duration_sec
            .cmp(&a.duration_sec)
            .then_with(|| b.confidence_pct.cmp(&a.confidence_pct))
    });
    out.truncate(4);
    out
}

fn format_window(start_hour: u8) -> String {
    let end = (start_hour as u16 + 2) % 24;
    format!("{:02}:00-{:02}:00", start_hour, end)
}

/// Computes local schedule insights and adaptive focus/rest recommendations from 7-day summaries.
pub fn compute_smart_insights(
    hourly_white_and_total: &[(u8, u64, u64)],
    violation_hour_counts: &[u32; 24],
    daily_focus_pcts: &[u8],
    current_session_min: u32,
    suggestions: Vec<SmartSuggestion>,
) -> SmartInsights {
    let mut hour_white = [0u64; 24];
    let mut hour_total = [0u64; 24];
    for &(h, w, tot) in hourly_white_and_total {
        if (h as usize) < 24 {
            hour_white[h as usize] += w;
            hour_total[h as usize] += tot;
        }
    }

    // Best 2-hour contiguous focus window (requires >= 15 min total activity)
    let mut best_win: Option<(u8, f64)> = None;
    for h in 0..23u8 {
        let w = hour_white[h as usize] + hour_white[h as usize + 1];
        let tot = hour_total[h as usize] + hour_total[h as usize + 1];
        if tot >= 900 && w > 0 {
            let score = (w as f64) * (w as f64 / tot as f64);
            if best_win.map(|b| score > b.1).unwrap_or(true) {
                best_win = Some((h, score));
            }
        }
    }

    // Distraction 2-hour peak window
    let mut peak_viol: Option<(u8, u32)> = None;
    for h in 0..23u8 {
        let cnt = violation_hour_counts[h as usize] + violation_hour_counts[h as usize + 1];
        if cnt > 0 && peak_viol.map(|p| cnt > p.1).unwrap_or(true) {
            peak_viol = Some((h, cnt));
        }
    }

    let avg_focus_pct = if daily_focus_pcts.is_empty() {
        100
    } else {
        let sum: u32 = daily_focus_pcts.iter().map(|v| *v as u32).sum();
        (sum / daily_focus_pcts.len() as u32).min(100) as u8
    };
    let peak_focus_pct = daily_focus_pcts.iter().copied().max().unwrap_or(avg_focus_pct);
    let total_violations: u32 = violation_hour_counts.iter().sum();

    let (recommended_session_min, recommended_rest_min, advice_code) =
        if total_violations >= 6 || avg_focus_pct < 65 {
            (25, 5, "shorten_focus".to_string())
        } else if avg_focus_pct >= 88 && total_violations <= 1 && current_session_min < 55 {
            (55, 10, "extend_flow".to_string())
        } else if peak_viol.map(|p| p.1 >= 3).unwrap_or(false) {
            (current_session_min.clamp(25, 45), 5, "guard_peak".to_string())
        } else {
            (current_session_min.clamp(25, 60), 5, "steady".to_string())
        };

    SmartInsights {
        best_focus_window: best_win.map(|(h, _)| format_window(h)),
        distraction_peak_window: peak_viol.map(|(h, _)| format_window(h)),
        recommended_session_min,
        recommended_rest_min,
        avg_focus_pct,
        peak_focus_pct,
        advice_code,
        suggestions,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_smart_suggestions_deduplicates_existing_rules_and_sorts() {
        let rows = vec![
            ("Cursor.exe".to_string(), "main.rs - Cursor".to_string(), AppCategory::Gray, 2400),
            ("chrome.exe".to_string(), "Bilibili - Anime".to_string(), AppCategory::Gray, 900),
            ("chrome.exe".to_string(), "YouTube - Music".to_string(), AppCategory::Gray, 1200),
            ("notepad.exe".to_string(), "temp.txt".to_string(), AppCategory::Gray, 3000),
        ];
        let existing = vec![RuleItem {
            id: 1,
            pattern: "YouTube".to_string(),
            match_type: "title".to_string(),
            category: AppCategory::Black,
            created_at: 0,
        }];

        let sugg = build_smart_suggestions(&rows, &existing);
        assert_eq!(sugg.len(), 2);
        assert_eq!(sugg[0].pattern, "Cursor.exe");
        assert_eq!(sugg[0].suggested_category, AppCategory::White);
        assert_eq!(sugg[1].pattern, "Bilibili");
        assert_eq!(sugg[1].suggested_category, AppCategory::Black);
    }

    #[test]
    fn test_compute_smart_insights_adapts_cycle_from_focus_and_violations() {
        let hourly = vec![(14u8, 3200u64, 3400u64), (15u8, 3100u64, 3300u64)];
        let mut viol = [0u32; 24];
        viol[21] = 4;
        viol[22] = 3;

        let shorten = compute_smart_insights(&hourly, &viol, &[58, 62], 45, vec![]);
        assert_eq!(shorten.best_focus_window.as_deref(), Some("14:00-16:00"));
        assert_eq!(shorten.distraction_peak_window.as_deref(), Some("21:00-23:00"));
        assert_eq!(shorten.recommended_session_min, 25);
        assert_eq!(shorten.advice_code, "shorten_focus");

        let extend = compute_smart_insights(&hourly, &[0u32; 24], &[92, 95], 45, vec![]);
        assert_eq!(extend.recommended_session_min, 55);
        assert_eq!(extend.recommended_rest_min, 10);
        assert_eq!(extend.advice_code, "extend_flow");
    }

    #[test]
    fn test_behavioral_discovery_detects_unknown_daytime_tool_and_late_night_app() {
        let rows = vec![
            ("Blender.exe".to_string(), "scene.blend".to_string(), AppCategory::Gray, 10u8, 900u64),
            ("Blender.exe".to_string(), "render.blend".to_string(), AppCategory::Gray, 14u8, 700u64),
            ("UnknownGame.exe".to_string(), "Play".to_string(), AppCategory::Gray, 22u8, 950u64),
            ("chrome.exe".to_string(), "Random Docs".to_string(), AppCategory::Gray, 11u8, 2000u64),
        ];

        let sugg = build_smart_suggestions_with_behavior(&rows, &[]);
        let blender = sugg.iter().find(|s| s.pattern == "Blender.exe").expect("should suggest Blender");
        assert_eq!(blender.suggested_category, AppCategory::White);
        assert_eq!(blender.reason_key, "dynamic_focus");

        let late_app = sugg.iter().find(|s| s.pattern == "UnknownGame.exe").expect("should suggest late-night app");
        assert_eq!(late_app.suggested_category, AppCategory::Black);
        assert_eq!(late_app.reason_key, "dynamic_distraction");

        // Browsers without distracting title are never auto-categorized by exe alone
        assert!(sugg.iter().all(|s| s.pattern != "chrome.exe"));
    }
}
