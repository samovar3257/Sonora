use std::path::Path;
use std::sync::Mutex;

use rusqlite::Connection;

use crate::error::AppResult;
use crate::db;

pub struct AppState {
    pub db: Mutex<Connection>,
}

impl AppState {
    pub fn new(app_data_dir: &Path) -> AppResult<Self> {
        let conn = db::open_app_database(app_data_dir)?;
        Ok(Self {
            db: Mutex::new(conn),
        })
    }
}
