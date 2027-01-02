export interface Track {
  id: number;
  path: string;
  title: string;
  artist: string | null;
  album: string | null;
  duration_ms: number | null;
  cover_path: string | null;
  added_at: number;
  play_count: number;
  /** Коэффициент нормализации громкости из бэкенда (0.35..=1.0). */
  gain?: number;
  /** Номер трека в альбоме (1-based), если известен. */
  track_number?: number | null;
  /** mtime of the audio file (ms since epoch), used for re-scan skip detection. */
  mtime_ms?: number | null;
  /** file size in bytes, used for re-scan skip detection. */
  file_size?: number | null;
  /** true для онлайн-трека, который проигрывается по ссылке без сохранения в базу. */
  is_online?: boolean;
  /** Прямая ссылка на аудиопоток онлайн-трека. */
  stream_url?: string;
  /** Страница трека для ленивого резолва потока (например, запись из онлайн-плейлиста). */
  online_page_url?: string;
}

/** Трек, найденный по ссылке (не хранится в локальной базе, пока не сохранён). */
export interface OnlineTrack {
  title: string;
  artist: string | null;
  album: string | null;
  duration_ms: number | null;
  cover_url: string | null;
  stream_url: string;
  source_url: string;
  download_target: string;
  is_online: boolean;
  source: string;
}

/** Трек внутри онлайн-плейлиста (без прямой ссылки на поток — резолвится при Play). */
export interface OnlinePlaylistEntry {
  index: number;
  title: string;
  artist: string | null;
  duration_ms: number | null;
  /** Страница трека (YouTube watch URL / SoundCloud URL). */
  url: string;
  cover_url: string | null;
}

/** Онлайн-плейлист / альбом (SoundCloud set, YouTube playlist). */
export interface OnlinePlaylist {
  title: string;
  artist: string | null;
  cover_url: string | null;
  source_url: string;
  source: string;
  entries: OnlinePlaylistEntry[];
}

/** Результат resolve_online_source: одиночный трек или плейлист. */
export type OnlineSource =
  | { kind: "track"; track: OnlineTrack }
  | { kind: "playlist"; playlist: OnlinePlaylist };

export interface Playlist {
  id: number;
  name: string;
  description?: string | null;
  cover_path?: string | null;
  cover_track_id?: number | null;
  created_at: number;
  updated_at?: number;
  track_count?: number;
}

export interface PlaylistMetaUpdate {
  id: number;
  name: string;
  description: string | null;
  coverPath: string | null;
}

export interface ScannedFileError {
  path: string;
  error: string;
}

export interface ScannerResult {
  scanned: number;
  added: number;
  updated: number;
  errors: ScannedFileError[];
}
