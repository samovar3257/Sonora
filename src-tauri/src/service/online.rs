//! Онлайн-режим: разрешение ссылок (YouTube / SoundCloud / Spotify / прямой URL)
//! через `yt-dlp`, установка `yt-dlp` в один клик и сохранение трека в медиатеку.

use std::path::{Path, PathBuf};

#[cfg(desktop)]
use std::process::Command;

use crate::error::{AppError, AppResult};
use crate::models::{OnlinePlaylist, OnlinePlaylistEntry, OnlineSource, OnlineTrack, Track};
use crate::state::AppState;

/// Расширения прямых ссылок на аудиофайлы.
const AUDIO_EXTENSIONS: [&str; 6] = ["mp3", "m4a", "ogg", "flac", "wav", "opus"];

/// Расширения, которые могут оказаться в папке после скачивания yt-dlp
/// (включая контейнер webm для резервного варианта без постобработки).
const SAVED_AUDIO_EXTENSIONS: [&str; 8] = [
    "mp3", "m4a", "ogg", "flac", "wav", "opus", "webm", "aac",
];

const USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

fn code_err(code: &str, message: impl Into<String>) -> AppError {
    AppError::Code {
        code: code.to_string(),
        message: message.into(),
    }
}

fn ytdlp_missing() -> AppError {
    code_err(
        "YTDLP_MISSING",
        "движок yt-dlp не найден — установите его в один клик или положите yt-dlp.exe рядом с Sonora",
    )
}

// ---------------------------------------------------------------------------
// Разбор ссылок
// ---------------------------------------------------------------------------

/// Извлекает host из URL (без схемы, порта и пути).
pub fn host_of(url: &str) -> String {
    let trimmed = url.trim();
    let without_scheme = trimmed.split("://").nth(1).unwrap_or(trimmed);
    let authority = without_scheme
        .split(['/', '?', '#'])
        .next()
        .unwrap_or("");
    let host = authority.rsplit('@').next().unwrap_or(authority);
    let host = host.split(':').next().unwrap_or(host);
    host.trim_end_matches('.').to_lowercase()
}

fn is_http_url(value: &str) -> bool {
    let lower = value.trim().to_lowercase();
    lower.starts_with("http://") || lower.starts_with("https://")
}

pub fn is_spotify_url(url: &str) -> bool {
    let host = host_of(url);
    host == "spotify.com"
        || host.ends_with(".spotify.com")
        || host == "spotify.link"
        || host == "spoti.fi"
}

pub fn is_youtube_url(url: &str) -> bool {
    let host = host_of(url);
    host == "youtube.com"
        || host.ends_with(".youtube.com")
        || host == "youtu.be"
        || host.ends_with(".youtu.be")
}

pub fn is_soundcloud_url(url: &str) -> bool {
    let host = host_of(url);
    host == "soundcloud.com"
        || host.ends_with(".soundcloud.com")
        || host == "snd.sc"
}

/// Путь URL в нижнем регистре (без хоста, query и fragment).
fn url_path(url: &str) -> String {
    let trimmed = url.trim();
    let after_scheme = trimmed.split("://").nth(1).unwrap_or(trimmed);
    let path_and_query = match after_scheme.find('/') {
        Some(index) => &after_scheme[index..],
        None => "",
    };
    path_and_query
        .split(['?', '#'])
        .next()
        .unwrap_or("")
        .to_lowercase()
}

/// true, если ссылка ведёт на YouTube-плейлист / альбом / список канала.
pub fn is_youtube_playlist_url(url: &str) -> bool {
    if !is_youtube_url(url) {
        return false;
    }
    let lower = url.trim().to_lowercase();
    let query = lower
        .split_once('?')
        .map(|(_, rest)| rest.split('#').next().unwrap_or(rest))
        .unwrap_or("");
    let has_list_param = query.split('&').any(|part| {
        let mut pieces = part.splitn(2, '=');
        matches!(pieces.next(), Some("list"))
            && pieces
                .next()
                .map(|value| !value.trim().is_empty())
                .unwrap_or(false)
    });
    if has_list_param {
        return true;
    }
    let path = url_path(&lower);
    path.starts_with("/playlist")
        || path.starts_with("/channel/")
        || path.starts_with("/user/")
        || path.starts_with("/c/")
        || path.starts_with("/@")
}

/// true, если ссылка ведёт на SoundCloud set / альбом / плейлист
/// (`soundcloud.com/<user>/sets/<name>`).
pub fn is_soundcloud_playlist_url(url: &str) -> bool {
    if !is_soundcloud_url(url) {
        return false;
    }
    let path = url_path(url);
    let segments: Vec<&str> = path.split('/').filter(|segment| !segment.is_empty()).collect();
    segments
        .iter()
        .skip(1)
        .any(|segment| *segment == "sets" || *segment == "playlists")
}

/// Ссылка без схемы (`spotify.com/track/...`) → нормализованный https-URL.
fn normalize_input(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let lower = trimmed.to_lowercase();
    if lower.starts_with("http://") || lower.starts_with("https://") {
        return trimmed.to_string();
    }
    let looks_like_host = lower.starts_with("www.")
        || lower.starts_with("spotify.com")
        || lower.starts_with("open.spotify.com")
        || lower.starts_with("play.spotify.com")
        || lower.starts_with("spotify.link")
        || lower.starts_with("spoti.fi")
        || lower.starts_with("soundcloud.com")
        || lower.starts_with("m.soundcloud.com")
        || lower.starts_with("on.soundcloud.com")
        || lower.starts_with("snd.sc")
        || lower.starts_with("youtube.com")
        || lower.starts_with("www.youtube.com")
        || lower.starts_with("m.youtube.com")
        || lower.starts_with("music.youtube.com")
        || lower.starts_with("youtu.be");
    if looks_like_host {
        format!("https://{trimmed}")
    } else {
        trimmed.to_string()
    }
}

fn hex_val(byte: u8) -> Option<u8> {
    match byte {
        b'0'..=b'9' => Some(byte - b'0'),
        b'a'..=b'f' => Some(byte - b'a' + 10),
        b'A'..=b'F' => Some(byte - b'A' + 10),
        _ => None,
    }
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (hex_val(bytes[i + 1]), hex_val(bytes[i + 2])) {
                out.push(hi * 16 + lo);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn url_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len() * 3);
    for byte in input.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char);
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

/// true, если ссылка ведёт на аудиофайл по расширению (`.mp3`, `.flac`, …).
pub fn is_direct_audio_url(url: &str) -> bool {
    let lower = url
        .split(['?', '#'])
        .next()
        .unwrap_or(url)
        .trim()
        .to_lowercase();
    AUDIO_EXTENSIONS
        .iter()
        .any(|ext| lower.ends_with(&format!(".{ext}")))
}

/// Имя трека из URL: `https://host/My%20Song.mp3?x=1` → `My Song`.
pub fn title_from_url(url: &str) -> String {
    let without_fragment = url.split('#').next().unwrap_or(url);
    let without_query = without_fragment.split('?').next().unwrap_or(without_fragment);
    let path = match without_query.split("://").nth(1) {
        Some(rest) => match rest.find('/') {
            Some(index) => &rest[index..],
            None => "",
        },
        None => without_query,
    };
    let last = path.rsplit('/').find(|part| !part.trim().is_empty()).unwrap_or("");
    let decoded = percent_decode(last);
    let stem = match decoded.rfind('.') {
        Some(dot) => {
            let ext = decoded[dot + 1..].to_lowercase();
            if !ext.is_empty() && ext.len() <= 5 && ext.chars().all(|c| c.is_ascii_alphanumeric()) {
                &decoded[..dot]
            } else {
                decoded.as_str()
            }
        }
        None => decoded.as_str(),
    };
    let cleaned = stem.replace(['_', '+'], " ");
    let cleaned = cleaned.trim();
    if !cleaned.is_empty() {
        return cleaned.to_string();
    }
    let host = host_of(url);
    if !host.is_empty() {
        return host;
    }
    "Online track".to_string()
}

fn direct_online_track(source_url: &str, stream_url: &str) -> OnlineTrack {
    OnlineTrack {
        title: title_from_url(source_url),
        artist: None,
        album: None,
        duration_ms: None,
        cover_url: None,
        stream_url: stream_url.to_string(),
        source_url: source_url.to_string(),
        download_target: stream_url.to_string(),
        is_online: true,
        source: "direct".to_string(),
    }
}

// ---------------------------------------------------------------------------
// Разбор HTML Spotify (og:title / og:description)
// ---------------------------------------------------------------------------

/// Поиск подстроки без учёта ASCII-регистра. Возвращает байтовый индекс в `haystack`.
fn find_ci(haystack: &str, needle: &str) -> Option<usize> {
    let needle_chars: Vec<char> = needle.chars().map(|c| c.to_ascii_lowercase()).collect();
    if needle_chars.is_empty() {
        return Some(0);
    }
    let chars: Vec<(usize, char)> = haystack.char_indices().collect();
    let lower: Vec<char> = chars.iter().map(|(_, c)| c.to_ascii_lowercase()).collect();
    if needle_chars.len() > lower.len() {
        return None;
    }
    (0..=lower.len() - needle_chars.len())
        .find(|&i| lower[i..i + needle_chars.len()] == needle_chars[..])
        .map(|i| chars[i].0)
}

fn strip_suffix_ci<'a>(text: &'a str, suffix: &str) -> Option<&'a str> {
    let idx = find_ci(text, suffix)?;
    let end = idx + suffix.len();
    if end == text.len() {
        Some(text[..idx].trim_end())
    } else {
        None
    }
}

fn html_unescape(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(idx) = rest.find('&') {
        out.push_str(&rest[..idx]);
        rest = &rest[idx..];
        if let Some(semi) = rest.find(';') {
            if semi <= 12 {
                let entity = &rest[1..semi];
                let decoded = match entity {
                    "amp" => Some('&'),
                    "quot" => Some('"'),
                    "apos" | "#39" | "#x27" | "#X27" => Some('\''),
                    "lt" => Some('<'),
                    "gt" => Some('>'),
                    "nbsp" => Some(' '),
                    _ => {
                        let code = if let Some(hex) = entity
                            .strip_prefix("#x")
                            .or_else(|| entity.strip_prefix("#X"))
                        {
                            u32::from_str_radix(hex, 16).ok()
                        } else if let Some(dec) = entity.strip_prefix('#') {
                            dec.parse::<u32>().ok()
                        } else {
                            None
                        };
                        code.and_then(char::from_u32)
                    }
                };
                if let Some(ch) = decoded {
                    out.push(ch);
                    rest = &rest[semi + 1..];
                    continue;
                }
            }
        }
        out.push('&');
        rest = &rest[1..];
    }
    out.push_str(rest);
    out
}

/// Достаёт значение атрибута из одного HTML-тега (значение в кавычках или без).
fn extract_attr(tag: &str, attr: &str) -> Option<String> {
    let needle = format!("{attr}=");
    let mut search_from = 0usize;
    while let Some(rel) = find_ci(&tag[search_from..], &needle) {
        let idx = search_from + rel;
        let boundary_before = tag[..idx]
            .chars()
            .next_back()
            .map(|c| c.is_whitespace())
            .unwrap_or(true);
        if boundary_before {
            let value_start = idx + needle.len();
            let tail = &tag[value_start..];
            let trimmed = tail.trim_start();
            let ws_len = tail.len() - trimmed.len();
            let absolute_value_start = value_start + ws_len;
            let mut chars = trimmed.chars();
            if let Some(quote) = chars.next() {
                if quote == '"' || quote == '\'' {
                    let inner_start = absolute_value_start + quote.len_utf8();
                    if let Some(end_rel) = tag[inner_start..].find(quote) {
                        return Some(tag[inner_start..inner_start + end_rel].to_string());
                    }
                    return None;
                }
                let end_rel = trimmed
                    .find(|c: char| c.is_whitespace() || c == '>' || c == '/')
                    .unwrap_or(trimmed.len());
                if end_rel == 0 {
                    return None;
                }
                return Some(trimmed[..end_rel].to_string());
            }
        }
        search_from = idx + needle.len();
    }
    None
}

/// Находит `<meta property/name="key" content="...">` и возвращает content.
pub fn extract_meta_content(html: &str, key: &str) -> Option<String> {
    let mut offset = 0usize;
    while let Some(rel) = find_ci(&html[offset..], "<meta") {
        let start = offset + rel;
        let Some(end_rel) = html[start..].find('>') else {
            break;
        };
        let tag = &html[start..start + end_rel + 1];
        let tag_lower = tag.to_lowercase();
        let matches_key = tag_lower.contains(&format!("property=\"{key}\""))
            || tag_lower.contains(&format!("name=\"{key}\""))
            || tag_lower.contains(&format!("property='{key}'"))
            || tag_lower.contains(&format!("name='{key}'"))
            || tag_lower.contains(&format!("property={key}"))
            || tag_lower.contains(&format!("name={key}"));
        if matches_key {
            if let Some(content) = extract_attr(tag, "content") {
                return Some(html_unescape(&content));
            }
        }
        offset = start + 5;
    }
    None
}

/// Извлекает название и исполнителя из HTML-страницы Spotify.
///
/// Spotify отдаёт `og:title` вида `Song - song by Artist | Spotify`
/// (или просто `Song | Spotify`) и `og:description` вида `Artist · Song · Year`.
pub fn parse_spotify_meta(html: &str) -> (Option<String>, Option<String>) {
    let raw_title = extract_meta_content(html, "og:title")
        .or_else(|| extract_meta_content(html, "twitter:title"));
    let raw_desc = extract_meta_content(html, "og:description")
        .or_else(|| extract_meta_content(html, "twitter:description"));

    let mut title: Option<String> = None;
    let mut artist: Option<String> = None;

    if let Some(raw) = raw_title {
        let cleaned = strip_suffix_ci(&raw, " | spotify")
            .map(str::to_string)
            .unwrap_or(raw);
        const SONG_BY: &str = " - song by ";
        if let Some(idx) = find_ci(&cleaned, SONG_BY) {
            let (song, rest) = cleaned.split_at(idx);
            let artist_part = &rest[SONG_BY.len()..];
            title = Some(song.trim().to_string()).filter(|s| !s.is_empty());
            artist = Some(artist_part.trim().to_string()).filter(|s| !s.is_empty());
        } else {
            title = Some(cleaned.trim().to_string()).filter(|s| !s.is_empty());
        }
    }

    if artist.is_none() {
        if let Some(desc) = raw_desc {
            for sep in [" · ", " • ", " – ", " - "] {
                if let Some((first, _)) = desc.split_once(sep) {
                    let candidate = first.trim();
                    let lower = candidate.to_lowercase();
                    if !candidate.is_empty()
                        && !matches!(
                            lower.as_str(),
                            "spotify" | "listen to" | "preview" | "playlist" | "album"
                        )
                    {
                        artist = Some(candidate.to_string());
                        break;
                    }
                }
            }
        }
    }

    (title, artist)
}

// ---------------------------------------------------------------------------
// HTTP-клиент (desktop)
// ---------------------------------------------------------------------------

#[cfg(desktop)]
fn http_client() -> AppResult<reqwest::Client> {
    reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| code_err("HTTP_CLIENT", e.to_string()))
}

#[cfg(desktop)]
fn content_type_is_audio(content_type: &str) -> bool {
    let ct = content_type
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_lowercase();
    ct.starts_with("audio/") || ct == "application/ogg" || ct.contains("mpegurl")
}

/// Проверяет, отдаёт ли сервер по ссылке аудиопоток (без расширения в URL).
#[cfg(desktop)]
async fn url_serves_audio(url: &str) -> bool {
    let Ok(client) = http_client() else {
        return false;
    };
    if let Ok(response) = client.head(url).send().await {
        if response.status().is_success() {
            if let Some(ct) = response
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|value| value.to_str().ok())
            {
                if content_type_is_audio(ct) {
                    return true;
                }
            }
        }
    }
    if let Ok(response) = client
        .get(url)
        .header(reqwest::header::RANGE, "bytes=0-1023")
        .send()
        .await
    {
        let status = response.status();
        if status.is_success() || status.as_u16() == 206 {
            if let Some(ct) = response
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|value| value.to_str().ok())
            {
                return content_type_is_audio(ct);
            }
        }
    }
    false
}

/// Скачивает HTML страницы Spotify и превращает ссылку в поисковый запрос
/// `ytsearch1:<Artist> - <Title>`. Если в HTML нет og-тегов, пробует oEmbed.
#[cfg(desktop)]
async fn spotify_to_search(url: &str) -> AppResult<String> {
    let client = http_client()?;

    let html_result = client
        .get(url)
        .header(
            reqwest::header::ACCEPT,
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        )
        .header(reqwest::header::ACCEPT_LANGUAGE, "en-US,en;q=0.9")
        .send()
        .await;

    let mut last_error: Option<String> = None;
    match html_result {
        Ok(response) if response.status().is_success() => match response.text().await {
            Ok(html) => {
                let (title, artist) = parse_spotify_meta(&html);
                if let Some(title) = title {
                    return Ok(build_search_target(&title, artist.as_deref()));
                }
            }
            Err(error) => last_error = Some(error.to_string()),
        },
        Ok(response) => last_error = Some(format!("HTTP {}", response.status())),
        Err(error) => last_error = Some(error.to_string()),
    }

    // Резерв: публичный oEmbed Spotify (`title`, `author_name`).
    let oembed_url = format!(
        "https://open.spotify.com/oembed?url={}",
        url_encode(url)
    );
    match client.get(&oembed_url).send().await {
        Ok(response) if response.status().is_success() => {
            let body = response
                .text()
                .await
                .map_err(|e| code_err("SPOTIFY_FETCH_FAILED", e.to_string()))?;
            let json: serde_json::Value = serde_json::from_str(&body)
                .map_err(|e| code_err("SPOTIFY_PARSE_FAILED", e.to_string()))?;
            if let Some(title) = str_field(&json, "title") {
                let artist = str_field(&json, "author_name");
                return Ok(build_search_target(&title, artist.as_deref()));
            }
            Err(code_err(
                "SPOTIFY_PARSE_FAILED",
                "не удалось извлечь название трека со страницы Spotify",
            ))
        }
        Ok(response) => Err(code_err(
            "SPOTIFY_FETCH_FAILED",
            last_error.unwrap_or_else(|| format!("HTTP {}", response.status())),
        )),
        Err(error) => Err(code_err(
            "SPOTIFY_FETCH_FAILED",
            last_error.unwrap_or_else(|| error.to_string()),
        )),
    }
}

fn build_search_target(title: &str, artist: Option<&str>) -> String {
    let title = title.trim();
    match artist.map(str::trim).filter(|value| !value.is_empty()) {
        Some(artist) => format!("ytsearch1:{artist} - {title}"),
        None => format!("ytsearch1:{title}"),
    }
}

fn str_field(value: &serde_json::Value, key: &str) -> Option<String> {
    value
        .get(key)
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned)
}

// ---------------------------------------------------------------------------
// yt-dlp: поиск, вызов, разбор JSON
// ---------------------------------------------------------------------------

fn ytdlp_file_name() -> &'static str {
    if cfg!(windows) {
        "yt-dlp.exe"
    } else {
        "yt-dlp"
    }
}

/// Ищет `yt-dlp`: сначала рядом с исполняемым файлом Sonora, затем в `PATH`.
pub fn find_ytdlp() -> Option<PathBuf> {
    let file_name = ytdlp_file_name();
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let candidate = dir.join(file_name);
            if candidate.is_file() {
                return Some(candidate);
            }
            if cfg!(windows) {
                let alt = dir.join("yt-dlp");
                if alt.is_file() {
                    return Some(alt);
                }
            }
        }
    }
    if let Some(path_var) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path_var) {
            let candidate = dir.join(file_name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}

#[cfg(desktop)]
fn hidden_command(program: &Path) -> Command {
    let mut cmd = Command::new(program);
    // yt-dlp — Python-программа: принудительно переводим её stdout/stderr
    // в UTF-8, чтобы русскоязычные системные ошибки Windows не превращались
    // в «кракозябры» при декодировании на стороне Rust.
    cmd.env("PYTHONUTF8", "1");
    cmd.env("PYTHONIOENCODING", "utf-8");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

/// Оценка «похожести на русский текст» для выбора между CP1251 и CP866.
/// У правильной кодировки больше строчных кириллических букв и меньше
/// псевдографики/редких символов.
#[cfg(desktop)]
fn russian_text_score(text: &str) -> i32 {
    text.chars()
        .map(|ch| match ch {
            'а'..='я' | 'ё' => 2,
            'А'..='Я' | 'Ё' => 1,
            '\u{2500}'..='\u{257F}' => -3, // псевдографика CP866
            ' ' => 1,
            c if c.is_ascii() => 0,
            c if c.is_alphanumeric() => -1,
            _ => -2,
        })
        .sum()
}

/// Декодирует байты вывода `yt-dlp` без символов замены:
/// 1) строгий UTF-8; 2) CP1251 / CP866 (системные ошибки Windows вроде
/// `WinError 10054` на русской Windows) — выбирается вариант с более
/// осмысленным русским текстом; 3) в крайнем случае — lossy-декодирование.
#[cfg(desktop)]
fn decode_process_output(bytes: &[u8]) -> String {
    if let Ok(text) = std::str::from_utf8(bytes) {
        return text.to_string();
    }
    let (cp1251, cp1251_errors) = encoding_rs::WINDOWS_1251.decode_without_bom_handling(bytes);
    let (cp866, cp866_errors) = encoding_rs::IBM866.decode_without_bom_handling(bytes);
    let cp1251 = (!cp1251_errors).then(|| cp1251.into_owned());
    let cp866 = (!cp866_errors).then(|| cp866.into_owned());
    match (cp1251, cp866) {
        (Some(win1251), Some(oem866)) => {
            if russian_text_score(&win1251) >= russian_text_score(&oem866) {
                win1251
            } else {
                oem866
            }
        }
        (Some(win1251), None) => win1251,
        (None, Some(oem866)) => oem866,
        (None, None) => String::from_utf8_lossy(bytes).into_owned(),
    }
}

#[cfg(desktop)]
fn stderr_tail(stderr: &[u8]) -> String {
    let text = decode_process_output(stderr);
    text.lines()
        .rev()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .unwrap_or("")
        .to_string()
}

/// Исполнитель из полей `artist` / `creator` / `uploader` / `channel`
/// с очисткой автосгенерированного суффикса ` - Topic`.
#[cfg(desktop)]
fn artist_name_from_value(value: &serde_json::Value) -> Option<String> {
    str_field(value, "artist")
        .or_else(|| str_field(value, "creator"))
        .or_else(|| str_field(value, "uploader"))
        .or_else(|| str_field(value, "channel"))
        .map(|name| {
            let trimmed = name.trim();
            trimmed
                .strip_suffix(" - Topic")
                .unwrap_or(trimmed)
                .trim()
                .to_string()
        })
        .filter(|name| !name.is_empty())
}

/// Обложка из `thumbnail` или самой широкой записи `thumbnails`.
#[cfg(desktop)]
fn cover_url_from_value(value: &serde_json::Value) -> Option<String> {
    use serde_json::Value;

    str_field(value, "thumbnail").or_else(|| {
        value
            .get("thumbnails")
            .and_then(Value::as_array)
            .and_then(|items| {
                items
                    .iter()
                    .filter(|item| item.get("url").and_then(Value::as_str).is_some())
                    .max_by_key(|item| {
                        item.get("width")
                            .and_then(Value::as_u64)
                            .unwrap_or(0)
                    })
                    .and_then(|item| item.get("url").and_then(Value::as_str))
                    .map(ToOwned::to_owned)
            })
    })
}

/// Длительность в миллисекундах из поля `duration` (в секундах).
#[cfg(desktop)]
fn duration_ms_from_value(value: &serde_json::Value) -> Option<i64> {
    value
        .get("duration")
        .and_then(serde_json::Value::as_f64)
        .filter(|duration| *duration > 0.0)
        .map(|duration| (duration * 1000.0).round() as i64)
}

/// Протоколы манифестов, которые HTML5 `<audio>` в WebView2 не воспроизводит.
#[cfg(desktop)]
const HLS_DASH_PROTOCOLS: [&str; 3] = ["m3u8", "m3u8_native", "http_dash_segments"];

/// URL указывает на HLS/DASH-манифест (`.m3u8` / `.mpd`).
#[cfg(desktop)]
fn is_manifest_url(url: &str) -> bool {
    let trimmed = url.trim();
    let after_scheme = trimmed.split("://").nth(1).unwrap_or(trimmed);
    let path = after_scheme
        .split(['?', '#'])
        .next()
        .unwrap_or(after_scheme)
        .to_lowercase();
    path.contains(".m3u8") || path.ends_with(".mpd")
}

/// Формат из `formats[]` yt-dlp — прогрессивный http(s)-аудиопоток:
/// только аудио, протокол строго `http`/`https`, без HLS/DASH и `.m3u8`.
#[cfg(desktop)]
fn is_progressive_audio_format(format: &serde_json::Value) -> bool {
    let Some(url) = str_field(format, "url") else {
        return false;
    };
    if !is_http_url(&url) || is_manifest_url(&url) {
        return false;
    }
    let protocol = str_field(format, "protocol")
        .unwrap_or_default()
        .to_lowercase();
    if HLS_DASH_PROTOCOLS.contains(&protocol.as_str()) || (protocol != "http" && protocol != "https")
    {
        return false;
    }
    // Только аудио: acodec != "none", vcodec == "none" (или отсутствует).
    if let Some(acodec) = str_field(format, "acodec") {
        if acodec.eq_ignore_ascii_case("none") {
            return false;
        }
    }
    if let Some(vcodec) = str_field(format, "vcodec") {
        if !vcodec.eq_ignore_ascii_case("none") {
            return false;
        }
    }
    if let Some(ext) = str_field(format, "ext") {
        let ext = ext.to_lowercase();
        if ext == "m3u8" || ext == "mpd" {
            return false;
        }
    }
    true
}

/// Ранг прогрессивного формата (чем больше, тем предпочтительнее):
/// 1) категория (для SoundCloud — `http_mp3_128` / `http_opus_64`,
///    для YouTube — `m4a` / `webm`), 2) https > http, 3) битрейт.
#[cfg(desktop)]
fn format_rank(format: &serde_json::Value, source: &str) -> (u8, u8, u32) {
    let format_id = str_field(format, "format_id")
        .unwrap_or_default()
        .to_lowercase();
    let ext = str_field(format, "ext").unwrap_or_default().to_lowercase();
    let protocol = str_field(format, "protocol")
        .unwrap_or_default()
        .to_lowercase();
    let abr = format
        .get("abr")
        .and_then(serde_json::Value::as_f64)
        .or_else(|| format.get("tbr").and_then(serde_json::Value::as_f64))
        .unwrap_or(0.0);

    let category = match source {
        "soundcloud" => {
            if format_id == "http_mp3_128" {
                6
            } else if format_id == "http_opus_64" {
                5
            } else if format_id.starts_with("http_") {
                4
            } else {
                match ext.as_str() {
                    "mp3" | "m4a" => 3,
                    "webm" | "weba" | "ogg" | "opus" => 2,
                    _ => 1,
                }
            }
        }
        "youtube" => match ext.as_str() {
            "m4a" => 6,
            "webm" | "weba" => 5,
            "mp3" => 4,
            "ogg" | "opus" => 3,
            _ => 1,
        },
        _ => match ext.as_str() {
            "m4a" => 6,
            "mp3" => 5,
            "webm" | "weba" | "ogg" | "opus" => 4,
            "aac" => 3,
            _ => 1,
        },
    };
    let transport = if protocol == "https" { 2 } else { 1 };
    let bitrate = abr.max(0.0).round() as u32;
    (category, transport, bitrate)
}

/// Выбирает прямую ссылку на прогрессивный аудиопоток из `formats[]`.
/// Верхнеуровневый `url` используется только как резерв и только если он
/// сам не является HLS/DASH-манифестом.
#[cfg(desktop)]
fn select_progressive_stream_url(value: &serde_json::Value, source: &str) -> Option<String> {
    use serde_json::Value;

    if let Some(formats) = value.get("formats").and_then(Value::as_array) {
        let best = formats
            .iter()
            .filter(|format| is_progressive_audio_format(format))
            .max_by_key(|format| format_rank(format, source));
        if let Some(url) = best.and_then(|format| str_field(format, "url")) {
            return Some(url);
        }
    }

    let top_level = str_field(value, "url").or_else(|| {
        value
            .get("requested_downloads")
            .and_then(Value::as_array)
            .and_then(|items| items.first())
            .and_then(|item| str_field(item, "url"))
    })?;
    if is_http_url(&top_level) && !is_manifest_url(&top_level) {
        Some(top_level)
    } else {
        None
    }
}

#[cfg(desktop)]
fn online_track_from_json(
    value: &serde_json::Value,
    original: &str,
    target: &str,
) -> AppResult<OnlineTrack> {
    let title = str_field(value, "title")
        .or_else(|| str_field(value, "fulltitle"))
        .unwrap_or_else(|| title_from_url(original));

    let artist = artist_name_from_value(value);
    let album = str_field(value, "album");
    let duration_ms = duration_ms_from_value(value);
    let cover_url = cover_url_from_value(value);

    let source = if is_spotify_url(original) {
        "spotify"
    } else if is_youtube_url(original) || is_youtube_url(target) {
        "youtube"
    } else if is_soundcloud_url(original) || is_soundcloud_url(target) {
        "soundcloud"
    } else if target.starts_with("ytsearch") || !is_http_url(original) {
        "search"
    } else {
        let extractor = str_field(value, "extractor_key")
            .or_else(|| str_field(value, "extractor"))
            .unwrap_or_default()
            .to_lowercase();
        if extractor.contains("youtube") {
            "youtube"
        } else if extractor.contains("soundcloud") {
            "soundcloud"
        } else {
            "online"
        }
    };

    let stream_url = select_progressive_stream_url(value, source).ok_or_else(|| {
        code_err(
            "YTDLP_NO_STREAM",
            "yt-dlp не вернул прогрессивный http(s)-аудиопоток (доступен только HLS/DASH)",
        )
    })?;

    Ok(OnlineTrack {
        title,
        artist,
        album,
        duration_ms,
        cover_url,
        stream_url,
        source_url: original.to_string(),
        download_target: target.to_string(),
        is_online: true,
        source: source.to_string(),
    })
}

#[cfg(desktop)]
fn resolve_with_ytdlp(original: &str, target: &str) -> AppResult<OnlineTrack> {
    let ytdlp = find_ytdlp().ok_or_else(ytdlp_missing)?;
    // Без `-f`: нужен полный массив `formats`, из которого ниже выбирается
    // строго прогрессивный http(s)-аудиопоток (HLS/DASH WebView2 не проиграет).
    let output = hidden_command(&ytdlp)
        .arg("--dump-single-json")
        .arg("--no-playlist")
        .arg("--no-warnings")
        .arg(target)
        .output()
        .map_err(|e| code_err("YTDLP_FAILED", e.to_string()))?;

    if !output.status.success() {
        let message = stderr_tail(&output.stderr);
        return Err(code_err(
            "YTDLP_FAILED",
            if message.is_empty() {
                format!("yt-dlp завершился с кодом {}", output.status)
            } else {
                message
            },
        ));
    }

    let stdout = decode_process_output(&output.stdout);
    let stdout = stdout.trim();
    let json_line = stdout
        .lines()
        .rev()
        .find(|line| line.trim_start().starts_with('{'))
        .unwrap_or(stdout);
    let value: serde_json::Value = serde_json::from_str(json_line.trim())
        .map_err(|e| code_err("YTDLP_PARSE_FAILED", e.to_string()))?;
    online_track_from_json(&value, original, target)
}

#[cfg(desktop)]
async fn resolve_with_ytdlp_async(original: &str, target: &str) -> AppResult<OnlineTrack> {
    let original_owned = original.to_string();
    let target_owned = target.to_string();
    tauri::async_runtime::spawn_blocking(move || {
        resolve_with_ytdlp(&original_owned, &target_owned)
    })
    .await
    .map_err(|e| code_err("YTDLP_TASK_FAILED", e.to_string()))?
}

/// Разрешает ссылку в онлайн-трек: прямой аудиофайл возвращается сразу,
/// Spotify/YouTube/SoundCloud и поисковые запросы обрабатываются через yt-dlp.
pub async fn resolve_online_track(raw_url: &str) -> AppResult<OnlineTrack> {
    let input = normalize_input(raw_url);
    if input.is_empty() {
        return Err(code_err("EMPTY_URL", "укажите ссылку на трек"));
    }
    if is_direct_audio_url(&input) {
        return Ok(direct_online_track(&input, &input));
    }

    #[cfg(desktop)]
    {
        if is_spotify_url(&input) {
            let search = spotify_to_search(&input).await?;
            return resolve_with_ytdlp_async(&input, &search).await;
        }
        let target = if !is_http_url(&input) {
            format!("ytsearch1:{input}")
        } else if is_youtube_url(&input) || is_soundcloud_url(&input) {
            input.clone()
        } else {
            // Неизвестный http(s)-адрес: возможно, это прямой аудиопоток без расширения.
            if url_serves_audio(&input).await {
                return Ok(direct_online_track(&input, &input));
            }
            input.clone()
        };
        resolve_with_ytdlp_async(&input, &target).await
    }

    #[cfg(not(desktop))]
    {
        if is_http_url(&input) {
            Err(ytdlp_missing())
        } else {
            Err(code_err(
                "UNSUPPORTED_URL",
                "поиск по ссылкам доступен в десктопной версии",
            ))
        }
    }
}

// ---------------------------------------------------------------------------
// Плейлисты и альбомы (SoundCloud sets, YouTube playlists)
// ---------------------------------------------------------------------------

/// Достаёт JSON из stdout yt-dlp (последняя строка, начинающаяся с `{`).
#[cfg(desktop)]
fn parse_ytdlp_json(stdout: &str) -> Option<serde_json::Value> {
    let trimmed = stdout.trim();
    if trimmed.is_empty() {
        return None;
    }
    let json_line = trimmed
        .lines()
        .rev()
        .find(|line| line.trim_start().starts_with('{'))
        .unwrap_or(trimmed);
    serde_json::from_str(json_line.trim()).ok()
}

#[cfg(desktop)]
fn youtube_video_url(id: &str) -> String {
    format!("https://www.youtube.com/watch?v={id}")
}

/// Страница трека из элемента flat-плейлиста.
/// Для YouTube `url` иногда содержит только id видео — собираем watch-ссылку.
#[cfg(desktop)]
fn playlist_entry_url(value: &serde_json::Value, source_is_youtube: bool) -> Option<String> {
    if let Some(page) = str_field(value, "webpage_url") {
        if is_http_url(&page) {
            return Some(page);
        }
    }
    if let Some(url) = str_field(value, "url") {
        if is_http_url(&url) {
            return Some(url);
        }
        let candidate = url.trim();
        if source_is_youtube && !candidate.is_empty() && !candidate.contains('/') {
            return Some(youtube_video_url(candidate));
        }
    }
    if source_is_youtube {
        if let Some(id) = str_field(value, "id") {
            return Some(youtube_video_url(&id));
        }
    }
    None
}

#[cfg(desktop)]
fn playlist_entry_from_json(
    value: &serde_json::Value,
    index: usize,
    source_is_youtube: bool,
) -> Option<OnlinePlaylistEntry> {
    if !value.is_object() {
        return None;
    }
    let url = playlist_entry_url(value, source_is_youtube)?;
    let title = str_field(value, "title")
        .or_else(|| str_field(value, "fulltitle"))
        .unwrap_or_else(|| title_from_url(&url));
    let artist = artist_name_from_value(value);
    let duration_ms = duration_ms_from_value(value);
    let mut cover_url = cover_url_from_value(value);
    if cover_url.is_none() && source_is_youtube {
        if let Some(id) = str_field(value, "id") {
            cover_url = Some(format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg"));
        }
    }
    Some(OnlinePlaylistEntry {
        index,
        title,
        artist,
        duration_ms,
        url,
        cover_url,
    })
}

#[cfg(desktop)]
fn playlist_from_json(value: &serde_json::Value, original: &str) -> AppResult<OnlinePlaylist> {
    use serde_json::Value;

    let source_is_youtube = !is_soundcloud_url(original) && is_youtube_url(original);
    let title = str_field(value, "title")
        .or_else(|| str_field(value, "fulltitle"))
        .unwrap_or_else(|| title_from_url(original));
    let artist = str_field(value, "uploader")
        .or_else(|| str_field(value, "channel"))
        .or_else(|| str_field(value, "creator"))
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty());

    let mut entries: Vec<OnlinePlaylistEntry> = Vec::new();
    if let Some(items) = value.get("entries").and_then(Value::as_array) {
        for item in items {
            if let Some(entry) = playlist_entry_from_json(item, entries.len(), source_is_youtube) {
                entries.push(entry);
            }
        }
    }
    if entries.is_empty() {
        return Err(code_err(
            "PLAYLIST_EMPTY",
            "в плейлисте не найдено доступных треков",
        ));
    }

    let cover_url = cover_url_from_value(value)
        .or_else(|| entries.iter().find_map(|entry| entry.cover_url.clone()));
    let source = if is_youtube_url(original) {
        "youtube"
    } else if is_soundcloud_url(original) {
        "soundcloud"
    } else {
        "online"
    };

    Ok(OnlinePlaylist {
        title,
        artist,
        cover_url,
        source_url: original.to_string(),
        source: source.to_string(),
        entries,
    })
}

/// Быстро получает список треков плейлиста через `yt-dlp --flat-playlist`
/// (без резолва прямых потоков каждого трека).
#[cfg(desktop)]
fn resolve_playlist_with_ytdlp(original: &str) -> AppResult<OnlinePlaylist> {
    let ytdlp = find_ytdlp().ok_or_else(ytdlp_missing)?;
    let output = hidden_command(&ytdlp)
        .arg("--flat-playlist")
        .arg("--dump-single-json")
        .arg("--yes-playlist")
        .arg("--ignore-errors")
        .arg("--no-warnings")
        .arg(original)
        .output()
        .map_err(|e| code_err("YTDLP_FAILED", e.to_string()))?;

    let stdout = decode_process_output(&output.stdout);
    if !output.status.success() {
        let message = stderr_tail(&output.stderr);
        // С --ignore-errors yt-dlp может отдать частичный JSON плейлиста
        // и завершиться с ненулевым кодом — используем его, если он есть.
        if let Some(value) = parse_ytdlp_json(&stdout) {
            if value
                .get("entries")
                .and_then(serde_json::Value::as_array)
                .is_some()
            {
                return playlist_from_json(&value, original);
            }
        }
        return Err(code_err(
            "YTDLP_FAILED",
            if message.is_empty() {
                format!("yt-dlp завершился с кодом {}", output.status)
            } else {
                message
            },
        ));
    }

    let value = parse_ytdlp_json(&stdout)
        .ok_or_else(|| code_err("YTDLP_PARSE_FAILED", "не удалось разобрать список треков плейлиста"))?;
    playlist_from_json(&value, original)
}

#[cfg(desktop)]
async fn resolve_playlist_with_ytdlp_async(original: &str) -> AppResult<OnlinePlaylist> {
    let original_owned = original.to_string();
    tauri::async_runtime::spawn_blocking(move || resolve_playlist_with_ytdlp(&original_owned))
        .await
        .map_err(|e| code_err("YTDLP_TASK_FAILED", e.to_string()))?
}

/// Разрешает ссылку в одиночный трек или плейлист/альбом.
///
/// Для YouTube-плейлистов и SoundCloud-сетов возвращается только список
/// треков (метаданные), а прямые ссылки на потоки резолвятся лениво
/// через [`resolve_online_track`] в момент запуска конкретного трека.
pub async fn resolve_online_source(raw_url: &str) -> AppResult<OnlineSource> {
    let input = normalize_input(raw_url);
    if input.is_empty() {
        return Err(code_err("EMPTY_URL", "укажите ссылку на трек или плейлист"));
    }

    #[cfg(desktop)]
    {
        let is_playlist = (is_youtube_url(&input) && is_youtube_playlist_url(&input))
            || is_soundcloud_playlist_url(&input);
        if is_playlist {
            match resolve_playlist_with_ytdlp_async(&input).await {
                Ok(playlist) => return Ok(OnlineSource::Playlist { playlist }),
                // Ссылка на список оказалась одиночным видео или список пуст —
                // пробуем обычный разбор как одиночного трека.
                Err(AppError::Code { code, .. }) if code == "PLAYLIST_EMPTY" => {}
                Err(error) => return Err(error),
            }
        }
    }

    let track = resolve_online_track(&input).await?;
    Ok(OnlineSource::Track { track })
}

// ---------------------------------------------------------------------------
// Установка yt-dlp
// ---------------------------------------------------------------------------

/// Скачивает официальный yt-dlp с GitHub Releases в папку рядом с `sonora.exe`.
pub async fn download_ytdlp() -> AppResult<String> {
    #[cfg(desktop)]
    {
        let exe = std::env::current_exe()
            .map_err(|e| code_err("YTDLP_DOWNLOAD_FAILED", e.to_string()))?;
        let dir = exe
            .parent()
            .ok_or_else(|| code_err("YTDLP_DOWNLOAD_FAILED", "не удалось определить папку программы"))?;
        std::fs::create_dir_all(dir)?;

        let asset = if cfg!(windows) {
            "yt-dlp.exe"
        } else if cfg!(target_os = "macos") {
            "yt-dlp_macos"
        } else {
            "yt-dlp_linux"
        };
        let url = format!(
            "https://github.com/yt-dlp/yt-dlp/releases/latest/download/{asset}"
        );
        let dest = dir.join(asset);

        let client = http_client()?;
        let response = client
            .get(&url)
            .timeout(std::time::Duration::from_secs(300))
            .send()
            .await
            .map_err(|e| code_err("YTDLP_DOWNLOAD_FAILED", e.to_string()))?;
        if !response.status().is_success() {
            return Err(code_err(
                "YTDLP_DOWNLOAD_FAILED",
                format!("GitHub вернул HTTP {}", response.status()),
            ));
        }
        let bytes = response
            .bytes()
            .await
            .map_err(|e| code_err("YTDLP_DOWNLOAD_FAILED", e.to_string()))?;
        if bytes.len() < 100_000 {
            return Err(code_err(
                "YTDLP_DOWNLOAD_FAILED",
                "скачанный файл слишком мал и похож на ошибку",
            ));
        }

        let tmp = dir.join(format!("{asset}.download"));
        std::fs::write(&tmp, &bytes)?;
        if dest.exists() {
            let _ = std::fs::remove_file(&dest);
        }
        std::fs::rename(&tmp, &dest)?;
        Ok(dest.to_string_lossy().to_string())
    }

    #[cfg(not(desktop))]
    {
        Err(code_err(
            "YTDLP_UNSUPPORTED",
            "установка yt-dlp доступна в десктопной версии",
        ))
    }
}

// ---------------------------------------------------------------------------
// Сохранение в медиатеку
// ---------------------------------------------------------------------------

fn sanitize_filename(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        if ch.is_control() || matches!(ch, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') {
            out.push(' ');
        } else {
            out.push(ch);
        }
    }
    let collapsed = out.split_whitespace().collect::<Vec<_>>().join(" ");
    let trimmed = collapsed.trim_matches(|c: char| c == '.' || c == ' ');
    trimmed.chars().take(96).collect::<String>()
}

#[cfg(desktop)]
fn direct_filename(url: &str, content_type: &str) -> String {
    let fallback_ext = match content_type
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_lowercase()
        .as_str()
    {
        "audio/mpeg" | "audio/mp3" => "mp3",
        "audio/mp4" | "audio/x-m4a" | "audio/m4a" => "m4a",
        "audio/ogg" | "application/ogg" => "ogg",
        "audio/flac" | "audio/x-flac" => "flac",
        "audio/wav" | "audio/x-wav" | "audio/wave" => "wav",
        "audio/opus" | "audio/webm" => "opus",
        _ => "mp3",
    };
    let cleaned_url = url.split(['?', '#']).next().unwrap_or(url);
    let last = cleaned_url.rsplit('/').next().unwrap_or("");
    let decoded = percent_decode(last);
    let raw_name = decoded.trim();
    let mut stem = raw_name.to_string();
    let mut ext = fallback_ext.to_string();
    if let Some(dot) = raw_name.rfind('.') {
        let maybe_ext = raw_name[dot + 1..].to_lowercase();
        if AUDIO_EXTENSIONS.contains(&maybe_ext.as_str()) {
            stem = raw_name[..dot].to_string();
            ext = maybe_ext;
        } else if matches!(maybe_ext.as_str(), "webm" | "aac") {
            stem = raw_name[..dot].to_string();
            ext = maybe_ext;
        }
    }
    let stem = sanitize_filename(&stem);
    let stem = if stem.is_empty() {
        "Online track".to_string()
    } else {
        stem
    };
    format!("{stem}.{ext}")
}

#[cfg(desktop)]
fn unique_path(dir: &Path, filename: &str) -> PathBuf {
    let first = dir.join(filename);
    if !first.exists() {
        return first;
    }
    let path = Path::new(filename);
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Online track");
    let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("mp3");
    for index in 2..10_000u32 {
        let candidate = dir.join(format!("{stem} ({index}).{ext}"));
        if !candidate.exists() {
            return candidate;
        }
    }
    first
}

#[cfg(desktop)]
async fn download_direct(url: &str, dir: &Path) -> AppResult<PathBuf> {
    let client = http_client()?;
    let response = client
        .get(url)
        .timeout(std::time::Duration::from_secs(600))
        .send()
        .await
        .map_err(|e| code_err("DOWNLOAD_FAILED", e.to_string()))?;
    if !response.status().is_success() {
        return Err(code_err(
            "DOWNLOAD_FAILED",
            format!("сервер вернул HTTP {}", response.status()),
        ));
    }
    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("")
        .to_string();
    let bytes = response
        .bytes()
        .await
        .map_err(|e| code_err("DOWNLOAD_FAILED", e.to_string()))?;
    if bytes.is_empty() {
        return Err(code_err("DOWNLOAD_FAILED", "сервер вернул пустой файл"));
    }
    let filename = direct_filename(url, &content_type);
    let dest = unique_path(dir, &filename);
    std::fs::write(&dest, &bytes)?;
    Ok(dest)
}

#[cfg(desktop)]
fn list_audio_files(dir: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let ext = path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase();
            if SAVED_AUDIO_EXTENSIONS.contains(&ext.as_str()) {
                files.push(path);
            }
        }
    }
    files
}

#[cfg(desktop)]
fn path_from_ytdlp_output(
    stdout: &[u8],
    dir: &Path,
    before: &[PathBuf],
) -> AppResult<PathBuf> {
    let text = decode_process_output(stdout);
    for line in text.lines().rev() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let direct = PathBuf::from(trimmed);
        if direct.is_file() {
            return Ok(direct);
        }
        let joined = dir.join(trimmed);
        if joined.is_file() {
            return Ok(joined);
        }
    }
    // Резерв: самый свежий новый аудиофайл в папке.
    let after = list_audio_files(dir);
    let before_set: std::collections::HashSet<&PathBuf> = before.iter().collect();
    let mut fresh: Vec<PathBuf> = after
        .into_iter()
        .filter(|path| !before_set.contains(path))
        .collect();
    fresh.sort_by_key(|path| {
        std::fs::metadata(path)
            .and_then(|meta| meta.modified())
            .ok()
    });
    fresh
        .pop()
        .ok_or_else(|| code_err("YTDLP_SAVE_FAILED", "yt-dlp не создал аудиофайл"))
}

#[cfg(desktop)]
fn download_with_ytdlp(target: &str, dir: &Path) -> AppResult<PathBuf> {
    let ytdlp = find_ytdlp().ok_or_else(ytdlp_missing)?;
    std::fs::create_dir_all(dir)?;
    let dir_norm = dir.to_string_lossy().replace('\\', "/");
    let template = format!("{dir_norm}/%(title)s.%(ext)s");
    let before = list_audio_files(dir);

    let primary = hidden_command(&ytdlp)
        .arg("--no-playlist")
        .arg("--no-warnings")
        .arg("-x")
        .arg("--audio-format")
        .arg("mp3")
        .arg("--embed-thumbnail")
        .arg("--add-metadata")
        .arg("--no-simulate")
        .arg("--print")
        .arg("after_move:filepath")
        .arg("-o")
        .arg(&template)
        .arg(target)
        .output()
        .map_err(|e| code_err("YTDLP_SAVE_FAILED", e.to_string()))?;

    if primary.status.success() {
        if let Ok(path) = path_from_ytdlp_output(&primary.stdout, dir, &before) {
            return Ok(path);
        }
    }
    let first_error = stderr_tail(&primary.stderr);

    // Резерв на случай, если ffmpeg не установлен: качаем лучший аудиопоток как есть.
    let fallback = hidden_command(&ytdlp)
        .arg("--no-playlist")
        .arg("--no-warnings")
        .arg("-f")
        .arg("bestaudio/best")
        .arg("--no-simulate")
        .arg("--print")
        .arg("after_move:filepath")
        .arg("-o")
        .arg(&template)
        .arg(target)
        .output()
        .map_err(|e| code_err("YTDLP_SAVE_FAILED", e.to_string()))?;

    if fallback.status.success() {
        return path_from_ytdlp_output(&fallback.stdout, dir, &before);
    }
    let second_error = stderr_tail(&fallback.stderr);
    let message = if !second_error.is_empty() {
        second_error
    } else if !first_error.is_empty() {
        first_error
    } else {
        "yt-dlp не смог скачать трек".to_string()
    };
    Err(code_err("YTDLP_SAVE_FAILED", message))
}

/// Скачивает трек (или сохраняет прямую ссылку) в `target_dir` и возвращает путь к файлу.
pub async fn download_online_source(raw_url: &str, target_dir: &str) -> AppResult<PathBuf> {
    #[cfg(desktop)]
    {
        let input = normalize_input(raw_url);
        if input.is_empty() {
            return Err(code_err("EMPTY_URL", "не указана ссылка для сохранения"));
        }
        let dir = PathBuf::from(target_dir.trim());
        if target_dir.trim().is_empty() {
            return Err(code_err("TARGET_DIR_MISSING", "не выбрана папка медиатеки"));
        }
        std::fs::create_dir_all(&dir)?;

        if is_direct_audio_url(&input) {
            return download_direct(&input, &dir).await;
        }

        let target = if is_spotify_url(&input) {
            spotify_to_search(&input).await?
        } else if is_http_url(&input)
            && !is_youtube_url(&input)
            && !is_soundcloud_url(&input)
        {
            if url_serves_audio(&input).await {
                return download_direct(&input, &dir).await;
            }
            input.clone()
        } else if !is_http_url(&input) && !input.starts_with("ytsearch") {
            format!("ytsearch1:{input}")
        } else {
            input.clone()
        };

        let dir_clone = dir.clone();
        tauri::async_runtime::spawn_blocking(move || download_with_ytdlp(&target, &dir_clone))
            .await
            .map_err(|e| code_err("YTDLP_SAVE_FAILED", e.to_string()))?
    }

    #[cfg(not(desktop))]
    {
        let _ = (raw_url, target_dir);
        Err(code_err(
            "SAVE_UNSUPPORTED",
            "сохранение треков в медиатеку доступно в десктопной версии",
        ))
    }
}

/// Разбирает скачанный файл, добавляет его в локальную базу и возвращает трек.
pub fn import_downloaded_track(
    state: &AppState,
    app_data_dir: &Path,
    file_path: &Path,
    source_url: &str,
) -> AppResult<Track> {
    let normalized = crate::scanner::normalize_path(file_path);
    if !normalized.exists() {
        return Err(AppError::NotFound(format!(
            "скачанный файл не найден: {}",
            normalized.display()
        )));
    }

    let covers_dir = app_data_dir.join("covers");
    std::fs::create_dir_all(&covers_dir).ok();
    let meta = crate::scanner::metadata::parse_file(&normalized, &covers_dir).ok();

    let file_meta = std::fs::metadata(&normalized).ok();
    let mtime_ms = file_meta
        .as_ref()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as i64);
    let file_size = file_meta.as_ref().map(|m| m.len() as i64);

    let title = meta
        .as_ref()
        .and_then(|m| m.title.clone())
        .filter(|title| !title.trim().is_empty())
        .or_else(|| {
            normalized
                .file_stem()
                .and_then(|stem| stem.to_str())
                .map(str::to_string)
        })
        .unwrap_or_else(|| title_from_url(source_url));

    let input = crate::models::TrackInput {
        path: normalized.to_string_lossy().to_string(),
        title,
        artist: meta.as_ref().and_then(|m| m.artist.clone()),
        album: meta.as_ref().and_then(|m| m.album.clone()),
        duration_ms: meta.as_ref().and_then(|m| m.duration_ms),
        cover_path: meta.as_ref().and_then(|m| m.cover_path.clone()),
        added_at: None,
        gain: meta.as_ref().map(|m| m.gain).unwrap_or(1.0),
        track_number: meta.as_ref().and_then(|m| m.track_number),
        mtime_ms,
        file_size,
    };

    let conn = state
        .db
        .lock()
        .map_err(|_| AppError::Other("database lock poisoned".to_string()))?;
    let id = crate::db::tracks::upsert(&conn, &input)?;
    crate::db::tracks::get_track(&conn, id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_direct_audio_links() {
        assert!(is_direct_audio_url("https://example.com/song.mp3"));
        assert!(is_direct_audio_url("https://example.com/a/b/TRACK.FLAC?token=1"));
        assert!(is_direct_audio_url("http://cdn.example.com/stream.opus#part"));
        assert!(is_direct_audio_url("https://example.com/voice.m4a"));
        assert!(is_direct_audio_url("https://example.com/a.ogg"));
        assert!(is_direct_audio_url("https://example.com/a.wav"));
        assert!(!is_direct_audio_url("https://soundcloud.com/artist/track"));
        assert!(!is_direct_audio_url("https://open.spotify.com/track/abc"));
        assert!(!is_direct_audio_url("https://example.com/mp3"));
    }

    #[test]
    fn extracts_title_from_url() {
        assert_eq!(
            title_from_url("https://example.com/music/My%20Cool%20Song.mp3?token=abc"),
            "My Cool Song"
        );
        assert_eq!(
            title_from_url("https://example.com/audio/Artist_-_Track_name.ogg"),
            "Artist - Track name"
        );
        assert_eq!(title_from_url("https://example.com/"), "example.com");
    }

    #[test]
    fn classifies_hosts() {
        assert!(is_spotify_url("https://open.spotify.com/track/123"));
        assert!(is_spotify_url("https://spotify.com/track/123"));
        assert!(is_spotify_url("https://spotify.link/abc"));
        assert!(is_youtube_url("https://youtu.be/abc"));
        assert!(is_youtube_url("https://music.youtube.com/watch?v=abc"));
        assert!(is_soundcloud_url("https://soundcloud.com/artist/track"));
        assert!(is_soundcloud_url("https://m.soundcloud.com/artist/track"));
        assert!(!is_spotify_url("https://example.com/spotify.com"));
    }

    #[test]
    fn normalizes_host_only_links() {
        assert_eq!(
            normalize_input("open.spotify.com/track/abc"),
            "https://open.spotify.com/track/abc"
        );
        assert_eq!(
            normalize_input("soundcloud.com/a/b"),
            "https://soundcloud.com/a/b"
        );
        assert_eq!(normalize_input("Artist - Song"), "Artist - Song");
        assert_eq!(normalize_input("  "), "");
    }

    #[test]
    fn parses_spotify_og_title_and_description() {
        let html = r#"<html><head>
            <meta property="og:title" content="Blinding Lights - song by The Weeknd | Spotify">
            <meta property="og:description" content="The Weeknd · After Hours · 2019">
        </head></html>"#;
        let (title, artist) = parse_spotify_meta(html);
        assert_eq!(title.as_deref(), Some("Blinding Lights"));
        assert_eq!(artist.as_deref(), Some("The Weeknd"));
    }

    #[test]
    fn parses_spotify_content_before_property_and_entities() {
        let html = r#"<meta content="Song &amp; Dance | Spotify" property="og:title">
            <meta content="Artist &quot;X&quot; · Album · 2024" property="og:description">"#;
        let (title, artist) = parse_spotify_meta(html);
        assert_eq!(title.as_deref(), Some("Song & Dance"));
        assert_eq!(artist.as_deref(), Some("Artist \"X\""));
    }

    #[test]
    fn parses_spotify_description_only_for_artist() {
        let html = r#"<meta property="og:title" content="Track Name | Spotify">
            <meta property="og:description" content="Some Artist · Track Name · 2022">"#;
        let (title, artist) = parse_spotify_meta(html);
        assert_eq!(title.as_deref(), Some("Track Name"));
        assert_eq!(artist.as_deref(), Some("Some Artist"));
    }

    #[test]
    fn builds_search_target() {
        assert_eq!(
            build_search_target("Blinding Lights", Some("The Weeknd")),
            "ytsearch1:The Weeknd - Blinding Lights"
        );
        assert_eq!(build_search_target("Track", None), "ytsearch1:Track");
    }

    #[test]
    fn sanitizes_filenames() {
        assert_eq!(sanitize_filename("A/B:C*D?\"E<F>G|H"), "A B C D E F G H");
        assert_eq!(sanitize_filename("  ..My Song..  "), "My Song");
        assert_eq!(sanitize_filename("***"), "");
    }

    #[test]
    fn builds_direct_filenames() {
        assert_eq!(
            direct_filename("https://cdn.example.com/My%20Track.mp3?x=1", "audio/mpeg"),
            "My Track.mp3"
        );
        assert_eq!(
            direct_filename("https://cdn.example.com/stream", "audio/flac"),
            "stream.flac"
        );
        assert_eq!(
            direct_filename("https://cdn.example.com/", "audio/mpeg"),
            "Online track.mp3"
        );
    }

    #[cfg(desktop)]
    #[test]
    fn parses_ytdlp_json() {
        let json: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Midnight City",
                "uploader": "M83 - Topic",
                "duration": 243.5,
                "thumbnail": "https://i.ytimg.com/vi/abc/hqdefault.jpg",
                "url": "https://rr1.googlevideo.com/audio.webm",
                "extractor_key": "Youtube"
            }"#,
        )
        .unwrap();
        let track = online_track_from_json(
            &json,
            "https://www.youtube.com/watch?v=abc",
            "https://www.youtube.com/watch?v=abc",
        )
        .unwrap();
        assert_eq!(track.title, "Midnight City");
        assert_eq!(track.artist.as_deref(), Some("M83"));
        assert_eq!(track.duration_ms, Some(243_500));
        assert_eq!(track.cover_url.as_deref(), Some("https://i.ytimg.com/vi/abc/hqdefault.jpg"));
        assert_eq!(track.stream_url, "https://rr1.googlevideo.com/audio.webm");
        assert!(track.is_online);
        assert_eq!(track.source, "youtube");
    }

    #[cfg(desktop)]
    #[test]
    fn parses_ytdlp_json_with_thumbnails_and_search_target() {
        let json: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Blinding Lights",
                "artist": "The Weeknd",
                "album": "After Hours",
                "duration": 200,
                "thumbnails": [
                    {"url": "https://img/small.jpg", "width": 120},
                    {"url": "https://img/large.jpg", "width": 640}
                ],
                "requested_downloads": [{"url": "https://cdn/audio.m4a"}]
            }"#,
        )
        .unwrap();
        let track = online_track_from_json(
            &json,
            "https://open.spotify.com/track/abc",
            "ytsearch1:The Weeknd - Blinding Lights",
        )
        .unwrap();
        assert_eq!(track.artist.as_deref(), Some("The Weeknd"));
        assert_eq!(track.album.as_deref(), Some("After Hours"));
        assert_eq!(track.cover_url.as_deref(), Some("https://img/large.jpg"));
        assert_eq!(track.stream_url, "https://cdn/audio.m4a");
        assert_eq!(track.source, "spotify");
        assert_eq!(track.download_target, "ytsearch1:The Weeknd - Blinding Lights");
    }

    #[cfg(desktop)]
    #[test]
    fn picks_progressive_soundcloud_format_over_hls() {
        let json: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Track",
                "uploader": "Artist",
                "duration": 210,
                "extractor_key": "Soundcloud",
                "protocol": "m3u8_native",
                "url": "https://cf-hls-media.sndcdn.com/playlist/abc.m3u8?token=1",
                "formats": [
                    {"format_id": "hls_mp3_128", "protocol": "m3u8_native", "ext": "mp3", "acodec": "mp3", "vcodec": "none", "abr": 128, "url": "https://cf-hls-media.sndcdn.com/playlist/abc.m3u8?token=1"},
                    {"format_id": "hls_opus_64", "protocol": "m3u8_native", "ext": "opus", "acodec": "opus", "vcodec": "none", "abr": 64, "url": "https://cf-hls-media.sndcdn.com/playlist/def.m3u8?token=2"},
                    {"format_id": "http_opus_64", "protocol": "https", "ext": "opus", "acodec": "opus", "vcodec": "none", "abr": 64, "url": "https://cf-media.sndcdn.com/opus.mp3?token=3"},
                    {"format_id": "http_mp3_128", "protocol": "https", "ext": "mp3", "acodec": "mp3", "vcodec": "none", "abr": 128, "url": "https://cf-media.sndcdn.com/mp3.mp3?token=4"}
                ]
            }"#,
        )
        .unwrap();
        let track = online_track_from_json(
            &json,
            "https://soundcloud.com/artist/track",
            "https://soundcloud.com/artist/track",
        )
        .unwrap();
        assert_eq!(track.source, "soundcloud");
        assert_eq!(track.stream_url, "https://cf-media.sndcdn.com/mp3.mp3?token=4");

        // Без http_mp3_128 выбирается http_opus_64, а не HLS.
        let json_opus: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Track",
                "url": "https://cf-hls-media.sndcdn.com/playlist/abc.m3u8",
                "formats": [
                    {"format_id": "hls_mp3_128", "protocol": "m3u8_native", "ext": "mp3", "acodec": "mp3", "vcodec": "none", "url": "https://cf-hls-media.sndcdn.com/playlist/abc.m3u8"},
                    {"format_id": "http_opus_64", "protocol": "https", "ext": "opus", "acodec": "opus", "vcodec": "none", "url": "https://cf-media.sndcdn.com/opus.mp3?token=5"}
                ]
            }"#,
        )
        .unwrap();
        let track = online_track_from_json(
            &json_opus,
            "https://soundcloud.com/artist/track",
            "https://soundcloud.com/artist/track",
        )
        .unwrap();
        assert_eq!(track.stream_url, "https://cf-media.sndcdn.com/opus.mp3?token=5");
    }

    #[cfg(desktop)]
    #[test]
    fn picks_progressive_youtube_format_over_hls_and_video() {
        let json: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Video",
                "extractor_key": "Youtube",
                "url": "https://manifest.googlevideo.com/api/manifest/hls_variant/abc.m3u8",
                "formats": [
                    {"format_id": "18", "protocol": "https", "ext": "mp4", "acodec": "mp4a.40.2", "vcodec": "avc1.42001E", "url": "https://rr1.googlevideo.com/videoplayback?itag=18"},
                    {"format_id": "140", "protocol": "https", "ext": "m4a", "acodec": "mp4a.40.2", "vcodec": "none", "abr": 129, "url": "https://rr1.googlevideo.com/videoplayback?itag=140"},
                    {"format_id": "251", "protocol": "https", "ext": "webm", "acodec": "opus", "vcodec": "none", "abr": 135, "url": "https://rr1.googlevideo.com/videoplayback?itag=251"},
                    {"format_id": "233", "protocol": "m3u8_native", "ext": "mp4", "acodec": "mp4a.40.2", "vcodec": "none", "url": "https://manifest.googlevideo.com/playlist.m3u8"},
                    {"format_id": "234", "protocol": "https", "ext": "mp4", "acodec": "none", "vcodec": "avc1", "url": "https://rr1.googlevideo.com/video-only"}
                ]
            }"#,
        )
        .unwrap();
        let track = online_track_from_json(
            &json,
            "https://www.youtube.com/watch?v=abc",
            "https://www.youtube.com/watch?v=abc",
        )
        .unwrap();
        assert_eq!(track.source, "youtube");
        assert_eq!(track.stream_url, "https://rr1.googlevideo.com/videoplayback?itag=140");

        // Если m4a недоступен — webm.
        let json_webm: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Video",
                "formats": [
                    {"format_id": "251", "protocol": "https", "ext": "webm", "acodec": "opus", "vcodec": "none", "url": "https://rr1.googlevideo.com/videoplayback?itag=251"},
                    {"format_id": "233", "protocol": "m3u8_native", "ext": "mp4", "acodec": "mp4a.40.2", "vcodec": "none", "url": "https://manifest.googlevideo.com/playlist.m3u8"}
                ]
            }"#,
        )
        .unwrap();
        let track = online_track_from_json(
            &json_webm,
            "https://www.youtube.com/watch?v=abc",
            "https://www.youtube.com/watch?v=abc",
        )
        .unwrap();
        assert_eq!(track.stream_url, "https://rr1.googlevideo.com/videoplayback?itag=251");
    }

    #[cfg(desktop)]
    #[test]
    fn rejects_hls_only_response() {
        let json: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Only HLS",
                "url": "https://cf-hls-media.sndcdn.com/playlist/abc.m3u8",
                "formats": [
                    {"format_id": "hls_mp3_128", "protocol": "m3u8_native", "ext": "mp3", "acodec": "mp3", "vcodec": "none", "url": "https://cf-hls-media.sndcdn.com/playlist/abc.m3u8"},
                    {"format_id": "dash_audio", "protocol": "http_dash_segments", "ext": "m4a", "acodec": "mp4a", "vcodec": "none", "url": "https://example.com/audio"}
                ]
            }"#,
        )
        .unwrap();
        let error = online_track_from_json(
            &json,
            "https://soundcloud.com/artist/track",
            "https://soundcloud.com/artist/track",
        )
        .unwrap_err();
        assert!(error.to_string().starts_with("YTDLP_NO_STREAM:"));
    }

    #[test]
    fn detects_playlist_links() {
        assert!(is_youtube_playlist_url("https://www.youtube.com/playlist?list=PL123"));
        assert!(is_youtube_playlist_url("https://www.youtube.com/watch?v=abc&list=PL123"));
        assert!(is_youtube_playlist_url("https://music.youtube.com/playlist?list=OLAK5uy_xyz"));
        assert!(is_youtube_playlist_url("https://www.youtube.com/channel/UC123"));
        assert!(!is_youtube_playlist_url("https://www.youtube.com/watch?v=abc"));
        assert!(!is_youtube_playlist_url("https://youtu.be/abc"));
        assert!(is_soundcloud_playlist_url("https://soundcloud.com/artist/sets/album"));
        assert!(is_soundcloud_playlist_url("https://m.soundcloud.com/artist/sets/album?si=1"));
        assert!(!is_soundcloud_playlist_url("https://soundcloud.com/artist/track"));
        assert!(!is_soundcloud_playlist_url("https://on.soundcloud.com/abc"));
        assert!(!is_soundcloud_playlist_url("https://example.com/artist/sets/album"));
    }

    #[cfg(desktop)]
    #[test]
    fn parses_flat_playlist_json() {
        let json: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Night Drive",
                "uploader": "Synthwave Records",
                "thumbnails": [{"url": "https://img/cover.jpg", "width": 800}],
                "entries": [
                    {"id": "v1", "ie_key": "Youtube", "url": "v1", "title": "First", "uploader": "Artist A - Topic", "duration": 180},
                    {"id": "v2", "ie_key": "Youtube", "url": "https://www.youtube.com/watch?v=v2", "title": "Second", "channel": "Artist B", "duration": 240, "thumbnail": "https://img/second.jpg"},
                    null,
                    {"title": "No URL"}
                ]
            }"#,
        )
        .unwrap();
        let playlist =
            playlist_from_json(&json, "https://www.youtube.com/playlist?list=PL1").unwrap();
        assert_eq!(playlist.title, "Night Drive");
        assert_eq!(playlist.artist.as_deref(), Some("Synthwave Records"));
        assert_eq!(playlist.cover_url.as_deref(), Some("https://img/cover.jpg"));
        assert_eq!(playlist.source, "youtube");
        assert_eq!(playlist.entries.len(), 2);
        assert_eq!(playlist.entries[0].index, 0);
        assert_eq!(playlist.entries[0].title, "First");
        assert_eq!(playlist.entries[0].artist.as_deref(), Some("Artist A"));
        assert_eq!(playlist.entries[0].duration_ms, Some(180_000));
        assert_eq!(
            playlist.entries[0].url,
            "https://www.youtube.com/watch?v=v1"
        );
        assert_eq!(
            playlist.entries[0].cover_url.as_deref(),
            Some("https://i.ytimg.com/vi/v1/hqdefault.jpg")
        );
        assert_eq!(playlist.entries[1].index, 1);
        assert_eq!(
            playlist.entries[1].url,
            "https://www.youtube.com/watch?v=v2"
        );
        assert_eq!(playlist.entries[1].artist.as_deref(), Some("Artist B"));
        assert_eq!(
            playlist.entries[1].cover_url.as_deref(),
            Some("https://img/second.jpg")
        );

        let serialized =
            serde_json::to_value(OnlineSource::Playlist { playlist }).unwrap();
        assert_eq!(serialized["kind"], "playlist");
        assert_eq!(serialized["playlist"]["entries"][0]["duration_ms"], 180_000);
    }

    #[cfg(desktop)]
    #[test]
    fn parses_soundcloud_set_json_and_rejects_empty() {
        let json: serde_json::Value = serde_json::from_str(
            r#"{
                "title": "Chill Mix",
                "uploader": "DJ",
                "entries": [
                    {"url": "https://soundcloud.com/dj/track-one", "title": "Track One", "uploader": "DJ", "duration": 200.4},
                    {"url": "https://soundcloud.com/dj/track-two", "title": "Track Two", "duration": 100}
                ]
            }"#,
        )
        .unwrap();
        let playlist =
            playlist_from_json(&json, "https://soundcloud.com/dj/sets/chill-mix").unwrap();
        assert_eq!(playlist.source, "soundcloud");
        assert_eq!(playlist.title, "Chill Mix");
        assert_eq!(playlist.artist.as_deref(), Some("DJ"));
        assert_eq!(playlist.entries.len(), 2);
        assert_eq!(
            playlist.entries[0].url,
            "https://soundcloud.com/dj/track-one"
        );
        assert_eq!(playlist.entries[0].artist.as_deref(), Some("DJ"));
        assert_eq!(playlist.entries[0].duration_ms, Some(200_400));

        let empty: serde_json::Value =
            serde_json::from_str(r#"{"title":"Empty","entries":[null,{}]}"#).unwrap();
        let error = playlist_from_json(&empty, "https://soundcloud.com/dj/sets/empty").unwrap_err();
        assert!(error.to_string().starts_with("PLAYLIST_EMPTY:"));
    }

    #[cfg(desktop)]
    #[test]
    fn decodes_windows_stderr_encodings_without_replacement_chars() {
        // Чистый UTF-8 (после PYTHONUTF8=1 / PYTHONIOENCODING=utf-8).
        let utf8 = "ERROR: [WinError 10054] Удалённый хост принудительно разорвал соединение";
        assert_eq!(decode_process_output(utf8.as_bytes()), utf8);

        // CP1251 (типичный вывод Python в русской Windows-локали).
        let phrase = "Ошибка соединения: удалённый хост принудительно разорвал существующее подключение";
        let (win1251, _, _) = encoding_rs::WINDOWS_1251.encode(phrase);
        let decoded = decode_process_output(&win1251);
        assert_eq!(decoded, phrase);
        assert!(!decoded.contains('\u{FFFD}'));

        // CP866 (OEM-кодировка консоли Windows).
        let oem_phrase = "Не удается подключиться к удаленному серверу";
        let (oem866, _, _) = encoding_rs::IBM866.encode(oem_phrase);
        let decoded = decode_process_output(&oem866);
        assert_eq!(decoded, oem_phrase);
        assert!(!decoded.contains('\u{FFFD}'));

        // Смешанный вывод: ASCII-префикс + CP1251-текст.
        let mut mixed = b"ERROR: ".to_vec();
        mixed.extend_from_slice(&win1251);
        let decoded = decode_process_output(&mixed);
        assert!(decoded.starts_with("ERROR: "));
        assert!(!decoded.contains('\u{FFFD}'));
    }

    #[cfg(desktop)]
    #[test]
    fn stderr_tail_returns_last_non_empty_line_in_cp1251() {
        let phrase = "Ошибка: соединение сброшено";
        let (encoded, _, _) = encoding_rs::WINDOWS_1251.encode(phrase);
        let mut stderr = b"WARNING: something\r\n".to_vec();
        stderr.extend_from_slice(&encoded);
        stderr.extend_from_slice(b"\r\n\r\n");
        assert_eq!(stderr_tail(&stderr), phrase);
    }
}
