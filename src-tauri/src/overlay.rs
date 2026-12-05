use crate::models::TrackerMode;
use crate::state::AppState;
use chrono::Local;
use std::collections::HashMap;
use std::sync::atomic::{AtomicI64, Ordering};
use std::sync::{Mutex, OnceLock};
use tauri::{
    window::Color, AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, Position, Size,
    WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

// Serializes off-main-thread WebviewWindow creation so concurrent triggers never race on labels.
static WINDOW_BUILD_LOCK: Mutex<()> = Mutex::new(());
static TRAY_LAST_SHOWN_MS: AtomicI64 = AtomicI64::new(0);
static TRAY_LAST_HIDDEN_MS: AtomicI64 = AtomicI64::new(0);

type OverlayGeom = (PhysicalPosition<i32>, PhysicalSize<u32>, f64);
static OVERLAY_PENDING: OnceLock<Mutex<HashMap<String, (Option<OverlayGeom>, bool, bool)>>> =
    OnceLock::new();

fn pending_overlays() -> &'static Mutex<HashMap<String, (Option<OverlayGeom>, bool, bool)>> {
    OVERLAY_PENDING.get_or_init(|| Mutex::new(HashMap::new()))
}

fn now_ms() -> i64 {
    Local::now().timestamp_millis()
}

fn sanitize_floating_coords(app: &AppHandle, raw_x: i32, raw_y: i32) -> (i32, i32) {
    let mut x = if raw_x < -100 { 1220 } else { raw_x };
    let mut y = if raw_y < -100 { 640 } else { raw_y };
    if let Ok(Some(mon)) = app.primary_monitor() {
        let pos = mon.position();
        let size = mon.size();
        let max_x = pos.x + size.width as i32 - 80;
        let max_y = pos.y + size.height as i32 - 80;
        if x < pos.x - 40 || x > max_x || y < pos.y - 40 || y > max_y {
            x = (pos.x + size.width as i32 - 180).max(pos.x + 20);
            y = (pos.y + size.height as i32 - 220).max(pos.y + 20);
        }
    }
    (x, y)
}

pub fn show_main_window(app: &AppHandle, tab: Option<&str>) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        if let Some(t) = tab {
            let _ = app.emit("ui://navigate", t.to_string());
        }
    }
}

pub fn ensure_floating_mascot(app: &AppHandle) {
    let (enabled, raw_x, raw_y) = {
        let state = app.state::<AppState>();
        let db = state.db.lock().unwrap();
        match db.get_settings() {
            Ok(s) => (s.floating_enabled, s.floating_x, s.floating_y),
            Err(_) => (true, 1220, 640),
        }
    };
    let (fx, fy) = sanitize_floating_coords(app, raw_x, raw_y);

    if !enabled {
        let app_c = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_c.get_webview_window("floating-mascot") {
                let _ = win.hide();
            }
        });
        return;
    }

    if app.get_webview_window("floating-mascot").is_some() {
        let app_c = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_c.get_webview_window("floating-mascot") {
                let _ = win.show();
            }
        });
        return;
    }

    // Never call WebviewWindowBuilder::build() inside a sync command or main-thread event handler on Windows.
    let app_c = app.clone();
    std::thread::spawn(move || {
        let _guard = WINDOW_BUILD_LOCK.lock().unwrap();
        if let Some(win) = app_c.get_webview_window("floating-mascot") {
            let _ = win.set_position(PhysicalPosition::new(fx, fy));
            let _ = win.show();
            return;
        }

        let builder = WebviewWindowBuilder::new(
            &app_c,
            "floating-mascot",
            WebviewUrl::App("index.html?view=floating".into()),
        )
        .title("CloudTime Mascot")
        .visible(false)
        .inner_size(132.0, 152.0)
        .transparent(true)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false);

        if let Ok(win) = builder.build() {
            let _ = win.set_position(PhysicalPosition::new(fx, fy));
            let _ = win.show();
            let app_clone = app_c.clone();
            let last_saved = std::sync::Arc::new(Mutex::new((fx, fy, now_ms())));
            win.on_window_event(move |event| match event {
                WindowEvent::Moved(pos) => {
                    if pos.x < -150 || pos.y < -150 {
                        return;
                    }
                    let t = now_ms();
                    if let Ok(mut prev) = last_saved.lock() {
                        if (pos.x - prev.0).abs() < 8
                            && (pos.y - prev.1).abs() < 8
                            || t - prev.2 < 250
                        {
                            return;
                        }
                        *prev = (pos.x, pos.y, t);
                    }
                    let state = app_clone.state::<AppState>();
                    if let Ok(db) = state.db.lock() {
                        let _ = db.set_setting("floating_x", &pos.x.to_string());
                        let _ = db.set_setting("floating_y", &pos.y.to_string());
                    };
                }
                WindowEvent::CloseRequested { api, .. } => {
                    let state = app_clone.state::<AppState>();
                    if !state.quitting.load(Ordering::Relaxed) {
                        api.prevent_close();
                    }
                }
                _ => {}
            });
        }
    });
}

pub fn toggle_tray_popover(app: &AppHandle) {
    if now_ms() - TRAY_LAST_HIDDEN_MS.load(Ordering::Relaxed) < 300 {
        return;
    }

    if let Some(win) = app.get_webview_window("tray-popover") {
        let app_c = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(w) = app_c.get_webview_window("tray-popover") {
                if w.is_visible().unwrap_or(false) {
                    TRAY_LAST_HIDDEN_MS.store(now_ms(), Ordering::Relaxed);
                    let _ = w.hide();
                } else {
                    position_tray_popover(&w, &app_c);
                    TRAY_LAST_SHOWN_MS.store(now_ms(), Ordering::Relaxed);
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        });
        let _ = win;
        return;
    }

    let app_c = app.clone();
    std::thread::spawn(move || {
        let _guard = WINDOW_BUILD_LOCK.lock().unwrap();
        if let Some(win) = app_c.get_webview_window("tray-popover") {
            position_tray_popover(&win, &app_c);
            TRAY_LAST_SHOWN_MS.store(now_ms(), Ordering::Relaxed);
            let _ = win.show();
            let _ = win.set_focus();
            return;
        }

        let builder = WebviewWindowBuilder::new(
            &app_c,
            "tray-popover",
            WebviewUrl::App("index.html?view=tray".into()),
        )
        .title("CloudTime Quick View")
        .visible(false)
        .inner_size(356.0, 470.0)
        .transparent(true)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(false);

        if let Ok(win) = builder.build() {
            position_tray_popover(&win, &app_c);
            TRAY_LAST_SHOWN_MS.store(now_ms(), Ordering::Relaxed);
            let _ = win.show();
            let _ = win.set_focus();
            let win_clone = win.clone();
            let app_clone = app_c.clone();
            win.on_window_event(move |event| match event {
                WindowEvent::Focused(false) => {
                    let t = now_ms();
                    if t - TRAY_LAST_SHOWN_MS.load(Ordering::Relaxed) > 250 {
                        TRAY_LAST_HIDDEN_MS.store(t, Ordering::Relaxed);
                        let _ = win_clone.hide();
                    }
                }
                WindowEvent::CloseRequested { api, .. } => {
                    let state = app_clone.state::<AppState>();
                    if !state.quitting.load(Ordering::Relaxed) {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                }
                _ => {}
            });
        }
    });
}

fn position_tray_popover(win: &tauri::WebviewWindow, app: &AppHandle) {
    if let Ok(Some(mon)) = app.primary_monitor() {
        let size = mon.size();
        let pos = mon.position();
        let scale = mon.scale_factor();
        let w = (356.0 * scale) as i32;
        let h = (470.0 * scale) as i32;
        let x = pos.x + size.width as i32 - w - (18.0 * scale) as i32;
        let y = pos.y + size.height as i32 - h - (62.0 * scale) as i32;
        let _ = win.set_position(PhysicalPosition::new(x, y));
    }
}

pub fn show_alert_overlays(app: &AppHandle) {
    spawn_fullscreen_across_monitors(app, "alert", "alert", true);
}

fn spawn_fullscreen_across_monitors(
    app: &AppHandle,
    label_prefix: &str,
    view_name: &str,
    is_break_alert: bool,
) {
    let monitors = app.available_monitors().unwrap_or_default();
    if monitors.is_empty() {
        create_single_fullscreen_window(
            app,
            label_prefix.to_string(),
            view_name.to_string(),
            None,
            true,
            is_break_alert,
        );
        return;
    }
    for (idx, mon) in monitors.iter().enumerate() {
        let label = format!("{}-{}", label_prefix, idx);
        let geom = Some((*mon.position(), *mon.size(), mon.scale_factor()));
        create_single_fullscreen_window(
            app,
            label,
            view_name.to_string(),
            geom,
            idx == 0,
            is_break_alert,
        );
    }
}

fn is_overlay_still_active(app: &AppHandle, is_break_alert: bool) -> bool {
    let state = app.state::<AppState>();
    let Ok(engine) = state.engine.lock() else {
        return false;
    };
    if is_break_alert {
        matches!(engine.mode, TrackerMode::Alerting | TrackerMode::Resting)
    } else {
        engine.blacklist_warning_active
    }
}

fn reveal_overlay_window(
    app: &AppHandle,
    win: &tauri::WebviewWindow,
    geom: Option<(PhysicalPosition<i32>, PhysicalSize<u32>, f64)>,
    is_primary: bool,
) {
    if let Some((pos, size, _)) = geom {
        let _ = win.set_position(Position::Physical(pos));
        let _ = win.set_size(Size::Physical(size));
    } else {
        let _ = win.set_fullscreen(true);
    }
    let _ = win.set_always_on_top(true);
    let _ = win.show();
    if is_primary {
        let _ = win.set_focus();
        let _ = app.emit("ui://focus-overlay", ());
    }
}

fn create_single_fullscreen_window(
    app: &AppHandle,
    label: String,
    view_name: String,
    geom: Option<(PhysicalPosition<i32>, PhysicalSize<u32>, f64)>,
    is_primary: bool,
    is_break_alert: bool,
) {
    if app.get_webview_window(&label).is_some() {
        let app_c = app.clone();
        let label_c = label.clone();
        let _ = app.run_on_main_thread(move || {
            if is_overlay_still_active(&app_c, is_break_alert) {
                if let Some(existing) = app_c.get_webview_window(&label_c) {
                    reveal_overlay_window(&app_c, &existing, geom, is_primary);
                }
            }
        });
        return;
    }

    let app_c = app.clone();
    std::thread::spawn(move || {
        let _guard = WINDOW_BUILD_LOCK.lock().unwrap();
        if app_c.get_webview_window(&label).is_some() {
            let app_r = app_c.clone();
            let label_r = label.clone();
            let _ = app_c.run_on_main_thread(move || {
                if is_overlay_still_active(&app_r, is_break_alert) {
                    if let Some(existing) = app_r.get_webview_window(&label_r) {
                        reveal_overlay_window(&app_r, &existing, geom, is_primary);
                    }
                }
            });
            return;
        }

        let url = format!(
            "index.html?view={}&primary={}",
            view_name,
            if is_primary { "1" } else { "0" }
        );
        let is_en = {
            let state = app_c.state::<AppState>();
            let res = state
                .db
                .lock()
                .ok()
                .and_then(|db| db.get_settings().ok())
                .map(|s| s.locale == "en")
                .unwrap_or(false);
            res
        };
        let title = if is_break_alert {
            "CloudTime Reminder"
        } else if is_en {
            "CloudTime Blacklist Warning"
        } else {
            "CloudTime 黑名單警告"
        };

        if let Ok(mut pending) = pending_overlays().lock() {
            pending.insert(label.clone(), (geom, is_primary, is_break_alert));
        }

        let mut builder = WebviewWindowBuilder::new(&app_c, &label, WebviewUrl::App(url.into()))
            .title(title)
            .visible(false)
            .background_color(Color(15, 23, 42, 255))
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false);

        if let Some((pos, size, scale)) = geom {
            let lw = size.width as f64 / scale;
            let lh = size.height as f64 / scale;
            builder = builder
                .position(pos.x as f64 / scale, pos.y as f64 / scale)
                .inner_size(lw, lh);
        }

        if let Ok(win) = builder.build() {
            let app_clone = app_c.clone();
            win.on_window_event(move |event| {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let state = app_clone.state::<AppState>();
                    if !state.quitting.load(Ordering::Relaxed) {
                        api.prevent_close();
                        if is_break_alert {
                            handle_dismiss_alert(&app_clone, "alt_f4");
                        } else {
                            handle_dismiss_blacklist_warning(&app_clone, "alt_f4");
                        }
                    }
                }
            });
        }
    });
}

pub fn handle_overlay_ready(app: &AppHandle, label: &str) {
    let meta = pending_overlays()
        .lock()
        .ok()
        .and_then(|map| map.get(label).copied());
    let (geom, is_primary, is_break_alert) = meta.unwrap_or_else(|| {
        let is_break = label.starts_with("alert-");
        let is_prim = label.ends_with("-0");
        (None, is_prim, is_break)
    });

    let app_c = app.clone();
    let label_c = label.to_string();
    let _ = app.run_on_main_thread(move || {
        if let Some(win) = app_c.get_webview_window(&label_c) {
            if is_overlay_still_active(&app_c, is_break_alert) {
                reveal_overlay_window(&app_c, &win, geom, is_primary);
            } else {
                let _ = win.hide();
                let _ = win.destroy();
            }
        }
    });
}

pub fn close_alert_overlays(app: &AppHandle) {
    if let Ok(mut pending) = pending_overlays().lock() {
        pending.retain(|k, _| !k.starts_with("alert-"));
    }
    let app_c = app.clone();
    let _ = app.run_on_main_thread(move || {
        for (label, win) in app_c.webview_windows() {
            if label.starts_with("alert-") {
                let _ = win.hide();
                let _ = win.destroy();
            }
        }
    });
}

fn load_settings_or_default(db: &crate::db::Database) -> crate::models::AppSettings {
    db.get_settings().unwrap_or_else(|_| crate::models::AppSettings {
        daily_limit_min: 360,
        session_min: 45,
        rest_min: 5,
        snooze_min: 5,
        idle_threshold_sec: 180,
        report_time: "22:00".to_string(),
        last_report_date: "".to_string(),
        custom_dialogue: "時間到囉！".to_string(),
        custom_mascot_data_url: None,
        floating_enabled: true,
        floating_x: 1220,
        floating_y: 640,
        whitelist_counts_for_break: true,
        blacklist_warning_enabled: true,
        smart_flow_protection: true,
        onboarding_completed: true,
        locale: "zh-TW".to_string(),
        redact_keywords: vec![],
    })
}

pub fn handle_dismiss_alert(app: &AppHandle, method: &str) {
    let state = app.state::<AppState>();
    let now = Local::now().timestamp();
    let date_key = Local::now().format("%Y-%m-%d").to_string();

    let (should_close, recorded_violation, live) = {
        let db = state.db.lock().unwrap();
        let mut engine = state.engine.lock().unwrap();
        let settings = load_settings_or_default(&db);

        let trigger_app = if engine.last_trigger_app.is_empty() {
            engine.active_app.clone()
        } else {
            engine.last_trigger_app.clone()
        };
        let trigger_title = if engine.last_trigger_title.is_empty() {
            engine.active_title.clone()
        } else {
            engine.last_trigger_title.clone()
        };

        if engine.mode == TrackerMode::Alerting {
            let vid = db
                .record_violation(
                    &date_key,
                    now,
                    &trigger_app,
                    &trigger_title,
                    method,
                )
                .unwrap_or(0);
            engine.dismiss_with_violation(vid, settings.snooze_min);
            (true, true, engine.to_live_state(&settings))
        } else if engine.mode == TrackerMode::Resting {
            let vid = db
                .record_violation(
                    &date_key,
                    now,
                    &trigger_app,
                    &trigger_title,
                    method,
                )
                .unwrap_or(0);
            engine.end_rest_early(vid);
            (true, true, engine.to_live_state(&settings))
        } else {
            (true, false, engine.to_live_state(&settings))
        }
    };

    if should_close {
        close_alert_overlays(app);
        let _ = app.emit("state://tick", live);
        if recorded_violation {
            let _ = app.emit("violations://updated", ());
        }
    }
}

pub fn handle_dismiss_blacklist_warning(app: &AppHandle, method: &str) {
    let state = app.state::<AppState>();
    let now = Local::now().timestamp();
    let date_key = Local::now().format("%Y-%m-%d").to_string();

    let (recorded_violation, live) = {
        let db = state.db.lock().unwrap();
        let mut engine = state.engine.lock().unwrap();
        let settings = load_settings_or_default(&db);

        if engine.blacklist_warning_active {
            let trigger_app = if engine.last_trigger_app.is_empty() {
                engine.active_app.clone()
            } else {
                engine.last_trigger_app.clone()
            };
            let trigger_title = if engine.last_trigger_title.is_empty() {
                engine.active_title.clone()
            } else {
                engine.last_trigger_title.clone()
            };
            let vid = db
                .record_violation(
                    &date_key,
                    now,
                    &trigger_app,
                    &trigger_title,
                    method,
                )
                .unwrap_or(0);
            engine.blacklist_warning_active = false;
            engine.blacklist_warn_cooldown_sec = 120;
            engine.today_violations += 1;
            engine.active_violation_id = Some(vid);
            engine.post_violation_active = true;
            (true, engine.to_live_state(&settings))
        } else {
            (false, engine.to_live_state(&settings))
        }
    };

    close_blacklist_warning(app);
    let _ = app.emit("state://tick", live);
    if recorded_violation {
        let _ = app.emit("violations://updated", ());
    }
}

pub fn show_evening_report_window(app: &AppHandle) {
    if app.get_webview_window("evening-report").is_some() {
        let app_c = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_c.get_webview_window("evening-report") {
                let _ = win.show();
                let _ = win.set_focus();
            }
        });
        return;
    }

    let app_c = app.clone();
    std::thread::spawn(move || {
        let _guard = WINDOW_BUILD_LOCK.lock().unwrap();
        if let Some(win) = app_c.get_webview_window("evening-report") {
            let _ = win.show();
            let _ = win.set_focus();
            return;
        }

        let builder = WebviewWindowBuilder::new(
            &app_c,
            "evening-report",
            WebviewUrl::App("index.html?view=report".into()),
        )
        .title("CloudTime 本日戰績單")
        .visible(false)
        .inner_size(450.0, 720.0)
        .center()
        .resizable(false)
        .always_on_top(true);

        if let Ok(win) = builder.build() {
            let _ = win.show();
            let _ = win.set_focus();
        }
    });
}

pub fn show_blacklist_warning(app: &AppHandle) {
    spawn_fullscreen_across_monitors(app, "blacklist-warn", "blacklist-warning", false);
}

pub fn close_blacklist_warning(app: &AppHandle) {
    {
        let state = app.state::<AppState>();
        if let Ok(mut engine) = state.engine.lock() {
            engine.blacklist_warning_active = false;
        };
    }
    if let Ok(mut pending) = pending_overlays().lock() {
        pending.retain(|k, _| !k.starts_with("blacklist-warn-"));
    }
    let app_c = app.clone();
    let _ = app.run_on_main_thread(move || {
        for (label, win) in app_c.webview_windows() {
            if label.starts_with("blacklist-warn-") {
                let _ = win.hide();
                let _ = win.destroy();
            }
        }
    });
}
