use rusqlite::Connection;

use crate::error::AppResult;

const MIGRATION: &str = r#"
CREATE TABLE IF NOT EXISTS tracks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    artist TEXT,
    album TEXT,
    duration_ms INTEGER,
    cover_path TEXT,
    added_at INTEGER NOT NULL,
    play_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
CREATE INDEX IF NOT EXISTS idx_tracks_album ON tracks(album);

CREATE TABLE IF NOT EXISTS playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    cover_path TEXT,
    cover_track_id INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (playlist_id, track_id)
);
CREATE INDEX IF NOT EXISTS idx_playlist_tracks_track_id ON playlist_tracks(track_id);

CREATE TABLE IF NOT EXISTS liked_tracks (
    track_id INTEGER PRIMARY KEY REFERENCES tracks(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL
);
"#;

pub fn run(conn: &Connection) -> AppResult<()> {
    conn.execute_batch(MIGRATION)?;
    ensure_playlist_columns(conn)?;
    ensure_track_columns(conn)?;
    conn.execute(
        "UPDATE playlists SET updated_at = created_at WHERE updated_at = 0",
        [],
    )?;
    Ok(())
}

/// SQLite не поддерживает `ADD COLUMN IF NOT EXISTS`, поэтому аккуратно
/// добавляем новые поля в уже существующие базы пользователей.
fn ensure_playlist_columns(conn: &Connection) -> AppResult<()> {
    let mut stmt = conn.prepare("PRAGMA table_info(playlists)")?;
    let columns: Vec<String> = stmt
        .query_map([], |row| row.get::<_, String>(1))?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    let additions = [
        ("description", "TEXT"),
        ("cover_path", "TEXT"),
        ("cover_track_id", "INTEGER"),
        ("updated_at", "INTEGER NOT NULL DEFAULT 0"),
    ];

    for (name, sql_type) in additions {
        if !columns.iter().any(|column| column == name) {
            conn.execute(
                &format!("ALTER TABLE playlists ADD COLUMN {name} {sql_type}"),
                [],
            )?;
        }
    }

    Ok(())
}

/// Добавляет поле нормализации громкости в старые базы. Повторный `ALTER`
/// игнорируется, поэтому миграция безопасна при каждом запуске.
fn ensure_track_columns(conn: &Connection) -> AppResult<()> {
    let mut stmt = conn.prepare("PRAGMA table_info(tracks)")?;
    let columns: Vec<String> = stmt
        .query_map([], |row| row.get::<_, String>(1))?
        .collect::<Result<Vec<_>, _>>()?;
    drop(stmt);

    if !columns.iter().any(|column| column == "gain") {
        conn.execute(
            "ALTER TABLE tracks ADD COLUMN gain REAL NOT NULL DEFAULT 1.0",
            [],
        )?;
    }

    if !columns.iter().any(|column| column == "track_number") {
        conn.execute(
            "ALTER TABLE tracks ADD COLUMN track_number INTEGER",
            [],
        )?;
    }

    if !columns.iter().any(|column| column == "mtime_ms") {
        conn.execute(
            "ALTER TABLE tracks ADD COLUMN mtime_ms INTEGER",
            [],
        )?;
    }

    if !columns.iter().any(|column| column == "file_size") {
        conn.execute(
            "ALTER TABLE tracks ADD COLUMN file_size INTEGER",
            [],
        )?;
    }

    Ok(())
}
