use crate::overlay::{ensure_floating_mascot, show_evening_report_window, show_main_window, toggle_tray_popover};
use crate::state::AppState;
use std::sync::atomic::Ordering;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

fn build_tray_menu(app: &AppHandle, is_en: bool) -> Result<Menu<Wry>, String> {
    let show_item = MenuItem::with_id(
        app,
        "tray_show",
        if is_en { "Open Dashboard" } else { "開啟儀表板" },
        true,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let report_item = MenuItem::with_id(
        app,
        "tray_report",
        if is_en { "Evening Report" } else { "查看本日戰績單" },
        true,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let float_item = MenuItem::with_id(
        app,
        "tray_float",
        if is_en {
            "Toggle Floating Mascot"
        } else {
            "切換桌面懸浮吉祥物"
        },
        true,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;
    let quit_item = MenuItem::with_id(
        app,
        "tray_quit",
        if is_en { "Quit CloudTime" } else { "結束 CloudTime" },
        true,
        None::<&str>,
    )
    .map_err(|e| e.to_string())?;

    Menu::with_items(app, &[&show_item, &report_item, &float_item, &quit_item])
        .map_err(|e| e.to_string())
}

pub fn refresh_tray_locale(app: &AppHandle, locale: &str) {
    let is_en = locale == "en";
    if let Some(tray) = app.tray_by_id("cloudtime-tray") {
        if let Ok(menu) = build_tray_menu(app, is_en) {
            let _ = tray.set_menu(Some(menu));
        }
        let tooltip = if is_en {
            "CloudTime Screen Time Assistant"
        } else {
            "CloudTime 螢幕時間小助手"
        };
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

pub fn setup_tray(app: &AppHandle) -> Result<(), String> {
    let is_en = {
        let state = app.state::<AppState>();
        let res = state
            .db
            .lock()
            .ok()
            .and_then(|db| db.get_settings().ok())
            .map(|s| s.locale == "en")
            .unwrap_or(false);
        res
    };
    let menu = build_tray_menu(app, is_en)?;

    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or_else(|| "缺少預設視窗圖示".to_string())?;

    TrayIconBuilder::with_id("cloudtime-tray")
        .icon(icon)
        .tooltip(if is_en {
            "CloudTime Screen Time Assistant"
        } else {
            "CloudTime 螢幕時間小助手"
        })
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "tray_show" => show_main_window(app, Some("overview")),
            "tray_report" => show_evening_report_window(app),
            "tray_float" => {
                {
                    let state = app.state::<AppState>();
                    let db = state.db.lock().unwrap();
                    if let Ok(s) = db.get_settings() {
                        let next = if s.floating_enabled { "false" } else { "true" };
                        let _ = db.set_setting("floating_enabled", next);
                    }
                }
                ensure_floating_mascot(app);
            }
            "tray_quit" => {
                let state = app.state::<AppState>();
                state.quitting.store(true, Ordering::Relaxed);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle_tray_popover(tray.app_handle());
            }
        })
        .build(app)
        .map_err(|e| e.to_string())?;

    Ok(())
}
