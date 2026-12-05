pub mod commands;
pub mod db;
pub mod models;
pub mod monitor;
pub mod overlay;
pub mod rules;
pub mod security;
pub mod smart;
pub mod state;
pub mod tray;

use chrono::Local;
use db::Database;
use models::TrackerMode;
use monitor::sample_foreground;
use overlay::{
    close_alert_overlays, close_blacklist_warning, ensure_floating_mascot, show_alert_overlays,
    show_blacklist_warning, show_evening_report_window, show_main_window,
};
use rules::{classify_window, EngineAction, TrackerEngine};
use state::AppState;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{Emitter, Manager, WindowEvent};

fn resolve_db_path(app: &tauri::AppHandle) -> std::path::PathBuf {
    let base = app
        .path()
        .app_local_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("CloudTime"));
    base.join("cloudtime.db")
}

fn spawn_tracker_loop(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        // Wait for Vite / initial WebView2 windows to finish loading before issuing overlays
        std::thread::sleep(Duration::from_secs(3));
        let mut last_tick_ts = Local::now().timestamp();
        loop {
            std::thread::sleep(Duration::from_secs(1));
            let now_dt = Local::now();
            let now_ts = now_dt.timestamp();
            let date_key = now_dt.format("%Y-%m-%d").to_string();
            let hhmm = now_dt.format("%H:%M").to_string();

            // Guard against system sleep / clock jump > 10s
            let elapsed_wall = (now_ts - last_tick_ts).max(1);
            last_tick_ts = now_ts;
            let step_sec = if elapsed_wall > 10 { 1 } else { elapsed_wall as u64 };

            let state = app.state::<AppState>();
            if state.quitting.load(Ordering::Relaxed) {
                break;
            }

            let (settings, rules_list) = {
                let db = state.db.lock().unwrap();
                let s = match db.get_settings() {
                    Ok(v) => v,
                    Err(_) => continue,
                };
                let r = db.list_rules().unwrap_or_default();
                (s, r)
            };

            let sample = sample_foreground(&settings.redact_keywords);
            let category = classify_window(&sample.app_name, &sample.window_title, &rules_list);

            let (actions, live_state, should_record, is_post_violation, active_vid) = {
                let mut engine = state.engine.lock().unwrap();
                if engine.current_date_key != date_key {
                    engine.reset_for_new_day(date_key.clone());
                }

                let actions = engine.step_tick(
                    step_sec,
                    &sample.app_name,
                    &sample.window_title,
                    category,
                    sample.idle_seconds,
                    &settings,
                    &hhmm,
                );

                let should_record = settings.onboarding_completed
                    && !sample.app_name.eq_ignore_ascii_case("cloudtime.exe")
                    && matches!(
                        engine.mode,
                        TrackerMode::Tracking | TrackerMode::Snoozing
                    );
                let live = engine.to_live_state(&settings);
                (
                    actions,
                    live,
                    should_record,
                    engine.post_violation_active,
                    engine.active_violation_id,
                )
            };

            if should_record {
                let db = state.db.lock().unwrap();
                let _ = db.record_activity_tick(
                    &date_key,
                    &sample.app_name,
                    &sample.window_title,
                    category,
                    now_ts,
                    step_sec as i64,
                    is_post_violation,
                );
                if is_post_violation {
                    if let Some(vid) = active_vid {
                        let _ = db.add_extra_sec_to_violation(vid, step_sec);
                    }
                }
            }

            for act in actions {
                match act {
                    EngineAction::ShowAlertOverlay => {
                        show_alert_overlays(&app);
                    }
                    EngineAction::CloseAlertOverlay => {
                        close_alert_overlays(&app);
                    }
                    EngineAction::ShowEveningReport => {
                        {
                            let db = state.db.lock().unwrap();
                            let _ = db.set_setting("last_report_date", &date_key);
                        }
                        show_evening_report_window(&app);
                    }
                    EngineAction::ShowBlacklistWarning => {
                        show_blacklist_warning(&app);
                    }
                    EngineAction::CloseBlacklistWarning => {
                        close_blacklist_warning(&app);
                    }
                    EngineAction::None => {}
                }
            }

            let _ = app.emit("state://tick", live_state);
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_main_window(app, None);
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            let db_path = resolve_db_path(app.handle());
            let db = Database::open(&db_path).expect("failed to open CloudTime SQLite");
            let today = Local::now().format("%Y-%m-%d").to_string();
            let daily_used = db.get_daily_used_sec(&today, true).unwrap_or(0);
            let blacklist_used = db.get_daily_blacklist_sec(&today).unwrap_or(0);
            let violations = db.count_violations_for_date(&today).unwrap_or(0);
            let boot_daily_limit_sec = db
                .get_settings()
                .map(|s| (s.daily_limit_min as u64).max(1) * 60)
                .unwrap_or(21600);
            let mut engine = TrackerEngine::new(today, daily_used, blacklist_used, violations);
            if daily_used >= boot_daily_limit_sec {
                engine.daily_limit_alerted = true;
            }

            app.manage(AppState {
                db: Mutex::new(db),
                engine: Mutex::new(engine),
                quitting: AtomicBool::new(false),
            });

            if let Some(main_win) = app.get_webview_window("main") {
                let app_clone = app.handle().clone();
                let win_clone = main_win.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        let state = app_clone.state::<AppState>();
                        if !state.quitting.load(Ordering::Relaxed) {
                            api.prevent_close();
                            let _ = win_clone.hide();
                        }
                    }
                });
            }

            tray::setup_tray(app.handle()).map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;
            ensure_floating_mascot(app.handle());
            spawn_tracker_loop(app.handle().clone());

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_live_state,
            commands::get_overview_stats,
            commands::get_deep_analytics,
            commands::get_app_drilldown,
            commands::get_evening_report,
            commands::get_settings,
            commands::update_settings,
            commands::upload_custom_mascot,
            commands::clear_custom_mascot,
            commands::list_rules,
            commands::add_rule,
            commands::delete_rule,
            commands::list_todos,
            commands::add_todo,
            commands::toggle_todo,
            commands::delete_todo,
            commands::start_rest,
            commands::dismiss_alert,
            commands::pause_tracking,
            commands::trigger_test_alert,
            commands::open_main_tab,
            commands::open_evening_report,
            commands::clear_history_data,
            commands::dismiss_blacklist_warning,
            commands::copy_report_image,
            commands::save_report_png,
            commands::get_runtime_info,
            commands::set_autostart_enabled,
            commands::export_user_data,
            commands::get_smart_insights,
            commands::overlay_ready
        ])
        .run(tauri::generate_context!())
        .expect("error while running CloudTime");
}
