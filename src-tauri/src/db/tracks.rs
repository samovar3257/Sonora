use rusqlite::{params, Connection};

use crate::error::{AppError, AppResult};
use crate::models::{Track, TrackInput};

fn row_to_track(row: &rusqlite::Row) -> rusqlite::Result<Track> {
    Ok(Track {
        id: row.get(0)?,
        path: row.get(1)?,
        title: row.get(2)?,
        artist: row.get(3)?,
        album: row.get(4)?,
        duration_ms: row.get(5)?,
        cover_path: row.get(6)?,
        added_at: row.get(7)?,
        play_count: row.get(8)?,
        gain: row.get(9)?,
        track_number: row.get(10)?,
        mtime_ms: row.get(11)?,
        file_size: row.get(12)?,
    })
}

const TRACK_COLS: &str = "id, path, title, artist, album, duration_ms, cover_path, added_at, play_count, gain, track_number, mtime_ms, file_size";

pub fn upsert(conn: &Connection, input: &TrackInput) -> AppResult<i64> {
    let now = chrono::Utc::now().timestamp_millis();
    let added_at = input.added_at.unwrap_or(now);

    // Case-insensitive match so re-scans update the existing row instead of
    // creating a duplicate (Windows paths are case-insensitive).
    let existing_id: Option<i64> = conn
        .query_row(
            "SELECT id FROM tracks WHERE LOWER(path) = LOWER(?1)",
            params![input.path],
            |row| row.get(0),
        )
        .ok();

    if let Some(id) = existing_id {
        conn.execute(
            "UPDATE tracks SET
                path = ?1,
                title = ?2,
                artist = ?3,
                album = ?4,
                duration_ms = ?5,
                cover_path = ?6,
                gain = ?7,
                track_number = ?8,
                mtime_ms = ?9,
                file_size = ?10
             WHERE id = ?11",
            params![
                input.path,
                input.title,
                input.artist,
                input.album,
                input.duration_ms,
                input.cover_path,
                input.gain,
                input.track_number,
                input.mtime_ms,
                input.file_size,
                id,
            ],
        )?;
        return Ok(id);
    }

    conn.execute(
        "INSERT INTO tracks (path, title, artist, album, duration_ms, cover_path, added_at, gain, track_number, mtime_ms, file_size)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        params![
            input.path,
            input.title,
            input.artist,
            input.album,
            input.duration_ms,
            input.cover_path,
            added_at,
            input.gain,
            input.track_number,
            input.mtime_ms,
            input.file_size,
        ],
    )?;

    Ok(conn.last_insert_rowid())
}

/// Normalizes a stored path: forward slashes, no Windows extended-length
/// prefix (`\\?\` or `//?/`). Casing is preserved so the file can still be
/// opened on case-sensitive systems.
fn normalize_track_path(path: &str) -> String {
    let mut normalized = path.replace('\\', "/");
    if let Some(rest) = normalized.strip_prefix("//?/") {
        normalized = rest.to_string();
    }
    normalized
}

/// Comparison key for a stored path (Windows paths are case-insensitive).
pub(crate) fn normalize_track_path_key(path: &str) -> String {
    normalize_track_path(path).to_lowercase()
}

/// Removes duplicate tracks and rows whose files no longer exist.
///
/// Paths are compared after normalizing slashes, stripping the Windows
/// `\\?\` / `//?/` prefix and lowercasing. For every unique normalized path
/// only the row with the smallest id is kept; associated playlist_tracks rows
/// are removed by the ON DELETE CASCADE foreign key. Returns the number of
/// removed rows.
pub fn cleanup_duplicate_tracks(conn: &Connection) -> AppResult<u32> {
    use std::collections::HashMap;

    let mut removed = 0u32;
    let mut seen: HashMap<String, i64> = HashMap::new();
    let mut canonical: Vec<(i64, String)> = Vec::new();
    let mut duplicates: Vec<i64> = Vec::new();

    for (id, path) in list_track_paths(conn)? {
        let key = normalize_track_path_key(&path);
        if seen.contains_key(&key) {
            duplicates.push(id);
        } else {
            seen.insert(key, id);
            canonical.push((id, normalize_track_path(&path)));
        }
    }

    for id in duplicates {
        conn.execute("DELETE FROM tracks WHERE id = ?1", params![id])?;
        removed += 1;
    }

    // Store the normalized path on the surviving row (case preserved).
    for (id, path) in canonical {
        conn.execute(
            "UPDATE tracks SET path = ?1 WHERE id = ?2 AND path <> ?1",
            params![path, id],
        )?;
    }

    // Drop rows whose file no longer exists on disk.
    let mut stale: Vec<i64> = Vec::new();
    for (id, path) in list_track_paths(conn)? {
        let check = normalize_track_path(&path);
        if !std::path::Path::new(&check).exists() {
            eprintln!("[db] stale track removed: {}", path);
            stale.push(id);
        }
    }

    for id in stale {
        conn.execute("DELETE FROM tracks WHERE id = ?1", params![id])?;
        removed += 1;
    }

    Ok(removed)
}

/// Returns (id, path) pairs for all tracks.
pub fn list_track_paths(conn: &Connection) -> AppResult<Vec<(i64, String)>> {
    let mut stmt = conn.prepare("SELECT id, path FROM tracks")?;
    let rows = stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row?);
    }
    Ok(out)
}

/// Deletes a track by id. Playlist rows are removed by ON DELETE CASCADE.
pub fn delete_by_id(conn: &Connection, id: i64) -> AppResult<()> {
    conn.execute("DELETE FROM tracks WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn get_track(conn: &Connection, id: i64) -> AppResult<Track> {
    let track = conn.query_row(
        &format!("SELECT {} FROM tracks WHERE id = ?1", TRACK_COLS),
        params![id],
        row_to_track,
    ).map_err(|e| match e {
        rusqlite::Error::QueryReturnedNoRows => AppError::NotFound(format!("track {} not found", id)),
        other => AppError::Database(other),
    })?;
    Ok(track)
}

pub fn list_tracks(
    conn: &Connection,
    search: Option<&str>,
    limit: i64,
    offset: i64,
) -> AppResult<Vec<Track>> {
    let search = search.unwrap_or("").trim().to_string();
    let pattern = format!("%{}%", search);

    let mut stmt = conn.prepare(&format!(
        "SELECT {} FROM tracks
         WHERE (?1 = '' OR title LIKE ?2 OR artist LIKE ?2 OR album LIKE ?2)
         ORDER BY added_at DESC
         LIMIT ?3 OFFSET ?4",
        TRACK_COLS
    ))?;

    let rows = stmt.query_map(params![search, pattern, limit, offset], row_to_track)?;
    let mut tracks = Vec::new();
    for row in rows {
        tracks.push(row?);
    }
    Ok(tracks)
}

pub fn increment_play_count(conn: &Connection, id: i64) -> AppResult<()> {
    let updated = conn.execute(
        "UPDATE tracks SET play_count = play_count + 1 WHERE id = ?1",
        params![id],
    )?;
    if updated == 0 {
        return Err(AppError::NotFound(format!("track {} not found", id)));
    }
    Ok(())
}

pub fn update_track_fields(
    conn: &Connection,
    id: i64,
    title: &str,
    artist: Option<&str>,
    album: Option<&str>,
    track_number: Option<u32>,
) -> AppResult<()> {
    let updated = conn.execute(
        "UPDATE tracks SET title = ?1, artist = ?2, album = ?3, track_number = ?4 WHERE id = ?5",
        params![title, artist, album, track_number, id],
    )?;
    if updated == 0 {
        return Err(AppError::NotFound(format!("track {} not found", id)));
    }
    Ok(())
}

/// Returns a map from normalized track path to (mtime_ms, file_size) for all tracks.
pub fn list_track_stat_map(conn: &Connection) -> AppResult<std::collections::HashMap<String, (Option<i64>, Option<i64>)>> {
    let mut stmt = conn.prepare("SELECT path, mtime_ms, file_size FROM tracks")?;
    let rows = stmt.query_map([], |row| {
        Ok((row.get::<_, String>(0)?, row.get::<_, Option<i64>>(1)?, row.get::<_, Option<i64>>(2)?))
    })?;
    let mut out = std::collections::HashMap::new();
    for row in rows {
        let (path, mtime_ms, file_size) = row?;
        out.insert(normalize_track_path_key(&path), (mtime_ms, file_size));
    }
    Ok(out)
}
