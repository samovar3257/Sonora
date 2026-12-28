use rusqlite::{params, Connection};

use crate::error::{AppError, AppResult};
use crate::models::{Playlist, PlaylistInput, Track};

fn row_to_playlist(row: &rusqlite::Row) -> rusqlite::Result<Playlist> {
    Ok(Playlist {
        id: row.get(0)?,
        name: row.get(1)?,
        description: row.get(2)?,
        cover_path: row.get(3)?,
        cover_track_id: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
        track_count: row.get(7)?,
    })
}

const SELECT_PLAYLISTS: &str = "
    SELECT p.id, p.name, p.description, p.cover_path, p.cover_track_id,
           p.created_at, p.updated_at,
           (SELECT COUNT(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id)
    FROM playlists p
";

pub fn list(conn: &Connection) -> AppResult<Vec<Playlist>> {
    let mut stmt = conn.prepare(&format!("{SELECT_PLAYLISTS} ORDER BY p.created_at DESC"))?;
    let rows = stmt.query_map([], row_to_playlist)?;
    let mut playlists = Vec::new();
    for row in rows {
        playlists.push(row?);
    }
    Ok(playlists)
}

pub fn get(conn: &Connection, id: i64) -> AppResult<Playlist> {
    conn.query_row(
        &format!("{SELECT_PLAYLISTS} WHERE p.id = ?1"),
        params![id],
        row_to_playlist,
    )
    .map_err(|e| match e {
        rusqlite::Error::QueryReturnedNoRows => {
            AppError::NotFound(format!("playlist {} not found", id))
        }
        other => AppError::Database(other),
    })
}

pub fn create(conn: &Connection, input: &PlaylistInput) -> AppResult<i64> {
    let now = chrono::Utc::now().timestamp_millis();
    conn.execute(
        "INSERT INTO playlists (name, description, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?3)",
        params![input.name, input.description, now],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn update(
    conn: &Connection,
    id: i64,
    name: &str,
    description: Option<&str>,
    cover_path: Option<&str>,
) -> AppResult<()> {
    let now = chrono::Utc::now().timestamp_millis();
    let updated = conn.execute(
        "UPDATE playlists
         SET name = ?1, description = ?2, cover_path = ?3, updated_at = ?4
         WHERE id = ?5",
        params![name, description, cover_path, now, id],
    )?;

    if updated == 0 {
        return Err(AppError::NotFound(format!("playlist {} not found", id)));
    }
    Ok(())
}

pub fn delete(conn: &Connection, id: i64) -> AppResult<()> {
    let deleted = conn.execute("DELETE FROM playlists WHERE id = ?1", params![id])?;
    if deleted == 0 {
        return Err(AppError::NotFound(format!("playlist {} not found", id)));
    }
    Ok(())
}

pub fn add_track(conn: &Connection, playlist_id: i64, track_id: i64) -> AppResult<()> {
    get(conn, playlist_id)?;

    let position: i64 = conn.query_row(
        "SELECT COALESCE(MAX(position), -1) + 1 FROM playlist_tracks WHERE playlist_id = ?1",
        params![playlist_id],
        |row| row.get(0),
    )?;

    conn.execute(
        "INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES (?1, ?2, ?3)
         ON CONFLICT(playlist_id, track_id) DO NOTHING",
        params![playlist_id, track_id, position],
    )?;
    Ok(())
}

pub fn remove_track(conn: &Connection, playlist_id: i64, track_id: i64) -> AppResult<()> {
    let deleted = conn.execute(
        "DELETE FROM playlist_tracks WHERE playlist_id = ?1 AND track_id = ?2",
        params![playlist_id, track_id],
    )?;
    if deleted == 0 {
        return Err(AppError::NotFound(format!(
            "track {} not in playlist {}",
            track_id, playlist_id
        )));
    }
    Ok(())
}

pub fn get_playlist_tracks(conn: &Connection, playlist_id: i64) -> AppResult<Vec<Track>> {
    let mut stmt = conn.prepare(
        "SELECT t.id, t.path, t.title, t.artist, t.album, t.duration_ms, t.cover_path, t.added_at, t.play_count, t.gain, t.track_number, t.mtime_ms, t.file_size\n         FROM tracks t
         INNER JOIN playlist_tracks pt ON pt.track_id = t.id
         WHERE pt.playlist_id = ?1
         ORDER BY pt.position ASC",
    )?;

    let rows = stmt.query_map(params![playlist_id], |row| {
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
    })?;

    let mut tracks = Vec::new();
    for row in rows {
        tracks.push(row?);
    }
    Ok(tracks)
}

/// Returns the id of an existing playlist with the given name (case-insensitive),
/// or creates a new playlist and returns its id.
pub fn find_or_create(conn: &Connection, name: &str) -> AppResult<i64> {
    let existing: Option<i64> = conn
        .query_row(
            "SELECT id FROM playlists WHERE LOWER(name) = LOWER(?1) LIMIT 1",
            params![name],
            |row| row.get(0),
        )
        .ok();

    if let Some(id) = existing {
        return Ok(id);
    }

    let now = chrono::Utc::now().timestamp_millis();
    conn.execute(
        "INSERT INTO playlists (name, created_at, updated_at) VALUES (?1, ?2, ?2)",
        params![name, now],
    )?;
    Ok(conn.last_insert_rowid())
}

pub fn reorder_playlist_tracks(conn: &Connection, playlist_id: i64, track_ids: &[i64]) -> AppResult<()> {
    get(conn, playlist_id)?;

    let mut stmt = conn.prepare("UPDATE playlist_tracks SET position = ?1 WHERE playlist_id = ?2 AND track_id = ?3")?;
    let mut updated = 0usize;
    for (idx, track_id) in track_ids.iter().enumerate() {
        updated += stmt.execute(params![idx as i64, playlist_id, track_id])?;
    }
    if updated == 0 {
        return Err(AppError::NotFound(format!(
            "no tracks in playlist {}",
            playlist_id
        )));
    }
    Ok(())
}
