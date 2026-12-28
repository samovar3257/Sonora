use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::db;
use crate::error::AppResult;
use crate::models::{Track, TrackInput, TrackMetadata};
use crate::scanner;
use crate::scanner::metadata::parse_file;
use crate::state::AppState;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ScannedFileError {
    pub path: String,
    pub error: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ScannerResult {
    pub scanned: u32,
    pub added: u32,
    pub updated: u32,
    pub errors: Vec<ScannedFileError>,
}

/// Returns the immediate subfolder name of `path` relative to `root`,
/// or None if the file sits directly in `root`.
fn subfolder_name(root: &Path, path: &Path) -> Option<String> {
    let rel = path.strip_prefix(root).ok()?;
    let mut components = rel.iter();
    let first = components.next()?;
    // If there is a second component, `first` is the containing subfolder.
    if components.next().is_some() {
        first.to_str().map(|s| s.to_string())
    } else {
        // File directly in root: first is the filename.
        None
    }
}

/// Scans a folder, parses each supported audio file and persists the tracks in the database.
/// Individual file errors are collected, not propagated.
///
/// Side effects:
/// - auto-creates a playlist per immediate subfolder of `root` (named after the subfolder)
///   and links every track inside that subfolder into it;
/// - backfills a missing `album` tag with the subfolder name;
/// - removes duplicate tracks and stale rows (files that no longer exist under `root`).
pub fn scan_folder(app_data_dir: &Path, root: &Path, state: &AppState) -> AppResult<ScannerResult> {
    let root = scanner::normalize_path(root);
    let files = scanner::collect_audio_files(&root)?;

    let covers_dir = app_data_dir.join("covers");
    std::fs::create_dir_all(&covers_dir).ok();

    let mut result = ScannerResult {
        scanned: 0,
        added: 0,
        updated: 0,
        errors: Vec::new(),
    };

    // Load stored file stats so unchanged files can be skipped entirely.
    let stored_stats = {
        let conn = state.db.lock().unwrap();
        db::tracks::list_track_stat_map(&conn)?
    };

    // Phase 1: parse files (no DB lock held).
    let mut parsed: Vec<(PathBuf, Option<String>, TrackMetadata, Option<i64>, Option<i64>)> = Vec::new();

    for file in &files {
        result.scanned += 1;
        let path = scanner::normalize_path(file);

        let file_meta = std::fs::metadata(&path).ok();
        let mtime_ms = file_meta.as_ref()
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as i64);
        let file_size = file_meta.as_ref().map(|m| m.len() as i64);

        // Skip files whose size and mtime match the stored values: nothing
        // has changed, so no need to re-parse or re-persist them.
        let key = crate::db::tracks::normalize_track_path_key(&path.to_string_lossy());
        if let Some((stored_mtime, stored_size)) = stored_stats.get(&key) {
            let unchanged = match (stored_mtime, stored_size) {
                (Some(sm), Some(ss)) => mtime_ms == Some(*sm) && file_size == Some(*ss),
                _ => false,
            };
            if unchanged {
                continue;
            }
        }

        match parse_file(&path, &covers_dir) {
            Ok(mut meta) => {
                let subfolder = subfolder_name(&root, &path);

                // Backfill an empty/whitespace album tag with the subfolder name.
                let album_empty = meta.album.as_deref().map(|a| a.trim().is_empty()).unwrap_or(true);
                if album_empty {
                    if let Some(name) = &subfolder {
                        meta.album = Some(name.clone());
                    }
                }

                parsed.push((path, subfolder, meta, mtime_ms, file_size));
            }
            Err(e) => result.errors.push(ScannedFileError {
                path: path.to_string_lossy().to_string(),
                error: e.to_string(),
            }),
        }
    }

    // Phase 2: persist (short-lived lock).
    let conn = state.db.lock().unwrap();

    for (path_buf, subfolder, meta, mtime_ms, file_size) in parsed {
        let path_str = path_buf.to_string_lossy().to_string();

        let exists = conn
            .query_row(
                "SELECT 1 FROM tracks WHERE LOWER(path) = LOWER(?1)",
                rusqlite::params![path_str],
                |_| Ok(()),
            )
            .is_ok();

        let input = TrackInput {
            path: path_str.clone(),
            title: meta.title.unwrap_or_else(|| {
                path_buf
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("unknown")
                    .to_string()
            }),
            artist: meta.artist,
            album: meta.album,
            duration_ms: meta.duration_ms,
            cover_path: meta.cover_path,
            added_at: None,
            gain: meta.gain,
            track_number: meta.track_number,
            mtime_ms,
            file_size,
        };

        match db::tracks::upsert(&conn, &input) {
            Ok(track_id) => {
                if exists {
                    result.updated += 1;
                } else {
                    result.added += 1;
                }

                // Link track into a playlist named after the containing subfolder.
                if let Some(name) = subfolder {
                    if let Ok(playlist_id) = db::playlists::find_or_create(&conn, &name) {
                        if let Err(e) = db::playlists::add_track(&conn, playlist_id, track_id) {
                            eprintln!("[scanner] add_track failed: {}", e);
                        }
                    }
                }
            }
            Err(e) => result.errors.push(ScannedFileError {
                path: input.path.clone(),
                error: e.to_string(),
            }),
        }
    }

    // Normalize paths, remove duplicated rows (keep lowest id per normalized
    // path) and drop tracks whose files no longer exist.
    if let Err(e) = db::tracks::cleanup_duplicate_tracks(&conn) {
        eprintln!("[scanner] cleanup_duplicate_tracks failed: {}", e);
        result.errors.push(ScannedFileError {
            path: String::new(),
            error: format!("cleanup duplicates failed: {}", e),
        });
    }

    Ok(result)
}

/// Removes stale tracks (files that no longer exist on disk) for `root`,
/// or for the whole database when `root` is None.
pub fn cleanup_stale_tracks(conn: &rusqlite::Connection, root: Option<&Path>) -> AppResult<u32> {
    let mut removed = 0u32;

    let tracks = db::tracks::list_track_paths(conn)?;
    let root_lc = root.map(|r| r.to_string_lossy().to_string().to_lowercase());

    for (id, path) in tracks {
        if let Some(root_str) = &root_lc {
            let path_lc = path.to_lowercase();
            if path_lc != *root_str && !path_lc.starts_with(&format!("{}/", root_str)) {
                continue;
            }
        }

        let exists = Path::new(&path).exists();
        if !exists {
            db::tracks::delete_by_id(conn, id)?;
            removed += 1;
        }
    }

    Ok(removed)
}

/// App-start cleanup: dedupe and delete rows whose files are gone.
pub fn cleanup_on_start(state: &AppState) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    db::tracks::cleanup_duplicate_tracks(&conn)?;
    Ok(())
}

/// Searches/lists tracks with pagination.
pub fn list_tracks(
    state: &AppState,
    search: Option<&str>,
    limit: Option<u32>,
    offset: Option<u32>,
) -> AppResult<Vec<Track>> {
    let conn = state.db.lock().unwrap();
    db::tracks::list_tracks(
        &conn,
        search,
        limit.map(|l| l as i64).unwrap_or(100),
        offset.map(|o| o as i64).unwrap_or(0),
    )
}

/// Returns a single track by id.
pub fn get_track_by_id(state: &AppState, id: i64) -> AppResult<Track> {
    let conn = state.db.lock().unwrap();
    db::tracks::get_track(&conn, id)
}

/// Increments the play counter of a track.
pub fn record_listen(state: &AppState, track_id: i64) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    db::tracks::increment_play_count(&conn, track_id)
}
