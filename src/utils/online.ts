import type { OnlinePlaylist, OnlineTrack, Track } from "../types/music";

/** Стабильный отрицательный id для онлайн-трека, чтобы не пересекаться с id из БД. */
function stableNegativeId(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const positive = Math.abs(hash) || 1;
  return -1_000_000_000 - (positive % 900_000_000);
}

/** Превращает результат resolve_online_track в трек, который умеет играть PlayerContext. */
export function onlineToPlayableTrack(track: OnlineTrack): Track {
  return {
    id: stableNegativeId(track.stream_url || track.source_url),
    path: track.stream_url,
    title: track.title,
    artist: track.artist,
    album: track.album,
    duration_ms: track.duration_ms,
    cover_path: track.cover_url,
    added_at: Date.now(),
    play_count: 0,
    gain: 1,
    is_online: true,
    stream_url: track.stream_url,
  };
}

/**
 * Превращает онлайн-плейлист в очередь треков для PlayerContext.
 * Прямых ссылок на потоки здесь нет: `online_page_url` (webpage_url трека из
 * yt-dlp) сохраняется, а `stream_url` резолвится через resolve_online_track
 * перед каждым запуском (см. PlayerContext).
 */
export function onlinePlaylistToTracks(playlist: OnlinePlaylist): Track[] {
  return playlist.entries.map((entry) => ({
    id: stableNegativeId(`${entry.url}#${entry.index}`),
    path: entry.url,
    title: entry.title,
    artist: entry.artist,
    album: playlist.title,
    duration_ms: entry.duration_ms,
    cover_path: entry.cover_url ?? playlist.cover_url,
    added_at: 0,
    play_count: 0,
    gain: 1,
    is_online: true,
    online_page_url: entry.url,
  }));
}

/** Текст ошибки из invoke() (Tauri отдаёт строку, но может прилететь и Error). */
export function errorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error ?? "");
}

/** Машиночитаемый код в начале сообщения бэкенда: `YTDLP_MISSING: ...` → `YTDLP_MISSING`. */
export function errorCode(error: unknown): string {
  const match = /^([A-Z][A-Z0-9_]+)\s*:/.exec(errorMessage(error));
  return match ? match[1] : "";
}

/** Убирает код из начала сообщения, оставляя человекочитаемую часть. */
export function errorDetail(error: unknown): string {
  return errorMessage(error).replace(/^[A-Z][A-Z0-9_]+:\s*/, "").trim();
}
