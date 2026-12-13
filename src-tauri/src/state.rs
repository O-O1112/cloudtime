use crate::db::Database;
use crate::models::{AppCategory, AppSettings, RuleItem};
use crate::rules::TrackerEngine;
use std::sync::atomic::AtomicBool;
use std::sync::{Mutex, MutexGuard};

#[derive(Debug, Clone)]
pub struct PendingActivityTick {
    pub date_key: String,
    pub app_name: String,
    pub window_title: String,
    pub category: AppCategory,
    pub ts: i64,
    pub step_sec: i64,
    pub is_post_violation: bool,
    pub active_violation_id: Option<i64>,
}

/// Acquires a Mutex even if a prior holder panicked (poison recovery).
pub fn lock_recover<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

pub struct AppState {
    pub db: Mutex<Database>,
    pub engine: Mutex<TrackerEngine>,
    pub quitting: AtomicBool,
    pub cached_settings: Mutex<Option<AppSettings>>,
    pub cached_rules: Mutex<Option<Vec<RuleItem>>>,
    pub activity_buffer: Mutex<Vec<PendingActivityTick>>,
}

impl AppState {
    pub fn get_settings_cached(&self) -> Result<AppSettings, String> {
        {
            let guard = lock_recover(&self.cached_settings);
            if let Some(ref s) = *guard {
                return Ok(s.clone());
            }
        }
        let fresh = {
            let db = lock_recover(&self.db);
            db.get_settings()?
        };
        let mut guard = lock_recover(&self.cached_settings);
        *guard = Some(fresh.clone());
        Ok(fresh)
    }

    pub fn set_settings_cache(&self, settings: AppSettings) {
        let mut guard = lock_recover(&self.cached_settings);
        *guard = Some(settings);
    }

    pub fn invalidate_settings_cache(&self) {
        let mut guard = lock_recover(&self.cached_settings);
        *guard = None;
    }

    pub fn get_rules_cached(&self) -> Result<Vec<RuleItem>, String> {
        {
            let guard = lock_recover(&self.cached_rules);
            if let Some(ref r) = *guard {
                return Ok(r.clone());
            }
        }
        let fresh = {
            let db = lock_recover(&self.db);
            db.list_rules()?
        };
        let mut guard = lock_recover(&self.cached_rules);
        *guard = Some(fresh.clone());
        Ok(fresh)
    }

    pub fn invalidate_rules_cache(&self) {
        let mut guard = lock_recover(&self.cached_rules);
        *guard = None;
    }

    /// Appends a 1s sample, coalescing contiguous identical samples in RAM; returns accumulated seconds.
    pub fn buffer_activity_tick(&self, tick: PendingActivityTick) -> i64 {
        let mut buf = lock_recover(&self.activity_buffer);
        if let Some(last) = buf.last_mut() {
            if last.date_key == tick.date_key
                && last.app_name == tick.app_name
                && last.window_title == tick.window_title
                && last.category == tick.category
                && last.is_post_violation == tick.is_post_violation
                && last.active_violation_id == tick.active_violation_id
                && (tick.ts - last.ts).abs() <= (tick.step_sec + 4)
            {
                last.ts = tick.ts;
                last.step_sec += tick.step_sec;
            } else {
                buf.push(tick);
            }
        } else {
            buf.push(tick);
        }
        buf.iter().map(|t| t.step_sec).sum()
    }

    pub fn flush_activity_buffer(&self) -> Result<(), String> {
        let batch = {
            let mut buf = lock_recover(&self.activity_buffer);
            if buf.is_empty() {
                return Ok(());
            }
            std::mem::take(&mut *buf)
        };
        let db = lock_recover(&self.db);
        if let Err(err) = db.flush_activity_batch(&batch) {
            let mut buf = lock_recover(&self.activity_buffer);
            let mut restored = batch;
            restored.append(&mut *buf);
            *buf = restored;
            return Err(err);
        }
        Ok(())
    }

    pub fn clear_activity_buffer(&self) {
        let mut buf = lock_recover(&self.activity_buffer);
        buf.clear();
    }
}
