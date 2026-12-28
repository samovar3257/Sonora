use rusqlite::{params, Connection};

use crate::error::AppResult;
use crate::models::Track;

pub fn toggle_like(conn: &Connection, track_id: i64) -> AppResult<bool> {
    let deleted = conn.execute(
        "DELETE FROM liked_tracks WHERE track_id = ?1",
        params![track_id],
    )?;

    if deleted > 0 {
        return Ok(false);
    }

    let now = chrono::Utc::now().timestamp_millis();
    conn.execute(
        "INSERT INTO liked_tracks (track_id, created_at) VALUES (?1, ?2)",
        params![track_id, now],
    )?;
    Ok(true)
}

pub fn get_liked_tracks(conn: &Connection) -> AppResult<Vec<Track>> {
    let mut stmt = conn.prepare(
        "SELECT t.id, t.path, t.title, t.artist, t.album, t.duration_ms, t.cover_path, t.added_at, t.play_count, t.gain, t.track_number, t.mtime_ms, t.file_size\n         FROM tracks t
         INNER JOIN liked_tracks lt ON lt.track_id = t.id
         ORDER BY lt.created_at DESC",
    )?;

    let rows = stmt.query_map([], |row| {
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

pub fn is_liked(conn: &Connection, track_id: i64) -> AppResult<bool> {
    let count: i64 = conn.query_row(
        "SELECT COUNT(1) FROM liked_tracks WHERE track_id = ?1",
        params![track_id],
        |row| row.get(0),
    )?;
    Ok(count > 0)
}
