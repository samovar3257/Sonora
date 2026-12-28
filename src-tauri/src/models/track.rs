use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Track {
    pub id: i64,
    pub path: String,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub duration_ms: Option<i64>,
    pub cover_path: Option<String>,
    pub added_at: i64,
    pub play_count: i64,
    /// Коэффициент нормализации громкости (0.35..=1.0).
    pub gain: f32,
    /// Номер трека в альбоме (1-based).
    pub track_number: Option<u32>,
    /// Modification time of the file (milliseconds since UNIX epoch), if known.
    pub mtime_ms: Option<i64>,
    /// Size of the file in bytes, if known.
    pub file_size: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TrackInput {
    pub path: String,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub duration_ms: Option<i64>,
    pub cover_path: Option<String>,
    pub added_at: Option<i64>,
    pub gain: f32,
    pub track_number: Option<u32>,
    pub mtime_ms: Option<i64>,
    pub file_size: Option<i64>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct TrackMetadata {
    pub title: Option<String>,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub duration_ms: Option<i64>,
    pub cover_path: Option<String>,
    pub format: Option<String>,
    pub gain: f32,
    pub track_number: Option<u32>,
}
