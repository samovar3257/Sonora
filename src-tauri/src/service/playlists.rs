use crate::db;
use crate::error::AppResult;
use crate::models::{Playlist, PlaylistInput, Track};
use crate::state::AppState;

/// Returns all playlists.
pub fn list_playlists(state: &AppState) -> AppResult<Vec<Playlist>> {
    let conn = state.db.lock().unwrap();
    db::playlists::list(&conn)
}

/// Returns a single playlist by id.
pub fn get_playlist(state: &AppState, id: i64) -> AppResult<Playlist> {
    let conn = state.db.lock().unwrap();
    db::playlists::get(&conn, id)
}

/// Creates a playlist with an optional description.
pub fn create_playlist(
    state: &AppState,
    name: String,
    description: Option<String>,
) -> AppResult<Playlist> {
    let conn = state.db.lock().unwrap();
    let id = db::playlists::create(&conn, &PlaylistInput { name, description })?;
    db::playlists::get(&conn, id)
}

/// Updates the editable metadata of a playlist and returns the fresh record.
pub fn update_playlist(
    state: &AppState,
    id: i64,
    name: String,
    description: Option<String>,
    cover_path: Option<String>,
) -> AppResult<Playlist> {
    let conn = state.db.lock().unwrap();
    db::playlists::update(
        &conn,
        id,
        &name,
        description.as_deref(),
        cover_path.as_deref(),
    )?;
    db::playlists::get(&conn, id)
}

/// Deletes a playlist by id.
pub fn delete_playlist(state: &AppState, id: i64) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    db::playlists::delete(&conn, id)
}

/// Adds a track to a playlist. The `position` argument is accepted for API
/// compatibility but persistence uses the next available position.
pub fn add_track_to_playlist(
    state: &AppState,
    playlist_id: i64,
    track_id: i64,
    _position: Option<i32>,
) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    db::playlists::add_track(&conn, playlist_id, track_id)
}

/// Removes a track from a playlist.
pub fn remove_track_from_playlist(
    state: &AppState,
    playlist_id: i64,
    track_id: i64,
) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    db::playlists::remove_track(&conn, playlist_id, track_id)
}

/// Returns the tracks of a playlist.
pub fn get_playlist_tracks(state: &AppState, id: i64) -> AppResult<Vec<Track>> {
    let conn = state.db.lock().unwrap();
    db::playlists::get_playlist_tracks(&conn, id)
}

/// Toggles the like state of a track; returns true if the track is liked now.
pub fn toggle_like_track(state: &AppState, track_id: i64) -> AppResult<bool> {
    let conn = state.db.lock().unwrap();
    db::likes::toggle_like(&conn, track_id)
}

/// Returns all liked tracks.
pub fn get_liked_tracks(state: &AppState) -> AppResult<Vec<Track>> {
    let conn = state.db.lock().unwrap();
    db::likes::get_liked_tracks(&conn)
}

/// Reorders the tracks of a playlist according to `track_ids`.
/// Positions are stored as 0-based indices matching the given order.
pub fn reorder_playlist_tracks(
    state: &AppState,
    playlist_id: i64,
    track_ids: Vec<i64>,
) -> AppResult<()> {
    let conn = state.db.lock().unwrap();
    db::playlists::reorder_playlist_tracks(&conn, playlist_id, &track_ids)
}

/// Updates a track's title/artist/album/track number in the database and writes
/// the new tags to the audio file. Tag-write failures are non-fatal: the
/// database is updated and a clear status string is returned instead of failing.
pub fn update_track_metadata(
    state: &AppState,
    id: i64,
    title: String,
    artist: Option<String>,
    album: Option<String>,
    track_number: Option<u32>,
) -> AppResult<String> {
    if title.trim().is_empty() {
        return Err(crate::error::AppError::Other(
            "Track title is required".into(),
        ));
    }
    let title = title.trim().to_string();
    let artist = artist
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let album = album
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let track = {
        let conn = state.db.lock().unwrap();
        db::tracks::update_track_fields(&conn, id, &title, artist.as_deref(), album.as_deref(), track_number)?;
        db::tracks::get_track(&conn, id)?
    };

    let path = std::path::Path::new(&track.path);
    let tag_status = if !path.exists() {
        "saved (audio file missing)".to_string()
    } else {
        match write_audio_tags(path, &title, artist.as_deref(), album.as_deref(), track_number) {
            Ok(()) => "saved (tags written)".to_string(),
            Err(e) => format!("saved (audio file could not be written: {})", e),
        }
    };

    Ok(tag_status)
}

fn write_audio_tags(
    path: &std::path::Path,
    title: &str,
    artist: Option<&str>,
    album: Option<&str>,
    track_number: Option<u32>,
) -> Result<(), String> {
    use lofty::config::{ParseOptions, WriteOptions};
    use lofty::file::{BoundTaggedFile, TaggedFileExt};
    use lofty::tag::{Accessor, Tag};

    let file = std::fs::OpenOptions::new()
        .read(true)
        .write(true)
        .open(path)
        .map_err(|e| e.to_string())?;
    let mut tagged_file =
        BoundTaggedFile::read_from(file, ParseOptions::new()).map_err(|e| e.to_string())?;
    let primary_tag_type = tagged_file.primary_tag_type();

    if tagged_file.primary_tag_mut().is_none() {
        tagged_file.insert_tag(Tag::new(primary_tag_type));
    }

    {
        let tag = tagged_file
            .primary_tag_mut()
            .ok_or("no primary tag available")?;
        tag.set_title(title.to_string());
        match artist {
            Some(a) => tag.set_artist(a.to_string()),
            None => tag.remove_artist(),
        }
        match album {
            Some(a) => tag.set_album(a.to_string()),
            None => tag.remove_album(),
        }
        match track_number {
            Some(n) => tag.set_track(n),
            None => tag.remove_track(),
        }
    }

    tagged_file
        .save(WriteOptions::default())
        .map_err(|e| e.to_string())
}
