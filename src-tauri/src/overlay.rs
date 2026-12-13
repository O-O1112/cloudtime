use crate::models::TrackerMode;
use crate::state::{lock_recover, AppState};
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

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FloatingBehavior {
    Dodge,
    Passthrough,
    Fixed,
}

impl FloatingBehavior {
    pub fn from_str(s: &str) -> Self {
        match s {
            "dodge" => Self::Dodge,
            "fixed" => Self::Fixed,
            _ => Self::Passthrough,
        }
    }
}

struct FloatingRuntime {
    enabled: bool,
    behavior: FloatingBehavior,
    home_x: i32,
    home_y: i32,
    curr_x: f64,
    curr_y: f64,
    target_x: f64,
    target_y: f64,
    dodged: bool,
    last_near_ms: i64,
    programmatic_move_until_ms: i64,
    last_prog_x: i32,
    last_prog_y: i32,
    was_lbutton_down: bool,
    drag_cooldown_until_ms: i64,
    last_ignore_cursor: bool,
    last_cursor_hover: bool,
    watcher_started: bool,
}

static FLOATING_RUNTIME: OnceLock<Mutex<FloatingRuntime>> = OnceLock::new();

fn floating_runtime() -> &'static Mutex<FloatingRuntime> {
    FLOATING_RUNTIME.get_or_init(|| {
        Mutex::new(FloatingRuntime {
            enabled: true,
            behavior: FloatingBehavior::Passthrough,
            home_x: 1220,
            home_y: 640,
            curr_x: 1220.0,
            curr_y: 640.0,
            target_x: 1220.0,
            target_y: 640.0,
            dodged: false,
            last_near_ms: 0,
            programmatic_move_until_ms: 0,
            last_prog_x: 1220,
            last_prog_y: 640,
            was_lbutton_down: false,
            drag_cooldown_until_ms: 0,
            last_ignore_cursor: false,
            last_cursor_hover: false,
            watcher_started: false,
        })
    })
}

pub fn rect_contains_cursor(
    rx: i32,
    ry: i32,
    rw: i32,
    rh: i32,
    pad: i32,
    cx: i32,
    cy: i32,
) -> bool {
    cx >= rx - pad && cx <= rx + rw + pad && cy >= ry - pad && cy <= ry + rh + pad
}

#[allow(clippy::too_many_arguments)]
pub fn compute_dodge_target(
    home_x: i32,
    home_y: i32,
    win_w: i32,
    win_h: i32,
    mon_x: i32,
    mon_y: i32,
    mon_w: i32,
    mon_h: i32,
) -> (i32, i32) {
    let margin = 12;
    let min_x = mon_x + margin;
    let max_x = (mon_x + mon_w - win_w - margin).max(min_x);
    let min_y = mon_y + margin;
    let max_y = (mon_y + mon_h - win_h - margin).max(min_y);

    let step_x = win_w + 18;
    let step_y = win_h + 12;

    if home_x - step_x >= min_x {
        return (home_x - step_x, home_y.clamp(min_y, max_y));
    }
    if home_y - step_y >= min_y {
        return (home_x.clamp(min_x, max_x), home_y - step_y);
    }
    if home_x + step_x <= max_x {
        return (home_x + step_x, home_y.clamp(min_y, max_y));
    }
    (home_x.clamp(min_x, max_x), (home_y + step_y).clamp(min_y, max_y))
}

#[cfg(windows)]
fn read_cursor_and_keys() -> Option<(i32, i32, bool, bool)> {
    use windows_sys::Win32::Foundation::POINT;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_CONTROL, VK_LBUTTON,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;

    unsafe {
        let mut pt = POINT { x: 0, y: 0 };
        if GetCursorPos(&mut pt) == 0 {
            return None;
        }
        let lbutton_down = (GetAsyncKeyState(VK_LBUTTON as i32) as u16 & 0x8000) != 0;
        let ctrl_down = (GetAsyncKeyState(VK_CONTROL as i32) as u16 & 0x8000) != 0;
        Some((pt.x, pt.y, lbutton_down, ctrl_down))
    }
}

#[cfg(not(windows))]
fn read_cursor_and_keys() -> Option<(i32, i32, bool, bool)> {
    None
}

fn spawn_floating_cursor_watcher(app: &AppHandle) {
    let should_spawn = {
        let mut rt = lock_recover(floating_runtime());
        if rt.watcher_started {
            false
        } else {
            rt.watcher_started = true;
            true
        }
    };
    if !should_spawn {
        return;
    }

    let app_c = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_millis(33));

        let Some(win) = app_c.get_webview_window("floating-mascot") else {
            continue;
        };

        let (mon_x, mon_y, mon_w, mon_h) = match win
            .current_monitor()
            .ok()
            .flatten()
            .or_else(|| app_c.primary_monitor().ok().flatten())
        {
            Some(mon) => {
                let p = mon.position();
                let s = mon.size();
                (p.x, p.y, s.width as i32, s.height as i32)
            }
            None => (0, 0, 1920, 1080),
        };
        let (win_w, win_h) = win
            .outer_size()
            .map(|s| (s.width.max(100) as i32, s.height.max(100) as i32))
            .unwrap_or((132, 152));

        let cursor_state = read_cursor_and_keys();
        let now = now_ms();

        let mut move_to: Option<(i32, i32)> = None;
        let mut set_ignore: Option<bool> = None;
        let mut dodged_event: Option<bool> = None;
        let mut hover_event: Option<bool> = None;

        {
            let mut rt = lock_recover(floating_runtime());
            if !rt.enabled {
                if rt.last_ignore_cursor {
                    rt.last_ignore_cursor = false;
                    let win_c = win.clone();
                    let _ = app_c.run_on_main_thread(move || {
                        let _ = win_c.set_ignore_cursor_events(false);
                    });
                }
                if rt.last_cursor_hover {
                    rt.last_cursor_hover = false;
                    let _ = app_c.emit("floating://hovered", false);
                }
                continue;
            }

            let lbutton_down = cursor_state.map(|(_, _, lb, _)| lb).unwrap_or(false);
            if rt.was_lbutton_down && !lbutton_down {
                rt.drag_cooldown_until_ms = now + 1500;
            }
            rt.was_lbutton_down = lbutton_down;

            match rt.behavior {
                FloatingBehavior::Fixed => {
                    if rt.last_ignore_cursor {
                        rt.last_ignore_cursor = false;
                        set_ignore = Some(false);
                    }
                    if rt.last_cursor_hover {
                        rt.last_cursor_hover = false;
                        hover_event = Some(false);
                    }
                    if rt.dodged {
                        rt.dodged = false;
                        dodged_event = Some(false);
                    }
                    rt.target_x = rt.home_x as f64;
                    rt.target_y = rt.home_y as f64;
                }
                FloatingBehavior::Passthrough => {
                    if rt.dodged {
                        rt.dodged = false;
                        dodged_event = Some(false);
                    }
                    if !lbutton_down {
                        rt.target_x = rt.home_x as f64;
                        rt.target_y = rt.home_y as f64;
                    }
                    let cursor_hover = cursor_state
                        .map(|(cx, cy, _, _)| {
                            rect_contains_cursor(
                                rt.curr_x.round() as i32,
                                rt.curr_y.round() as i32,
                                win_w,
                                win_h,
                                0,
                                cx,
                                cy,
                            )
                        })
                        .unwrap_or(false);
                    if rt.last_cursor_hover != cursor_hover {
                        rt.last_cursor_hover = cursor_hover;
                        hover_event = Some(cursor_hover);
                    }
                    let ctrl_down = cursor_state.map(|(_, _, _, ctrl)| ctrl).unwrap_or(false);
                    // Keep cursor interaction active if Ctrl was released mid-drag while left button is still held.
                    let want_ignore = if !rt.last_ignore_cursor && lbutton_down && cursor_hover {
                        false
                    } else {
                        !ctrl_down
                    };
                    if rt.last_ignore_cursor != want_ignore {
                        rt.last_ignore_cursor = want_ignore;
                        set_ignore = Some(want_ignore);
                    }
                }
                FloatingBehavior::Dodge => {
                    if rt.last_ignore_cursor {
                        rt.last_ignore_cursor = false;
                        set_ignore = Some(false);
                    }
                    if rt.last_cursor_hover {
                        rt.last_cursor_hover = false;
                        hover_event = Some(false);
                    }

                    if lbutton_down {
                        rt.target_x = rt.curr_x;
                        rt.target_y = rt.curr_y;
                        rt.programmatic_move_until_ms = 0;
                    } else if let Some((cx, cy, _lb, _ctrl)) = cursor_state {
                        let near_home =
                            rect_contains_cursor(rt.home_x, rt.home_y, win_w, win_h, 10, cx, cy);
                        let near_curr = rect_contains_cursor(
                            rt.curr_x.round() as i32,
                            rt.curr_y.round() as i32,
                            win_w,
                            win_h,
                            10,
                            cx,
                            cy,
                        );

                        if !rt.dodged {
                            if near_home && now >= rt.drag_cooldown_until_ms {
                                let (tx, ty) = compute_dodge_target(
                                    rt.home_x, rt.home_y, win_w, win_h, mon_x, mon_y, mon_w, mon_h,
                                );
                                rt.dodged = true;
                                rt.target_x = tx as f64;
                                rt.target_y = ty as f64;
                                rt.last_near_ms = now;
                                dodged_event = Some(true);
                            }
                        } else if near_home || near_curr {
                            rt.last_near_ms = now;
                        } else if now - rt.last_near_ms >= 1400 {
                            rt.dodged = false;
                            rt.target_x = rt.home_x as f64;
                            rt.target_y = rt.home_y as f64;
                            dodged_event = Some(false);
                        }
                    }
                }
            }

            if !lbutton_down {
                let dx = rt.target_x - rt.curr_x;
                let dy = rt.target_y - rt.curr_y;
                if dx.abs() >= 1.0 || dy.abs() >= 1.0 {
                    if dx.abs() < 2.0 && dy.abs() < 2.0 {
                        rt.curr_x = rt.target_x;
                        rt.curr_y = rt.target_y;
                    } else {
                        rt.curr_x += dx * 0.28;
                        rt.curr_y += dy * 0.28;
                    }
                    let nx = rt.curr_x.round() as i32;
                    let ny = rt.curr_y.round() as i32;
                    rt.last_prog_x = nx;
                    rt.last_prog_y = ny;
                    rt.programmatic_move_until_ms = now + 350;
                    move_to = Some((nx, ny));
                }
            }
        }

        if let Some(ignore) = set_ignore {
            let win_c = win.clone();
            let _ = app_c.run_on_main_thread(move || {
                let _ = win_c.set_ignore_cursor_events(ignore);
            });
        }
        if let Some(is_dodged) = dodged_event {
            let _ = app_c.emit("floating://dodged", is_dodged);
        }
        if let Some(is_hovered) = hover_event {
            let _ = app_c.emit("floating://hovered", is_hovered);
        }
        if let Some((nx, ny)) = move_to {
            let win_c = win.clone();
            let _ = app_c.run_on_main_thread(move || {
                if let Ok(mut rt) = floating_runtime().lock() {
                    rt.last_prog_x = nx;
                    rt.last_prog_y = ny;
                    rt.programmatic_move_until_ms = now_ms() + 350;
                }
                let _ = win_c.set_position(PhysicalPosition::new(nx, ny));
                if let Ok(mut rt) = floating_runtime().lock() {
                    rt.programmatic_move_until_ms = now_ms() + 350;
                }
            });
        }
    });
}

pub fn ensure_floating_mascot(app: &AppHandle) {
    let (enabled, behavior_str, raw_x, raw_y) = {
        let state = app.state::<AppState>();
        match state.get_settings_cached() {
            Ok(s) => (s.floating_enabled, s.floating_behavior, s.floating_x, s.floating_y),
            Err(_) => (true, "passthrough".to_string(), 1220, 640),
        }
    };
    let (fx, fy) = sanitize_floating_coords(app, raw_x, raw_y);
    let behavior = FloatingBehavior::from_str(&behavior_str);

    {
        let mut rt = lock_recover(floating_runtime());
        rt.enabled = enabled;
        rt.behavior = behavior;
        rt.home_x = fx;
        rt.home_y = fy;
        if !rt.dodged {
            rt.target_x = fx as f64;
            rt.target_y = fy as f64;
        }
    }

    if !enabled {
        let app_c = app.clone();
        let _ = app.run_on_main_thread(move || {
            if let Some(win) = app_c.get_webview_window("floating-mascot") {
                let _ = win.hide();
            }
        });
        return;
    }

    spawn_floating_cursor_watcher(app);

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
        let _guard = lock_recover(&WINDOW_BUILD_LOCK);
        if let Some(win) = app_c.get_webview_window("floating-mascot") {
            if let Ok(mut rt) = floating_runtime().lock() {
                rt.curr_x = fx as f64;
                rt.curr_y = fy as f64;
                rt.target_x = fx as f64;
                rt.target_y = fy as f64;
                rt.last_prog_x = fx;
                rt.last_prog_y = fy;
                rt.programmatic_move_until_ms = now_ms() + 350;
            }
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
            if let Ok(mut rt) = floating_runtime().lock() {
                rt.curr_x = fx as f64;
                rt.curr_y = fy as f64;
                rt.target_x = fx as f64;
                rt.target_y = fy as f64;
                rt.last_prog_x = fx;
                rt.last_prog_y = fy;
                rt.programmatic_move_until_ms = now_ms() + 350;
            }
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
                    let user_dragging = read_cursor_and_keys()
                        .map(|(_, _, lb, _)| lb)
                        .unwrap_or(false);
                    if let Ok(mut rt) = floating_runtime().lock() {
                        let is_prog = t <= rt.programmatic_move_until_ms
                            || ((pos.x - rt.last_prog_x).abs() <= 3
                                && (pos.y - rt.last_prog_y).abs() <= 3);
                        if !user_dragging && is_prog {
                            return;
                        }
                        rt.home_x = pos.x;
                        rt.home_y = pos.y;
                        rt.curr_x = pos.x as f64;
                        rt.curr_y = pos.y as f64;
                        rt.target_x = pos.x as f64;
                        rt.target_y = pos.y as f64;
                        rt.dodged = false;
                        rt.drag_cooldown_until_ms = t + 1500;
                    }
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
                    state.invalidate_settings_cache();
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
        let _guard = lock_recover(&WINDOW_BUILD_LOCK);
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
            format!("{}-0", label_prefix),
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
        let _guard = lock_recover(&WINDOW_BUILD_LOCK);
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
        let is_en = app_c
            .state::<AppState>()
            .get_settings_cached()
            .map(|s| s.locale == "en")
            .unwrap_or(false);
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
        let quitting = app_c.state::<AppState>().quitting.load(Ordering::Relaxed);
        for (label, win) in app_c.webview_windows() {
            if label.starts_with("alert-") {
                let _ = win.hide();
                if quitting {
                    let _ = win.destroy();
                }
            }
        }
    });
}

fn load_settings_or_default(state: &AppState) -> crate::models::AppSettings {
    state.get_settings_cached().unwrap_or_else(|_| crate::models::AppSettings {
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
        floating_behavior: "passthrough".to_string(),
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
        let db = lock_recover(&state.db);
        let mut engine = lock_recover(&state.engine);
        let settings = load_settings_or_default(&state);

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
        let db = lock_recover(&state.db);
        let mut engine = lock_recover(&state.engine);
        let settings = load_settings_or_default(&state);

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
        let _guard = lock_recover(&WINDOW_BUILD_LOCK);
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
        let quitting = app_c.state::<AppState>().quitting.load(Ordering::Relaxed);
        for (label, win) in app_c.webview_windows() {
            if label.starts_with("blacklist-warn-") {
                let _ = win.hide();
                if quitting {
                    let _ = win.destroy();
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_compute_dodge_target_prefers_left_then_stays_in_bounds() {
        // Bottom-right resting spot on 1920x1080 -> hops left cleanly
        let (tx, ty) = compute_dodge_target(1740, 880, 132, 152, 0, 0, 1920, 1080);
        assert_eq!(tx, 1740 - 150);
        assert_eq!(ty, 880);

        // Near bottom-left edge (can't hop left) -> hops up safely
        let (tx2, ty2) = compute_dodge_target(20, 880, 132, 152, 0, 0, 1920, 1080);
        assert_eq!(tx2, 20);
        assert!(ty2 < 880 && ty2 >= 12);

        // Top-left corner (can't hop left or up) -> hops right cleanly
        let (tx3, ty3) = compute_dodge_target(20, 20, 132, 152, 0, 0, 1920, 1080);
        assert!(tx3 > 20 && tx3 + 132 <= 1908);
        assert_eq!(ty3, 20);
    }

    #[test]
    fn test_rect_contains_cursor_and_behavior_parsing() {
        assert!(rect_contains_cursor(100, 100, 132, 152, 14, 90, 150));
        assert!(!rect_contains_cursor(100, 100, 132, 152, 14, 50, 150));
        assert_eq!(FloatingBehavior::from_str("passthrough"), FloatingBehavior::Passthrough);
        assert_eq!(FloatingBehavior::from_str(""), FloatingBehavior::Passthrough);
        assert_eq!(FloatingBehavior::from_str("fixed"), FloatingBehavior::Fixed);
        assert_eq!(FloatingBehavior::from_str("dodge"), FloatingBehavior::Dodge);
    }
}
