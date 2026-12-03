use crate::db::Database;
use crate::rules::TrackerEngine;
use std::sync::atomic::AtomicBool;
use std::sync::Mutex;

pub struct AppState {
    pub db: Mutex<Database>,
    pub engine: Mutex<TrackerEngine>,
    pub quitting: AtomicBool,
}
