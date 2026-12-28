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
}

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
