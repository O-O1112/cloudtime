use crate::models::{
    AppCategory, AppSettings, DeepAnalytics, DrilldownItem, EveningReport, LiveState, OverviewStats,
    RuleImportSummary, RuleItem, RuntimeInfo, SettingsPatch, SmartInsights, TodoItem,
};
use crate::overlay::{
    close_blacklist_warning, ensure_floating_mascot, handle_dismiss_alert,
    handle_dismiss_blacklist_warning, show_alert_overlays, show_evening_report_window,
    show_main_window,
};
use crate::rules::TrackerEngine;
use crate::security::{decode_png_base64, validate_and_encode_mascot_image};
use crate::state::{lock_recover, AppState};
use chrono::Local;
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub fn get_live_state(state: State<'_, AppState>) -> Result<LiveState, String> {
    let settings = state.get_settings_cached()?;
    let engine = lock_recover(&state.engine);
    Ok(engine.to_live_state(&settings))
}

#[tauri::command]
pub fn get_overview_stats(
    date_key: Option<String>,
    state: State<'_, AppState>,
) -> Result<OverviewStats, String> {
    let _ = state.flush_activity_buffer();
    let dk = date_key.unwrap_or_else(|| Local::now().format("%Y-%m-%d").to_string());
    let db = lock_recover(&state.db);
    db.get_overview_stats(&dk)
}

#[tauri::command]
pub fn get_deep_analytics(
    range_days: u32,
    state: State<'_, AppState>,
) -> Result<DeepAnalytics, String> {
    let _ = state.flush_activity_buffer();
    let db = lock_recover(&state.db);
    db.get_deep_analytics(range_days)
}

#[tauri::command]
pub fn get_app_drilldown(
    app_name: String,
    range_days: u32,
    state: State<'_, AppState>,
) -> Result<Vec<DrilldownItem>, String> {
    let _ = state.flush_activity_buffer();
    let db = lock_recover(&state.db);
    db.get_app_drilldown(&app_name, range_days)
}

#[tauri::command]
pub fn get_evening_report(
    date_key: Option<String>,
    state: State<'_, AppState>,
) -> Result<EveningReport, String> {
    let _ = state.flush_activity_buffer();
    let dk = date_key.unwrap_or_else(|| Local::now().format("%Y-%m-%d").to_string());
    let db = lock_recover(&state.db);
    db.get_evening_report(&dk)
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    state.get_settings_cached()
}

#[tauri::command]
pub async fn update_settings(
    patch: SettingsPatch,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AppSettings, String> {
    let updated = {
        let db = lock_recover(&state.db);
        db.update_settings(&patch)?
    };
    state.set_settings_cache(updated.clone());
    if patch.floating_enabled.is_some() || patch.floating_behavior.is_some() {
        ensure_floating_mascot(&app);
    }
    if patch.locale.is_some() {
        crate::tray::refresh_tray_locale(&app, &updated.locale);
    }
    let _ = app.emit("settings://updated", updated.clone());
    let live = {
        let engine = lock_recover(&state.engine);
        engine.to_live_state(&updated)
    };
    let _ = app.emit("state://tick", live);
    Ok(updated)
}

#[tauri::command]
pub fn upload_custom_mascot(
    bytes: Vec<u8>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AppSettings, String> {
    let data_url = validate_and_encode_mascot_image(&bytes)?;
    let updated = {
        let db = lock_recover(&state.db);
        db.set_setting("custom_mascot_data_url", &data_url)?;
        db.get_settings()?
    };
    state.set_settings_cache(updated.clone());
    let _ = app.emit("settings://updated", updated.clone());
    Ok(updated)
}

#[tauri::command]
pub fn clear_custom_mascot(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AppSettings, String> {
    let updated = {
        let db = lock_recover(&state.db);
        db.set_setting("custom_mascot_data_url", "")?;
        db.get_settings()?
    };
    state.set_settings_cache(updated.clone());
    let _ = app.emit("settings://updated", updated.clone());
    Ok(updated)
}

#[tauri::command]
pub fn list_rules(state: State<'_, AppState>) -> Result<Vec<RuleItem>, String> {
    state.get_rules_cached()
}

#[tauri::command]
pub fn add_rule(
    pattern: String,
    match_type: String,
    category: AppCategory,
    state: State<'_, AppState>,
) -> Result<RuleItem, String> {
    let item = {
        let db = lock_recover(&state.db);
        db.add_rule(&pattern, &match_type, category)?
    };
    state.invalidate_rules_cache();
    Ok(item)
}

#[tauri::command]
pub fn delete_rule(id: i64, state: State<'_, AppState>) -> Result<(), String> {
    {
        let db = lock_recover(&state.db);
        db.delete_rule(id)?;
    }
    state.invalidate_rules_cache();
    Ok(())
}

#[tauri::command]
pub fn export_rules_json(state: State<'_, AppState>) -> Result<String, String> {
    let db = lock_recover(&state.db);
    db.export_rules_json()
}

#[tauri::command]
pub fn import_rules_json(
    raw_json: String,
    state: State<'_, AppState>,
) -> Result<RuleImportSummary, String> {
    if raw_json.len() > 512 * 1024 {
        return Err("規則檔案過大（上限 512 KB）".to_string());
    }
    let summary = {
        let db = lock_recover(&state.db);
        db.import_rules_json(&raw_json)?
    };
    state.invalidate_rules_cache();
    Ok(summary)
}

#[tauri::command]
pub fn list_todos(
    include_completed: bool,
    state: State<'_, AppState>,
) -> Result<Vec<TodoItem>, String> {
    let db = lock_recover(&state.db);
    db.list_todos(include_completed)
}

#[tauri::command]
pub fn add_todo(
    content: String,
    source: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<TodoItem, String> {
    let item = {
        let db = lock_recover(&state.db);
        db.add_todo(&content, &source)?
    };
    let _ = app.emit("todos://updated", ());
    Ok(item)
}

#[tauri::command]
pub fn toggle_todo(
    id: i64,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<TodoItem, String> {
    let item = {
        let db = lock_recover(&state.db);
        db.toggle_todo(id)?
    };
    let _ = app.emit("todos://updated", ());
    Ok(item)
}

#[tauri::command]
pub fn delete_todo(id: i64, app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    {
        let db = lock_recover(&state.db);
        db.delete_todo(id)?;
    }
    let _ = app.emit("todos://updated", ());
    Ok(())
}

#[tauri::command]
pub async fn start_rest(
    rest_minutes: Option<u32>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<LiveState, String> {
    let _ = state.flush_activity_buffer();
    let settings = state.get_settings_cached()?;
    let live = {
        let mut engine = lock_recover(&state.engine);
        let mins = rest_minutes.unwrap_or(settings.rest_min).clamp(1, 60);
        engine.begin_rest(mins);
        engine.to_live_state(&settings)
    };
    close_blacklist_warning(&app);
    show_alert_overlays(&app);
    let _ = app.emit("state://tick", live.clone());
    Ok(live)
}

#[tauri::command]
pub fn dismiss_alert(method: String, app: AppHandle) -> Result<(), String> {
    let clean_method = match method.as_str() {
        "esc" | "alt_f4" | "button" => method.as_str(),
        _ => "button",
    };
    handle_dismiss_alert(&app, clean_method);
    Ok(())
}

#[tauri::command]
pub fn pause_tracking(
    minutes: u32,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<LiveState, String> {
    let _ = state.flush_activity_buffer();
    let settings = state.get_settings_cached()?;
    let live = {
        let mut engine = lock_recover(&state.engine);
        if minutes == 0 {
            engine.resume();
        } else {
            engine.pause(minutes.clamp(1, 120));
        }
        engine.to_live_state(&settings)
    };
    let _ = app.emit("state://tick", live.clone());
    Ok(live)
}

#[tauri::command]
pub async fn trigger_test_alert(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let settings = state.get_settings_cached()?;
    let live = {
        let mut engine = lock_recover(&state.engine);
        engine.mode = crate::models::TrackerMode::Alerting;
        engine.to_live_state(&settings)
    };
    show_alert_overlays(&app);
    let _ = app.emit("state://tick", live);
    Ok(())
}

#[tauri::command]
pub fn open_main_tab(tab: String, app: AppHandle) -> Result<(), String> {
    show_main_window(&app, Some(&tab));
    Ok(())
}

#[tauri::command]
pub async fn open_evening_report(app: AppHandle) -> Result<(), String> {
    show_evening_report_window(&app);
    Ok(())
}

#[tauri::command]
pub fn clear_history_data(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.clear_activity_buffer();
    let settings = state.get_settings_cached()?;
    let live = {
        let db = lock_recover(&state.db);
        db.clear_history()?;
        let mut engine = lock_recover(&state.engine);
        let today = Local::now().format("%Y-%m-%d").to_string();
        *engine = TrackerEngine::new(today, 0, 0, 0);
        engine.to_live_state(&settings)
    };
    let _ = app.emit("state://tick", live);
    let _ = app.emit("violations://updated", ());
    let _ = app.emit("todos://updated", ());
    Ok(())
}

#[tauri::command]
pub fn dismiss_blacklist_warning(method: Option<String>, app: AppHandle) -> Result<(), String> {
    let clean_method = match method.as_deref() {
        Some("esc") => "esc",
        Some("alt_f4") => "alt_f4",
        _ => "button",
    };
    handle_dismiss_blacklist_warning(&app, clean_method);
    Ok(())
}

#[tauri::command]
pub fn copy_report_image(base64_png: String) -> Result<(), String> {
    let png_bytes = decode_png_base64(&base64_png)?;
    let img = image::load_from_memory_with_format(&png_bytes, image::ImageFormat::Png)
        .map_err(|e| format!("解碼 PNG 失敗: {}", e))?
        .to_rgba8();
    let (w, h) = img.dimensions();
    let mut clipboard = arboard::Clipboard::new().map_err(|e| format!("無法開啟剪貼簿: {}", e))?;
    clipboard
        .set_image(arboard::ImageData {
            width: w as usize,
            height: h as usize,
            bytes: std::borrow::Cow::Owned(img.into_raw()),
        })
        .map_err(|e| format!("寫入剪貼簿失敗: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn save_report_png(base64_png: String) -> Result<String, String> {
    let png_bytes = decode_png_base64(&base64_png)?;
    let base_dir = std::env::var("USERPROFILE")
        .map(|p| std::path::PathBuf::from(p).join("Pictures").join("CloudTime"))
        .unwrap_or_else(|_| std::env::temp_dir().join("CloudTime"));
    std::fs::create_dir_all(&base_dir).map_err(|e| e.to_string())?;
    let filename = format!("CloudTime_戰績單_{}.png", Local::now().format("%Y%m%d_%H%M%S"));
    let out_path = base_dir.join(filename);
    std::fs::write(&out_path, &png_bytes).map_err(|e| e.to_string())?;
    Ok(out_path.to_string_lossy().to_string())
}

pub fn is_msix_packaged() -> bool {
    #[cfg(windows)]
    unsafe {
        use windows_sys::Win32::Foundation::APPMODEL_ERROR_NO_PACKAGE;
        use windows_sys::Win32::Storage::Packaging::Appx::GetCurrentPackageFullName;
        let mut len = 0u32;
        let rc = GetCurrentPackageFullName(&mut len, std::ptr::null_mut());
        return rc != APPMODEL_ERROR_NO_PACKAGE;
    }
    #[cfg(not(windows))]
    {
        false
    }
}

#[tauri::command]
pub fn get_runtime_info(app: AppHandle) -> Result<RuntimeInfo, String> {
    use tauri_plugin_autostart::ManagerExt;
    let is_msix = is_msix_packaged();
    let autostart_enabled = if is_msix {
        false
    } else {
        app.autolaunch().is_enabled().unwrap_or(false)
    };
    Ok(RuntimeInfo {
        version: app.package_info().version.to_string(),
        is_msix,
        autostart_enabled,
    })
}

#[tauri::command]
pub fn set_autostart_enabled(enabled: bool, app: AppHandle) -> Result<RuntimeInfo, String> {
    use tauri_plugin_autostart::ManagerExt;
    let is_msix = is_msix_packaged();
    if is_msix {
        return Err(
            "Microsoft Store 版本請至 Windows「設定 > 應用程式 > 啟動」切換 CloudTime 開機自動啟動"
                .to_string(),
        );
    }
    if enabled {
        app.autolaunch()
            .enable()
            .map_err(|e| format!("無法啟用開機自動啟動: {}", e))?;
    } else {
        app.autolaunch()
            .disable()
            .map_err(|e| format!("無法關閉開機自動啟動: {}", e))?;
    }
    let autostart_enabled = app.autolaunch().is_enabled().unwrap_or(enabled);
    Ok(RuntimeInfo {
        version: app.package_info().version.to_string(),
        is_msix,
        autostart_enabled,
    })
}

#[tauri::command]
pub fn export_user_data(state: State<'_, AppState>) -> Result<String, String> {
    let _ = state.flush_activity_buffer();
    let json = {
        let db = lock_recover(&state.db);
        db.export_all_json()?
    };
    let base_dir = std::env::var("USERPROFILE")
        .map(|p| std::path::PathBuf::from(p).join("Documents").join("CloudTime"))
        .unwrap_or_else(|_| std::env::temp_dir().join("CloudTime"));
    std::fs::create_dir_all(&base_dir).map_err(|e| e.to_string())?;
    let filename = format!("CloudTime_資料備份_{}.json", Local::now().format("%Y%m%d_%H%M%S"));
    let out_path = base_dir.join(filename);
    std::fs::write(&out_path, json.as_bytes()).map_err(|e| e.to_string())?;
    Ok(out_path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn get_smart_insights(
    range_days: Option<u32>,
    state: State<'_, AppState>,
) -> Result<SmartInsights, String> {
    let _ = state.flush_activity_buffer();
    let db = lock_recover(&state.db);
    db.get_smart_insights(range_days.unwrap_or(7))
}

#[tauri::command]
pub fn overlay_ready(label: String, app: AppHandle) -> Result<(), String> {
    crate::overlay::handle_overlay_ready(&app, &label);
    Ok(())
}
