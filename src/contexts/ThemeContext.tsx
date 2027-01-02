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
import { assetUrl } from "../services/api";
import { extractDominantColor, NEUTRAL_COVER_COLOR } from "../utils/colorExtract";
import { normalizeHex, readableOnColor } from "../utils/color";

/** Стиль фона приложения. */
export type BackgroundMode = "adaptive" | "blur" | "oled" | "image";
/** Откуда берётся акцентный цвет: из обложки трека или выбран вручную. */
export type AccentMode = "auto" | "manual";
/** Плотность строк в списке треков. */
export type TrackDensity = "compact" | "standard";

export interface ThemeSettings {
  backgroundMode: BackgroundMode;
  accentMode: AccentMode;
  /** Пользовательский акцент (пресет или свой цвет), используется при accentMode === "manual". */
  accentColor: string;
  bgImagePath: string | null;
  bgDim: number;
  bgBlur: number;
  trackDensity: TrackDensity;
  showTrackCovers: boolean;
}

/** Акцент по умолчанию — «Изумрудный». */
export const DEFAULT_ACCENT = "#1DB954";

export const ACCENT_PRESETS: readonly { id: string; color: string }[] = [
  { id: "emerald", color: "#1DB954" },
  { id: "indigo", color: "#6366F1" },
  { id: "crimson", color: "#E11D48" },
  { id: "amber", color: "#F59E0B" },
  { id: "teal", color: "#14B8A6" },
];

export const DEFAULT_THEME: ThemeSettings = {
  backgroundMode: "adaptive",
  accentMode: "manual",
  accentColor: DEFAULT_ACCENT,
  bgImagePath: null,
  bgDim: 0.65,
  bgBlur: 4,
  trackDensity: "standard",
  showTrackCovers: true,
};

/** Нейтральный графитовый цвет, когда в адаптивном режиме нет обложки. */
export const NEUTRAL_DYNAMIC_COLOR = NEUTRAL_COVER_COLOR;

const STORAGE_KEY = "sonora-theme";

function isBackgroundMode(value: unknown): value is BackgroundMode {
  return (
    value === "adaptive" ||
    value === "blur" ||
    value === "oled" ||
    value === "image"
  );
}

function load(): ThemeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    // Миграция со старого формата: { mode: "dynamic" | "gradient" | "image", ... }.
    const legacyMode = typeof parsed.mode === "string" ? parsed.mode : null;
    const backgroundMode: BackgroundMode = isBackgroundMode(parsed.backgroundMode)
      ? parsed.backgroundMode
      : legacyMode === "image"
        ? "image"
        : "adaptive";

    const accentMode: AccentMode =
      parsed.accentMode === "auto" || parsed.accentMode === "manual"
        ? parsed.accentMode
        : legacyMode === "dynamic"
          ? "auto"
          : "manual";

    return {
      backgroundMode,
      accentMode,
      accentColor: normalizeHex(parsed.accentColor) ?? DEFAULT_THEME.accentColor,
      bgImagePath: typeof parsed.bgImagePath === "string" ? parsed.bgImagePath : null,
      bgDim:
        typeof parsed.bgDim === "number"
          ? Math.min(0.9, Math.max(0.3, parsed.bgDim))
          : DEFAULT_THEME.bgDim,
      bgBlur:
        typeof parsed.bgBlur === "number"
          ? Math.min(20, Math.max(0, parsed.bgBlur))
          : DEFAULT_THEME.bgBlur,
      trackDensity: parsed.trackDensity === "compact" ? "compact" : "standard",
      showTrackCovers:
        typeof parsed.showTrackCovers === "boolean"
          ? parsed.showTrackCovers
          : DEFAULT_THEME.showTrackCovers,
    };
  } catch {
    return DEFAULT_THEME;
  }
}

interface ThemeContextValue extends ThemeSettings {
  setBackgroundMode: (mode: BackgroundMode) => void;
  setAccentMode: (mode: AccentMode) => void;
  /** Включает ручной акцент и сохраняет выбранный цвет. */
  setAccentColor: (c: string) => void;
  /** Возвращает акцент «Авто (из обложки трека)». */
  setAccentAuto: () => void;
  setBgDim: (n: number) => void;
  setBgBlur: (n: number) => void;
  setTrackDensity: (density: TrackDensity) => void;
  setShowTrackCovers: (show: boolean) => void;
  chooseImage: () => Promise<void>;
  resetImage: () => void;
  /** Итоговый акцент интерфейса (уходит в CSS-переменную --accent-color). */
  effectiveAccent: string;
  /** Контрастный цвет текста/иконок поверх акцентной заливки. */
  accentForeground: string;
  /** Цвет для адаптивного градиента фона (обложка → акцент). */
  backdropAccent: string;
  /** Доминирующий цвет текущей обложки (null, пока цвет не извлечён). */
  coverColor: string | null;
  /** URL текущей обложки (для размытого фона). */
  coverUrl: string | null;
  bgImageUrl: string | null;
  /**
   * Задаёт обложку, из которой считается динамический цвет и рисуется blur-фон.
   * `null` — обложки нет (будет нейтральный графит / акцент).
   */
  setDynamicCoverSource: (path: string | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ThemeSettings>(load);
  const [extracted, setExtracted] = useState<{ path: string; color: string } | null>(null);
  // Обложка, которую выставил активный экран (плейлист/альбом или текущий трек).
  // `null` — экран ещё не решил (используется обложка текущего трека).
  const [coverSource, setCoverSource] = useState<{ path: string | null } | null>(null);
  const { currentTrack } = usePlayer();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings]);

  const coverPath = coverSource ? coverSource.path : (currentTrack?.cover_path ?? null);
  const coverUrl = useMemo(() => assetUrl(coverPath), [coverPath]);
  const bgImageUrl = settings.bgImagePath ? convertFileSrc(settings.bgImagePath) : null;

  useEffect(() => {
    let cancelled = false;
    if (!coverPath) return;
    extractDominantColor(coverPath, NEUTRAL_DYNAMIC_COLOR).then((color) => {
      if (!cancelled) setExtracted({ path: coverPath, color });
    });
    return () => {
      cancelled = true;
    };
  }, [coverPath]);

  // Цвет, посчитанный именно для текущей обложки.
  const coverColor = coverPath && extracted?.path === coverPath ? extracted.color : null;
  const manualAccent = normalizeHex(settings.accentColor) ?? DEFAULT_THEME.accentColor;

  // «Авто» берёт цвет из обложки (если её нет — изумрудный по умолчанию).
  const effectiveAccent =
    settings.accentMode === "auto"
      ? (coverColor ?? DEFAULT_ACCENT)
      : manualAccent;
  const accentForeground = readableOnColor(effectiveAccent);
  // Адаптивный градиент всегда следует за обложкой; без неё — за акцентом.
  const backdropAccent = coverColor ?? effectiveAccent;

  // Публикуем акцент и режим фона в CSS-переменные на <html>.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--accent-color", effectiveAccent);
    root.style.setProperty("--accent-foreground", accentForeground);
    root.dataset.bgMode = settings.backgroundMode;
  }, [effectiveAccent, accentForeground, settings.backgroundMode]);

  const setDynamicCoverSource = useCallback((path: string | null) => {
    setCoverSource((current) => (current?.path === path ? current : { path }));
  }, []);

  const update = useCallback((patch: Partial<ThemeSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const setAccentColor = useCallback(
    (color: string) => {
      const normalized = normalizeHex(color);
      if (!normalized) return;
      update({ accentMode: "manual", accentColor: normalized });
    },
    [update],
  );

  const chooseImage = useCallback(async () => {
    try {
      const result = await open({
        multiple: false,
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "gif"] }],
      });
      const path = typeof result === "string" ? result : Array.isArray(result) ? result[0] : null;
      if (path) update({ bgImagePath: path, backgroundMode: "image" });
    } catch {
      /* ignore */
    }
  }, [update]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...settings,
      accentColor: manualAccent,
      setBackgroundMode: (backgroundMode) => update({ backgroundMode }),
      setAccentMode: (accentMode) => update({ accentMode }),
      setAccentColor,
      setAccentAuto: () => update({ accentMode: "auto" }),
      setBgDim: (n) => update({ bgDim: Math.min(0.9, Math.max(0.3, n)) }),
      setBgBlur: (n) => update({ bgBlur: Math.min(20, Math.max(0, n)) }),
      setTrackDensity: (trackDensity) => update({ trackDensity }),
      setShowTrackCovers: (showTrackCovers) => update({ showTrackCovers }),
      chooseImage,
      resetImage: () =>
        update({
          bgImagePath: null,
          ...(settings.backgroundMode === "image"
            ? { backgroundMode: "adaptive" as const }
            : {}),
        }),
      effectiveAccent,
      accentForeground,
      backdropAccent,
      coverColor,
      coverUrl,
      bgImageUrl,
      setDynamicCoverSource,
    }),
    [
      settings,
      manualAccent,
      update,
      setAccentColor,
      chooseImage,
      effectiveAccent,
      accentForeground,
      backdropAccent,
      coverColor,
      coverUrl,
      bgImageUrl,
      setDynamicCoverSource,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
