#[cfg(desktop)]
use std::fs::{File, OpenOptions};
#[cfg(desktop)]
use std::io::{Read, Write};
use std::path::Path;
#[cfg(desktop)]
use std::sync::Mutex;

#[cfg(desktop)]
use serde_json::{json, Value};
use tauri::{AppHandle, Manager, State};

use crate::error::{AppError, AppResult};
use crate::models::{OnlineSource, OnlineTrack, Playlist, Track};
use crate::service::{self, scanner::ScannerResult};
use crate::state::AppState;

#[tauri::command]
pub async fn scan_folder(
    path: String,
    min_duration_sec: Option<u32>,
    app_handle: AppHandle,
) -> AppResult<ScannerResult> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Other(format!("failed to resolve app data directory: {e}")))?;

    // Если настройка не передана, используем платформенное значение по умолчанию:
    // 30 секунд на Android, 0 (без фильтра) на ПК.
    let min_duration_sec =
        min_duration_sec.unwrap_or_else(service::scanner::default_min_duration_sec);

    let root = Path::new(&path).to_path_buf();
    tauri::async_runtime::spawn_blocking(move || {
        let state = app_handle.state::<AppState>();
        service::scanner::scan_folder(&app_data_dir, &root, &state, min_duration_sec)
    })
    .await
    .map_err(|e| AppError::Other(format!("scan task failed: {e}")))?
}

/// Значение по умолчанию для настройки «минимальная длительность трека».
#[tauri::command]
pub fn get_default_min_duration() -> u32 {
    service::scanner::default_min_duration_sec()
}

#[tauri::command]
pub fn get_tracks(
    query: Option<String>,
    limit: Option<u32>,
    offset: Option<u32>,
    state: State<'_, AppState>,
) -> AppResult<Vec<Track>> {
    service::scanner::list_tracks(&state, query.as_deref(), limit, offset)
}

#[tauri::command]
pub fn get_track_by_id(id: i64, state: State<'_, AppState>) -> AppResult<Track> {
    service::scanner::get_track_by_id(&state, id)
}

#[tauri::command]
pub fn list_playlists(state: State<'_, AppState>) -> AppResult<Vec<Playlist>> {
    service::playlists::list_playlists(&state)
}

#[tauri::command]
pub fn create_playlist(
    name: String,
    description: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<Playlist> {
    service::playlists::create_playlist(&state, name, description)
}

#[tauri::command]
pub fn update_playlist(
    id: i64,
    name: String,
    description: Option<String>,
    cover_path: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<Playlist> {
    service::playlists::update_playlist(&state, id, name, description, cover_path)
}

#[tauri::command]
pub fn delete_playlist(id: i64, state: State<'_, AppState>) -> AppResult<()> {
    service::playlists::delete_playlist(&state, id)
}

#[tauri::command]
pub fn add_track_to_playlist(
    playlist_id: i64,
    track_id: i64,
    position: Option<i32>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    service::playlists::add_track_to_playlist(&state, playlist_id, track_id, position)
}

#[tauri::command]
pub fn remove_track_from_playlist(
    playlist_id: i64,
    track_id: i64,
    state: State<'_, AppState>,
) -> AppResult<()> {
    service::playlists::remove_track_from_playlist(&state, playlist_id, track_id)
}

#[tauri::command]
pub fn get_playlist_tracks(id: i64, state: State<'_, AppState>) -> AppResult<Vec<Track>> {
    service::playlists::get_playlist_tracks(&state, id)
}

#[tauri::command]
pub fn toggle_like_track(track_id: i64, state: State<'_, AppState>) -> AppResult<bool> {
    service::playlists::toggle_like_track(&state, track_id)
}

#[tauri::command]
pub fn get_liked_tracks(state: State<'_, AppState>) -> AppResult<Vec<Track>> {
    service::playlists::get_liked_tracks(&state)
}

#[tauri::command]
pub fn record_listen(track_id: i64, state: State<'_, AppState>) -> AppResult<()> {
    service::player::record_listen(&state, track_id)
}

#[tauri::command]
pub fn reorder_playlist_tracks(
    playlist_id: i64,
    track_ids: Vec<i64>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    service::playlists::reorder_playlist_tracks(&state, playlist_id, track_ids)
}

#[tauri::command]
pub fn update_track_metadata(
    id: i64,
    title: String,
    artist: Option<String>,
    album: Option<String>,
    track_number: Option<u32>,
    state: State<'_, AppState>,
) -> AppResult<String> {
    service::playlists::update_track_metadata(&state, id, title, artist, album, track_number)
}

/// Разрешает ссылку (YouTube / SoundCloud / Spotify / прямой URL / поисковый запрос)
/// в онлайн-трек с прямой ссылкой на аудиопоток.
#[tauri::command]
pub async fn resolve_online_track(url: String) -> AppResult<OnlineTrack> {
    service::online::resolve_online_track(&url).await
}

/// Разрешает ссылку в одиночный трек или плейлист/альбом (SoundCloud set, YouTube playlist).
/// Для плейлиста потоки треков не резолвятся сразу — это делается лениво при нажатии Play.
#[tauri::command]
pub async fn resolve_online_source(url: String) -> AppResult<OnlineSource> {
    service::online::resolve_online_source(&url).await
}

/// Скачивает yt-dlp.exe в папку рядом с программой (установка движка в один клик).
#[tauri::command]
pub async fn download_ytdlp() -> AppResult<String> {
    service::online::download_ytdlp().await
}

/// Скачивает онлайн-трек в папку медиатеки, разбирает теги и добавляет в локальную БД.
#[tauri::command]
pub async fn save_online_track(
    url: String,
    target_dir: String,
    app_handle: AppHandle,
) -> AppResult<Track> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Other(format!("failed to resolve app data directory: {e}")))?;

    let file_path = service::online::download_online_source(&url, &target_dir).await?;

    tauri::async_runtime::spawn_blocking(move || {
        let state = app_handle.state::<AppState>();
        service::online::import_downloaded_track(&state, &app_data_dir, &file_path, &url)
    })
    .await
    .map_err(|e| AppError::Other(format!("save task failed: {e}")))?
}

/// Встроенный Application ID Sonora для Discord Rich Presence.
#[cfg(desktop)]
const DEFAULT_DISCORD_APP_ID: &str = "1586999172790493196";

/// Прямой клиент Discord IPC через Windows Named Pipe (`\\.\pipe\discord-ipc-N`).
/// Держит `File` открытым и обязательно вычитывает ответный фрейм на каждый запрос
/// (включая `READY` после handshake), иначе Discord закрывает канал с `os error 232`.
#[cfg(desktop)]
pub struct DiscordPipe {
    file: File,
    app_id: String,
}

#[cfg(desktop)]
impl DiscordPipe {
    fn connect(app_id: &str) -> Result<Self, Box<dyn std::error::Error>> {
        let mut file = None;
        let mut last_error = None;
        for index in 0..10 {
            let path = format!(r"\\.\pipe\discord-ipc-{index}");
            match OpenOptions::new().read(true).write(true).open(&path) {
                Ok(opened) => {
                    file = Some(opened);
                    break;
                }
                Err(error) => last_error = Some(error),
            }
        }
        let file = file.ok_or_else(|| {
            last_error.unwrap_or_else(|| {
                std::io::Error::new(std::io::ErrorKind::NotFound, "Discord IPC pipe not found")
            })
        })?;

        let mut pipe = Self {
            file,
            app_id: app_id.to_string(),
        };
        // Opcode 0 — handshake. Ответ READY (opcode 1) обязательно вычитываем.
        pipe.send_frame(0, &json!({ "v": 1, "client_id": app_id }))?;
        let (opcode, payload) = pipe.recv_frame()?;
        if opcode == 2 {
            return Err(format!("Discord closed IPC during handshake: {payload}").into());
        }
        Ok(pipe)
    }

    fn send_frame(&mut self, opcode: u32, payload: &Value) -> Result<(), Box<dyn std::error::Error>> {
        let body = serde_json::to_vec(payload)?;
        let mut frame = Vec::with_capacity(8 + body.len());
        frame.extend_from_slice(&opcode.to_le_bytes());
        frame.extend_from_slice(&(body.len() as u32).to_le_bytes());
        frame.extend_from_slice(&body);
        self.file.write_all(&frame)?;
        self.file.flush()?;
        Ok(())
    }

    fn recv_frame(&mut self) -> Result<(u32, Value), Box<dyn std::error::Error>> {
        let mut header = [0u8; 8];
        self.file.read_exact(&mut header)?;
        let opcode = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);
        let length = u32::from_le_bytes([header[4], header[5], header[6], header[7]]) as usize;
        if length > 8 * 1024 * 1024 {
            return Err(format!("Discord IPC frame too large: {length} bytes").into());
        }
        let mut body = vec![0u8; length];
        self.file.read_exact(&mut body)?;
        let payload = if body.is_empty() {
            Value::Null
        } else {
            serde_json::from_slice(&body)?
        };
        Ok((opcode, payload))
    }

    pub fn set_activity(&mut self, activity: &Value) -> Result<(), Box<dyn std::error::Error>> {
        let payload = json!({
            "cmd": "SET_ACTIVITY",
            "args": {
                "pid": std::process::id(),
                "activity": activity,
            },
            "nonce": next_nonce(),
        });
        self.send_frame(1, &payload)?;
        let (opcode, response) = self.recv_frame()?;
        if opcode == 2 {
            return Err(format!("Discord closed IPC: {response}").into());
        }
        if response.get("evt").and_then(Value::as_str) == Some("ERROR") {
            return Err(format!("Discord IPC error: {response}").into());
        }
        Ok(())
    }

    pub fn clear_activity(&mut self) -> Result<(), Box<dyn std::error::Error>> {
        self.set_activity(&Value::Null)
    }
}

#[cfg(desktop)]
fn next_nonce() -> String {
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    format!("sonora-{}-{}", std::process::id(), COUNTER.fetch_add(1, Ordering::Relaxed))
}

#[cfg(desktop)]
type DiscordIpcState = Mutex<Option<DiscordPipe>>;

#[cfg(desktop)]
#[tauri::command]
pub fn update_discord_presence(
    app_id: String,
    title: String,
    artist: Option<String>,
    is_playing: bool,
    duration_sec: Option<i64>,
    position_sec: Option<i64>,
    censor_enabled: Option<bool>,
    discord: State<'_, DiscordIpcState>,
) -> AppResult<()> {
    let censor = censor_enabled.unwrap_or(true);
    let title = service::profanity::censor_for_discord(&title, censor);
    let artist = artist.map(|value| service::profanity::censor_for_discord(&value, censor));
    if let Err(error) =
        update_presence(discord.inner(), app_id, title, artist, is_playing, duration_sec, position_sec)
    {
        eprintln!("[Discord RPC] update presence failed: {error}");
    }
    Ok(())
}

#[cfg(desktop)]
#[tauri::command]
pub fn clear_discord_presence(
    app_id: Option<String>,
    discord: State<'_, DiscordIpcState>,
) -> AppResult<()> {
    let _ = app_id;
    clear_presence(discord.inner());
    Ok(())
}

#[cfg(not(desktop))]
#[tauri::command]
pub fn update_discord_presence(
    app_id: String,
    title: String,
    artist: Option<String>,
    is_playing: bool,
    duration_sec: Option<i64>,
    position_sec: Option<i64>,
    censor_enabled: Option<bool>,
) -> AppResult<()> {
    let _ = (
        app_id,
        title,
        artist,
        is_playing,
        duration_sec,
        position_sec,
        censor_enabled,
    );
    Ok(())
}

#[cfg(not(desktop))]
#[tauri::command]
pub fn clear_discord_presence(app_id: Option<String>) -> AppResult<()> {
    let _ = app_id;
    Ok(())
}

/// Discord RPC рвёт IPC-пайп, если `state` или `details` короче 2 символов.
/// Пустое значение заменяем на fallback, однобуквенное дополняем пробелом.
#[cfg(desktop)]
fn normalize_activity_text(value: &str, fallback: &str) -> String {
    let trimmed = value.trim();
    let base = if trimmed.is_empty() { fallback } else { trimmed };
    if base.chars().count() == 1 {
        format!("{base} ")
    } else {
        base.to_string()
    }
}

#[cfg(desktop)]
fn build_activity(state_text: &str, details_text: &str, start_sec: i64) -> Value {
    // Тип активности не задаём (стандартный Playing): Discord IPC часто
    // отклоняет Listening от сторонних Application ID.
    let mut activity = json!({
        "state": state_text,
        "details": details_text,
        "assets": {
            "large_image": "icon",
            "large_text": "Sonora",
        },
    });
    if start_sec > 0 {
        activity["timestamps"] = json!({ "start": start_sec });
    }
    activity
}

#[cfg(desktop)]
fn update_presence(
    state: &DiscordIpcState,
    app_id: String,
    title: String,
    artist: Option<String>,
    is_playing: bool,
    duration_sec: Option<i64>,
    position_sec: Option<i64>,
) -> Result<(), Box<dyn std::error::Error>> {
    let app_id = app_id.trim();
    let app_id = if app_id.is_empty() {
        DEFAULT_DISCORD_APP_ID
    } else {
        app_id
    };
    if title.trim().is_empty() {
        return Ok(());
    }

    // Discord ожидает Unix timestamp в секундах (10 цифр), а не в миллисекундах.
    let now_sec = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    let start_sec = if is_playing && duration_sec.unwrap_or(0) > 0 {
        (now_sec - position_sec.unwrap_or(0).max(0)).max(0)
    } else {
        0
    };

    let state_text = normalize_activity_text(&title, "Sonora");
    let details_text = normalize_activity_text(
        artist.as_deref().unwrap_or(""),
        "Неизвестный исполнитель",
    );

    let activity = build_activity(&state_text, &details_text, start_sec);

    let mut guard = state
        .lock()
        .map_err(|_| std::io::Error::other("Discord IPC state mutex poisoned"))?;

    // Переиспользуем уже подключённый пайп. Если его нет, он от другого
    // приложения или set_activity завершился ошибкой — пересоздадим ниже.
    let needs_reconnect = match guard.as_mut() {
        Some(pipe) if pipe.app_id == app_id => match pipe.set_activity(&activity) {
            Ok(()) => return Ok(()),
            Err(error) => {
                eprintln!("[Discord RPC] set_activity failed, recreating connection: {error}");
                true
            }
        },
        Some(_) => true,
        None => true,
    };

    if needs_reconnect {
        *guard = None;
        let mut pipe = DiscordPipe::connect(app_id).map_err(|error| {
            eprintln!(
                "[Discord RPC] connect failed (Discord may be closed or running with different privileges): {error}"
            );
            error
        })?;
        if let Err(error) = pipe.set_activity(&activity) {
            eprintln!("[Discord RPC] set_activity failed after reconnect: {error}");
            return Err(error);
        }
        // Пайп остаётся в State, чтобы соединение не закрывалось и статус жил в профиле.
        *guard = Some(pipe);
    }

    Ok(())
}

#[cfg(desktop)]
fn clear_presence(state: &DiscordIpcState) {
    let mut guard = match state.lock() {
        Ok(guard) => guard,
        Err(error) => {
            eprintln!("[Discord RPC] state lock failed on clear: {error}");
            return;
        }
    };

    let Some(mut pipe) = guard.take() else {
        return;
    };

    if let Err(error) = pipe.clear_activity() {
        eprintln!("[Discord RPC] clear_activity failed: {error}");
    }
    // File закроется при drop, дополнительно пайп закрывать не нужно.
}