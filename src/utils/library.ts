/** Ключ localStorage: папка медиатеки, выбранная пользователем. */
export const LIBRARY_FOLDER_STORAGE_KEY = "sonora_library_folder";
/** Ключ localStorage: минимальная длительность трека в секундах. */
export const MIN_DURATION_STORAGE_KEY = "sonora_min_duration_sec";

/** Минимальный интервал между фоновыми авто-сканированиями (мс). */
export const AUTO_SCAN_COOLDOWN_MS = 5000;
/** Верхняя граница настройки минимальной длительности (сек). */
export const MIN_DURATION_MAX_SEC = 3600;

/** Последняя выбранная папка медиатеки (или null, если ещё не сканировали). */
export function loadLibraryFolder(): string | null {
  try {
    const value = localStorage.getItem(LIBRARY_FOLDER_STORAGE_KEY);
    return value && value.trim() ? value : null;
  } catch {
    return null;
  }
}

export function saveLibraryFolder(path: string): void {
  try {
    localStorage.setItem(LIBRARY_FOLDER_STORAGE_KEY, path);
  } catch {
    /* localStorage недоступен — папка просто не запомнится */
  }
}

/** Сохранённый порог минимальной длительности или null (тогда действует платформенный default). */
export function loadMinDuration(): number | null {
  try {
    const raw = localStorage.getItem(MIN_DURATION_STORAGE_KEY);
    if (raw == null || raw.trim() === "") return null;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.min(MIN_DURATION_MAX_SEC, Math.round(parsed)));
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Сохраняет порог (с приведением к диапазону 0..MIN_DURATION_MAX_SEC) и возвращает его. */
export function saveMinDuration(seconds: number): number {
  const clamped = Math.max(0, Math.min(MIN_DURATION_MAX_SEC, Math.round(seconds)));
  try {
    localStorage.setItem(MIN_DURATION_STORAGE_KEY, String(clamped));
  } catch {
    /* ignore */
  }
  return clamped;
}

/** Отображаемое имя папки (последний сегмент пути). */
export function folderDisplayName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path;
}
