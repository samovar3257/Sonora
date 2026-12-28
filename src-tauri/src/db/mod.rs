pub mod migrations;
pub mod tracks;
pub mod playlists;
pub mod likes;

use std::path::Path;

use rusqlite::Connection;

use crate::error::AppResult;

pub fn open_database(path: &Path) -> AppResult<Connection> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }

    let conn = Connection::open(path)?;
    conn.execute_batch("PRAGMA foreign_keys = ON;")?;
    if let Err(e) = migrations::run(&conn) { eprintln!("[db] migration failed: {}", e); return Err(e); }
    // Clean up legacy duplicates / missing files right at startup.
    if let Err(e) = tracks::cleanup_duplicate_tracks(&conn) { eprintln!("[db] duplicate cleanup failed: {}", e); return Err(e); }
    Ok(conn)
}

pub fn open_app_database(app_data_dir: &Path) -> AppResult<Connection> {
    open_database(&app_data_dir.join("sonora.db"))
}
