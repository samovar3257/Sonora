use serde::{Deserialize, Serialize};

/// Трек, найденный по ссылке в интернете (не хранится в локальной базе).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct OnlineTrack {
    /// Название трека.
    pub title: String,
    /// Исполнитель / автор / uploader.
    pub artist: Option<String>,
    /// Альбом, если известен.
    pub album: Option<String>,
    /// Длительность в миллисекундах.
    pub duration_ms: Option<i64>,
    /// URL обложки (https).
    pub cover_url: Option<String>,
    /// Прямая ссылка на аудиопоток для воспроизведения в плеере.
    pub stream_url: String,
    /// Исходная ссылка, которую ввёл пользователь.
    pub source_url: String,
    /// Цель для yt-dlp (может быть `ytsearch1:...` для Spotify/поиска).
    pub download_target: String,
    /// Всегда `true` — маркер онлайн-трека.
    pub is_online: bool,
    /// Источник: `youtube`, `soundcloud`, `spotify`, `direct`, `search` или `online`.
    pub source: String,
}

/// Трек внутри онлайн-плейлиста (метаданные из `--flat-playlist`).
/// Прямая ссылка на поток у него отсутствует и резолвится лениво при нажатии Play.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct OnlinePlaylistEntry {
    /// Порядковый номер в плейлисте (0-based).
    pub index: usize,
    /// Название трека.
    pub title: String,
    /// Исполнитель / uploader.
    pub artist: Option<String>,
    /// Длительность в миллисекундах.
    pub duration_ms: Option<i64>,
    /// Страница трека (YouTube watch URL / SoundCloud URL) — цель для resolve_online_track.
    pub url: String,
    /// Миниатюра, если известна.
    pub cover_url: Option<String>,
}

/// Онлайн-плейлист / альбом (SoundCloud set, YouTube playlist).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct OnlinePlaylist {
    pub title: String,
    /// Автор / uploader / channel плейлиста.
    pub artist: Option<String>,
    pub cover_url: Option<String>,
    /// Исходная ссылка, которую ввёл пользователь.
    pub source_url: String,
    /// Источник: `youtube` или `soundcloud`.
    pub source: String,
    pub entries: Vec<OnlinePlaylistEntry>,
}

/// Результат разбора ссылки: одиночный трек или плейлист.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum OnlineSource {
    Track { track: OnlineTrack },
    Playlist { playlist: OnlinePlaylist },
}
