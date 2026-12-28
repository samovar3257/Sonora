import { useSyncExternalStore } from "react";

const TRACKS_STORAGE_KEY = "hiddenTrackIds";
const PLAYLISTS_STORAGE_KEY = "hiddenPlaylistIds";

export interface BlacklistState {
  hiddenTrackIds: number[];
  hiddenPlaylistIds: number[];
}

function readIds(key: string): number[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: number[] = [];
    for (const value of parsed) {
      if (
        typeof value === "number" &&
        Number.isFinite(value) &&
        !result.includes(value)
      ) {
        result.push(value);
      }
    }
    return result;
  } catch {
    return [];
  }
}

let state: BlacklistState = {
  hiddenTrackIds: readIds(TRACKS_STORAGE_KEY),
  hiddenPlaylistIds: readIds(PLAYLISTS_STORAGE_KEY),
};

const listeners = new Set<() => void>();

function writeIds(key: string, ids: number[]): void {
  try {
    if (ids.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /* localStorage недоступен — работаем только в памяти */
  }
}

function emit(next: BlacklistState): void {
  if (
    next.hiddenTrackIds === state.hiddenTrackIds &&
    next.hiddenPlaylistIds === state.hiddenPlaylistIds
  ) {
    return;
  }
  state = next;
  for (const listener of listeners) listener();
}

function setTrackIds(ids: number[]): void {
  writeIds(TRACKS_STORAGE_KEY, ids);
  emit({ ...state, hiddenTrackIds: ids });
}

function setPlaylistIds(ids: number[]): void {
  writeIds(PLAYLISTS_STORAGE_KEY, ids);
  emit({ ...state, hiddenPlaylistIds: ids });
}

function addId(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids : [...ids, id];
}

function removeId(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids.filter((value) => value !== id) : ids;
}

/** Перечитывает localStorage (например, после изменений из другого окна). */
export function reloadBlacklist(): void {
  const hiddenTrackIds = readIds(TRACKS_STORAGE_KEY);
  const hiddenPlaylistIds = readIds(PLAYLISTS_STORAGE_KEY);

  const sameTracks =
    hiddenTrackIds.length === state.hiddenTrackIds.length &&
    hiddenTrackIds.every((id) => state.hiddenTrackIds.includes(id));
  const samePlaylists =
    hiddenPlaylistIds.length === state.hiddenPlaylistIds.length &&
    hiddenPlaylistIds.every((id) => state.hiddenPlaylistIds.includes(id));

  emit({
    hiddenTrackIds: sameTracks ? state.hiddenTrackIds : hiddenTrackIds,
    hiddenPlaylistIds: samePlaylists ? state.hiddenPlaylistIds : hiddenPlaylistIds,
  });
}

function onStorage(event: StorageEvent): void {
  if (
    event.key === null ||
    event.key === TRACKS_STORAGE_KEY ||
    event.key === PLAYLISTS_STORAGE_KEY
  ) {
    reloadBlacklist();
  }
}

export function subscribeBlacklist(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function getBlacklist(): BlacklistState {
  return state;
}

export function isTrackHidden(id: number): boolean {
  return state.hiddenTrackIds.includes(id);
}

export function isPlaylistHidden(id: number): boolean {
  return state.hiddenPlaylistIds.includes(id);
}

export function addTrackToBlacklist(id: number): void {
  setTrackIds(addId(state.hiddenTrackIds, id));
}

export function removeTrackFromBlacklist(id: number): void {
  setTrackIds(removeId(state.hiddenTrackIds, id));
}

/** Переключает трек в чёрном списке и возвращает новое состояние. */
export function toggleTrackHidden(id: number): boolean {
  const hidden = !state.hiddenTrackIds.includes(id);
  setTrackIds(hidden ? addId(state.hiddenTrackIds, id) : removeId(state.hiddenTrackIds, id));
  return hidden;
}

export function addPlaylistToBlacklist(id: number): void {
  setPlaylistIds(addId(state.hiddenPlaylistIds, id));
}

export function removePlaylistFromBlacklist(id: number): void {
  setPlaylistIds(removeId(state.hiddenPlaylistIds, id));
}

/** Переключает плейлист в чёрном списке и возвращает новое состояние. */
export function togglePlaylistHidden(id: number): boolean {
  const hidden = !state.hiddenPlaylistIds.includes(id);
  setPlaylistIds(
    hidden ? addId(state.hiddenPlaylistIds, id) : removeId(state.hiddenPlaylistIds, id),
  );
  return hidden;
}

export interface BlacklistApi extends BlacklistState {
  toggleTrackHidden: typeof toggleTrackHidden;
  togglePlaylistHidden: typeof togglePlaylistHidden;
  addTrackToBlacklist: typeof addTrackToBlacklist;
  removeTrackFromBlacklist: typeof removeTrackFromBlacklist;
  addPlaylistToBlacklist: typeof addPlaylistToBlacklist;
  removePlaylistFromBlacklist: typeof removePlaylistFromBlacklist;
}

export function useBlacklist(): BlacklistApi {
  const snapshot = useSyncExternalStore(subscribeBlacklist, getBlacklist, getBlacklist);
  return {
    ...snapshot,
    toggleTrackHidden,
    togglePlaylistHidden,
    addTrackToBlacklist,
    removeTrackFromBlacklist,
    addPlaylistToBlacklist,
    removePlaylistFromBlacklist,
  };
}
