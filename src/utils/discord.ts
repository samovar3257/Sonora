import { useSyncExternalStore } from "react";

/** Встроенный Application ID приложения Sonora для Discord Rich Presence. */
export const DEFAULT_DISCORD_APP_ID = "1586999172790493196";

const ENABLED_STORAGE_KEY = "sonora_discord_enabled";
const CENSOR_STORAGE_KEY = "sonora_discord_censor";

export interface DiscordSettings {
  /** Показывать текущий трек в статусе Discord (по умолчанию включено). */
  enabled: boolean;
  /** Цензурировать нецензурную лексику в статусе Discord (по умолчанию включено). */
  censor: boolean;
}

function readBool(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = raw.trim().toLowerCase();
    if (value === "0" || value === "false" || value === "off") return false;
    if (value === "1" || value === "true" || value === "on") return true;
    return fallback;
  } catch {
    return fallback;
  }
}

let state: DiscordSettings = {
  enabled: readBool(ENABLED_STORAGE_KEY, true),
  censor: readBool(CENSOR_STORAGE_KEY, true),
};

const listeners = new Set<() => void>();

function emit(next: DiscordSettings): void {
  if (next.enabled === state.enabled && next.censor === state.censor) return;
  state = next;
  for (const listener of listeners) listener();
}

function writeBool(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    /* localStorage недоступен — работаем только в памяти */
  }
}

export function getDiscordSettings(): DiscordSettings {
  return state;
}

export function setDiscordEnabled(enabled: boolean): void {
  writeBool(ENABLED_STORAGE_KEY, enabled);
  emit({ ...state, enabled });
}

export function setDiscordCensor(censor: boolean): void {
  writeBool(CENSOR_STORAGE_KEY, censor);
  emit({ ...state, censor });
}

export function reloadDiscordSettings(): void {
  emit({
    enabled: readBool(ENABLED_STORAGE_KEY, true),
    censor: readBool(CENSOR_STORAGE_KEY, true),
  });
}

function onStorage(event: StorageEvent): void {
  if (
    event.key === null ||
    event.key === ENABLED_STORAGE_KEY ||
    event.key === CENSOR_STORAGE_KEY
  ) {
    reloadDiscordSettings();
  }
}

export function subscribeDiscordSettings(listener: () => void): () => void {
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

export function useDiscordSettings(): DiscordSettings {
  return useSyncExternalStore(
    subscribeDiscordSettings,
    getDiscordSettings,
    getDiscordSettings,
  );
}
