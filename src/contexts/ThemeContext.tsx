import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { usePlayer } from "./PlayerContext";
import { extractDominantColor, NEUTRAL_COVER_COLOR } from "../utils/colorExtract";

export type ThemeMode = "dynamic" | "gradient" | "image";

export interface ThemeSettings {
  mode: ThemeMode;
  accentColor: string;
  bgImagePath: string | null;
  bgDim: number;
  bgBlur: number;
}

export const DEFAULT_THEME: ThemeSettings = {
  mode: "dynamic",
  accentColor: "#1DB954",
  bgImagePath: null,
  bgDim: 0.65,
  bgBlur: 4,
};

export const ACCENT_PRESETS = ["#1DB954", "#8B5CF6", "#3B82F6", "#EF4444", "#F97316"];

/** Нейтральный графитовый цвет, когда в динамическом режиме нет обложки. */
export const NEUTRAL_DYNAMIC_COLOR = NEUTRAL_COVER_COLOR;

const STORAGE_KEY = "sonora-theme";

function load(): ThemeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw);
    return {
      mode: parsed.mode === "gradient" || parsed.mode === "image" ? parsed.mode : "dynamic",
      accentColor: typeof parsed.accentColor === "string" ? parsed.accentColor : DEFAULT_THEME.accentColor,
      bgImagePath: typeof parsed.bgImagePath === "string" ? parsed.bgImagePath : null,
      bgDim: typeof parsed.bgDim === "number" ? Math.min(0.9, Math.max(0.3, parsed.bgDim)) : DEFAULT_THEME.bgDim,
      bgBlur: typeof parsed.bgBlur === "number" ? Math.min(20, Math.max(0, parsed.bgBlur)) : DEFAULT_THEME.bgBlur,
    };
  } catch {
    return DEFAULT_THEME;
  }
}

interface ThemeContextValue extends ThemeSettings {
  setMode: (mode: ThemeMode) => void;
  setAccentColor: (c: string) => void;
  setBgDim: (n: number) => void;
  setBgBlur: (n: number) => void;
  chooseImage: () => Promise<void>;
  resetImage: () => void;
  effectiveAccent: string;
  bgImageUrl: string | null;
  /**
   * Задаёт обложку, из которой считается динамический цвет.
   * `null` — обложки нет (будет нейтральный графит).
   */
  setDynamicCoverSource: (path: string | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ThemeSettings>(load);
  const [extracted, setExtracted] = useState<{ path: string; color: string } | null>(null);
  // Обложка, которую выставил активный экран (плейлист/альбом или текущий трек).
  // `undefined` — экран ещё не решил; `{ path: null }` — обложки нет.
  const [coverSource, setCoverSource] = useState<{ path: string | null } | null>(null);
  const { currentTrack } = usePlayer();

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  }, [settings]);

  const coverPath = coverSource ? coverSource.path : (currentTrack?.cover_path ?? null);
  const accentColor = settings.accentColor;

  useEffect(() => {
    let cancelled = false;
    if (!coverPath) return;
    extractDominantColor(coverPath, NEUTRAL_DYNAMIC_COLOR).then((color) => {
      if (!cancelled) setExtracted({ path: coverPath, color });
    });
    return () => { cancelled = true; };
  }, [coverPath]);

  // Цвет, посчитанный именно для текущей обложки. Пока идёт извлечение
  // (или если обложки нет) остаётся нейтральным графитом, а не зелёным акцентом.
  const extractedColor = coverPath && extracted?.path === coverPath ? extracted.color : null;
  const effectiveAccent =
    settings.mode === "dynamic" ? (extractedColor ?? NEUTRAL_DYNAMIC_COLOR) : accentColor;
  const bgImageUrl = settings.bgImagePath ? convertFileSrc(settings.bgImagePath) : null;

  const setDynamicCoverSource = useCallback((path: string | null) => {
    setCoverSource((current) => (current?.path === path ? current : { path }));
  }, []);

  const update = useCallback((patch: Partial<ThemeSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const chooseImage = useCallback(async () => {
    try {
      const result = await open({
        multiple: false,
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }],
      });
      const path = typeof result === "string" ? result : Array.isArray(result) ? result[0] : null;
      if (path) update({ bgImagePath: path, mode: "image" });
    } catch { /* ignore */ }
  }, [update]);

  const value = useMemo<ThemeContextValue>(() => ({
    ...settings,
    setMode: (mode) => update({ mode }),
    setAccentColor: (c) => update({ accentColor: c }),
    setBgDim: (n) => update({ bgDim: Math.min(0.9, Math.max(0.3, n)) }),
    setBgBlur: (n) => update({ bgBlur: Math.min(20, Math.max(0, n)) }),
    chooseImage,
    resetImage: () => update({ bgImagePath: null }),
    effectiveAccent,
    bgImageUrl,
    setDynamicCoverSource,
  }), [settings, update, chooseImage, effectiveAccent, bgImageUrl, setDynamicCoverSource]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
