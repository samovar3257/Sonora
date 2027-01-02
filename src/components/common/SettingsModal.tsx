import { useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Playlist, ScannerResult, Track } from "../../types/music";
import { api, pickFolder } from "../../services/api";
import {
  ACCENT_PRESETS,
  useTheme,
  type BackgroundMode,
  type TrackDensity,
} from "../../contexts/ThemeContext";
import { readableOnColor } from "../../utils/color";
import {
  removePlaylistFromBlacklist,
  removeTrackFromBlacklist,
  useBlacklist,
} from "../../utils/blacklist";
import {
  setDiscordEnabled,
  useDiscordSettings,
} from "../../utils/discord";
import {
  AlertIcon,
  BlurIcon,
  CheckIcon,
  CloseIcon,
  EyeOffIcon,
  FolderIcon,
  FolderPlusIcon,
  GearIcon,
  ImageIcon,
  MusicIcon,
  NoteIcon,
  OledIcon,
  PaletteIcon,
  PlusIcon,
  SparklesIcon,
} from "./icons";
import { useI18n } from "../../i18n/I18nContext";
import type { TranslationKey } from "../../i18n/translations";
import { useIsMobile } from "../../hooks/useIsMobile";
import {
  folderDisplayName,
  loadLibraryFolder,
  loadMinDuration,
  MIN_DURATION_MAX_SEC,
  saveLibraryFolder,
  saveMinDuration,
} from "../../utils/library";

type SettingsTab = "library" | "appearance" | "system";

/** Стандартная папка музыки на Android (значение по умолчанию в мобильной версии). */
const ANDROID_MUSIC_DIR = "/storage/emulated/0/Music";

/** Быстрые пресеты папок для Android. */
const ANDROID_PRESET_FOLDERS: { path: string; labelKey: TranslationKey }[] = [
  { path: "/storage/emulated/0/Music", labelKey: "androidPresetMusic" },
  { path: "/storage/emulated/0/Download", labelKey: "androidPresetDownload" },
  { path: "/storage/emulated/0", labelKey: "androidPresetStorage" },
];

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  /** Общее количество треков в медиатеке (не только в текущем представлении). */
  trackCount: number;
  /** Вызывается после успешного сканирования, чтобы App обновил списки. */
  onScanResult: () => void;
}

const MODES: {
  id: BackgroundMode;
  titleKey: TranslationKey;
  hintKey: TranslationKey;
}[] = [
  {
    id: "adaptive",
    titleKey: "bgModeAdaptiveTitle",
    hintKey: "bgModeAdaptiveHint",
  },
  {
    id: "blur",
    titleKey: "bgModeBlurTitle",
    hintKey: "bgModeBlurHint",
  },
  {
    id: "oled",
    titleKey: "bgModeOledTitle",
    hintKey: "bgModeOledHint",
  },
  {
    id: "image",
    titleKey: "bgModeImageTitle",
    hintKey: "bgModeImageHint",
  },
];

const ACCENT_PRESET_LABELS: Record<string, TranslationKey> = {
  emerald: "accentPresetEmerald",
  indigo: "accentPresetIndigo",
  crimson: "accentPresetCrimson",
  amber: "accentPresetAmber",
  teal: "accentPresetTeal",
};

const DENSITY_OPTIONS: { id: TrackDensity; labelKey: TranslationKey }[] = [
  { id: "compact", labelKey: "densityCompact" },
  { id: "standard", labelKey: "densityStandard" },
];

const CUSTOM_COLOR_RING =
  "conic-gradient(from 180deg, #EF4444, #F97316, #EAB308, #22C55E, #3B82F6, #8B5CF6, #EF4444)";

export function SettingsModal({
  open,
  onClose,
  trackCount,
  onScanResult,
}: SettingsModalProps) {
  const { t, language, setLanguage } = useI18n();
  const isMobile = useIsMobile();
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);
  const [tab, setTab] = useState<SettingsTab>("library");

  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScannerResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastFolder, setLastFolder] = useState<string | null>(() => {
    const stored = loadLibraryFolder();
    return stored ? folderDisplayName(stored) : null;
  });
  const [minDuration, setMinDuration] = useState<number | null>(() =>
    loadMinDuration(),
  );
  const [mobilePath, setMobilePath] = useState<string>(
    () => loadLibraryFolder() ?? ANDROID_MUSIC_DIR,
  );
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const {
    backgroundMode,
    setBackgroundMode,
    accentMode,
    accentColor,
    setAccentColor,
    setAccentAuto,
    effectiveAccent,
    accentForeground,
    backdropAccent,
    coverUrl,
    bgImagePath,
    bgImageUrl,
    bgDim,
    bgBlur,
    setBgDim,
    setBgBlur,
    chooseImage,
    resetImage,
    trackDensity,
    setTrackDensity,
    showTrackCovers,
    setShowTrackCovers,
  } = useTheme();

  const [trayClose, setTrayClose] = useState<boolean>(() => {
    try { return localStorage.getItem("sonora_tray_close") !== "0"; } catch { return true; }
  });

  const saveTrayClose = (v: boolean) => {
    setTrayClose(v);
    try { localStorage.setItem("sonora_tray_close", v ? "1" : "0"); } catch { /* noop */ }
    void invoke("set_minimize_to_tray", { enabled: v }).catch(() => {});
  };

  const { hiddenTrackIds, hiddenPlaylistIds } = useBlacklist();
  const discordSettings = useDiscordSettings();
  const [libraryTracks, setLibraryTracks] = useState<Track[]>([]);
  const [allPlaylists, setAllPlaylists] = useState<Playlist[]>([]);

  /* Если порог ещё не сохранён, показываем платформенный default
     (30 секунд на Android, 0 на ПК). */
  useEffect(() => {
    if (!open || minDuration !== null) return;
    let cancelled = false;
    api
      .getDefaultMinDuration()
      .then((value) => {
        if (!cancelled) setMinDuration((current) => current ?? value);
      })
      .catch(() => {
        if (!cancelled) {
          setMinDuration((current) => current ?? (isMobile ? 30 : 0));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, minDuration, isMobile]);

  /* Подгружаем названия треков и плейлистов для списка чёрного списка */
  useEffect(() => {
    if (!open || tab !== "system") return;
    let cancelled = false;

    Promise.all([api.getTracks(), api.listPlaylists()])
      .then(([tracks, playlists]) => {
        if (cancelled) return;
        setLibraryTracks(tracks);
        setAllPlaylists(playlists);
      })
      .catch(() => {
        /* ignore */
      });

    return () => {
      cancelled = true;
    };
  }, [open, tab]);

  /* Плавное появление и исчезновение модалки */
  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = window.setTimeout(() => setVisible(true), 10);
      return () => window.clearTimeout(id);
    }

    setVisible(false);
    const id = window.setTimeout(() => setMounted(false), 220);
    return () => window.clearTimeout(id);
  }, [open]);

  /* Escape закрывает окно */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  /* Backend-сканирование синхронное и не присылает события —
     показываем плавный «ожидающий» прогресс и таймер. */
  useEffect(() => {
    if (!scanning) return;

    const startedAt = Date.now();
    setProgress(6);
    setElapsed(0);

    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
      setProgress((current) =>
        current >= 91 ? current : Math.min(91, current + Math.max(0.7, (91 - current) * 0.07)),
      );
    }, 180);

    return () => window.clearInterval(id);
  }, [scanning]);

  const scanPath = async (path: string) => {
    setScanError(null);
    // Запоминаем выбранную папку: по ней мобильная версия делает авто-обновление.
    saveLibraryFolder(path);
    setLastFolder(folderDisplayName(path));
    setScanResult(null);
    setScanning(true);

    try {
      // null — пусть бэкенд применит платформенное значение по умолчанию.
      const result = await api.scanFolder(path, loadMinDuration());
      setScanResult(result);
      setProgress(100);
      onScanResult();
    } catch (error) {
      setProgress(0);
      const message =
        typeof error === "string"
          ? error
          : error instanceof Error
            ? error.message
            : "";
      setScanError(message || t("scanErrScan"));
    } finally {
      setScanning(false);
    }
  };

  const handleScan = async () => {
    setScanError(null);

    let path: string | null = null;
    try {
      path = await pickFolder();
    } catch {
      setScanError(t("scanErrDialog"));
      return;
    }
    if (!path) return;

    await scanPath(path);
  };

  const handleMobileScan = () => {
    if (scanning) return;
    const path = mobilePath.trim();
    if (!path) {
      setScanResult(null);
      setScanError(t("androidEmptyPath"));
      return;
    }
    void scanPath(path);
  };

  const handlePresetScan = (path: string) => {
    if (scanning) return;
    setMobilePath(path);
    void scanPath(path);
  };

  const handleMinDurationChange = (raw: string) => {
    if (raw.trim() === "") {
      setMinDuration(0);
      saveMinDuration(0);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    setMinDuration(saveMinDuration(parsed));
  };

  const handleResetBackground = () => {
    resetImage();
  };

  const customAccentActive =
    accentMode === "manual" &&
    !ACCENT_PRESETS.some(
      (preset) => preset.color.toLowerCase() === accentColor.toLowerCase(),
    );

  const hiddenTrackEntries: BlacklistItem[] = hiddenTrackIds.map((id) => {
    const track = libraryTracks.find((item) => item.id === id);
    return {
      id,
      label: track?.title ?? t("trackFallback", { id }),
      hint: track?.artist ?? undefined,
    };
  });

  const hiddenPlaylistEntries: BlacklistItem[] = hiddenPlaylistIds.map((id) => {
    const playlist = allPlaylists.find((item) => item.id === id);
    return {
      id,
      label: playlist?.name ?? t("playlistFallback", { id }),
    };
  });

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-end justify-center transition-opacity duration-300 sm:items-center sm:p-6 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
      onClick={onClose}
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(event) => event.stopPropagation()}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#161616]/95 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] transition-all duration-300 sm:max-w-2xl sm:rounded-3xl ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-6 scale-[0.98] opacity-0 sm:translate-y-2"
        }`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="relative shrink-0 overflow-hidden border-b border-white/5 px-5 pb-4 pt-5 sm:px-7 sm:pb-5 sm:pt-6">
          <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-inset ring-accent/30">
                <GearIcon className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="settings-title"
                  className="text-lg font-bold tracking-tight text-white"
                >
                  {t("settings")}
                </h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">
                  {t("settingsSubtitle")}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t("closeSettings")}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#B3B3B3] transition-all duration-300 hover:rotate-90 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label={t("settingsSections")}
            className="relative mt-5 flex gap-1 rounded-xl bg-black/30 p-1 ring-1 ring-inset ring-white/5"
          >
            <TabButton
              active={tab === "library"}
              onClick={() => setTab("library")}
              id="settings-tab-library"
              controls="settings-panel-library"
            >
              <FolderIcon className="h-4 w-4" />
              {t("tabLibrary")}
            </TabButton>
            <TabButton
              active={tab === "appearance"}
              onClick={() => setTab("appearance")}
              id="settings-tab-appearance"
              controls="settings-panel-appearance"
            >
              <PaletteIcon className="h-4 w-4" />
              {t("tabAppearance")}
            </TabButton>
            <TabButton
              active={tab === "system"}
              onClick={() => setTab("system")}
              id="settings-tab-system"
              controls="settings-panel-system"
            >
              <GearIcon className="h-4 w-4" />
              {t("tabSystem")}
            </TabButton>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-24 sm:px-7 sm:pt-6 sm:pb-24">
          {tab === "library" ? (
            <div
              key="library"
              id="settings-panel-library"
              role="tabpanel"
              aria-labelledby="settings-tab-library"
              className="sonora-fade-in"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <StatCard
                  icon={<MusicIcon className="h-4 w-4" />}
                  value={trackCount}
                  label={t("statTracks")}
                />
                <StatCard
                  icon={<PlusIcon className="h-4 w-4" />}
                  value={scanResult?.added ?? 0}
                  label={t("statAdded")}
                  tone="accent"
                />
                <StatCard
                  icon={<AlertIcon className="h-4 w-4" />}
                  value={scanResult?.errors.length ?? 0}
                  label={t("statErrors")}
                  tone={scanResult && scanResult.errors.length > 0 ? "danger" : "neutral"}
                />
              </div>

              <div className="mt-4 rounded-2xl border border-white/5 bg-[#1d1d1d] p-4 transition-colors duration-300 hover:border-accent/20">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent ring-1 ring-inset ring-accent/20">
                    <FolderIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-white">
                      {t("musicFolderTitle")}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#9a9a9a]">
                      {t("musicFolderDesc")}
                    </p>
                  </div>
                </div>

                {isMobile && (
                  <div className="mt-4 space-y-2.5">
                    <label
                      htmlFor="settings-android-path"
                      className="block text-xs font-medium text-[#B3B3B3]"
                    >
                      {t("androidPathLabel")}
                    </label>
                    <input
                      id="settings-android-path"
                      type="text"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={mobilePath}
                      onChange={(event) => setMobilePath(event.target.value)}
                      placeholder={ANDROID_MUSIC_DIR}
                      disabled={scanning}
                      className="h-11 w-full rounded-xl border border-white/10 bg-[#242424] px-3.5 text-sm text-white outline-none transition-colors placeholder:text-[#666] focus:border-accent/60 focus:ring-2 focus:ring-accent/15 disabled:opacity-60"
                    />

                    <button
                      type="button"
                      onClick={handleMobileScan}
                      disabled={scanning}
                      className="flex min-h-11 w-full items-center justify-center gap-2.5 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-accent-foreground sonora-accent-glow transition-all duration-300 hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {scanning ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent-foreground/25 border-t-accent-foreground" />
                      ) : (
                        <MusicIcon className="h-4 w-4 shrink-0" />
                      )}
                      {scanning ? t("scanningEllipsis") : t("scanThisFolder")}
                    </button>

                    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
                      {ANDROID_PRESET_FOLDERS.map((preset) => (
                        <button
                          key={preset.path}
                          type="button"
                          onClick={() => handlePresetScan(preset.path)}
                          disabled={scanning}
                          title={preset.path}
                          className="flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center text-[11px] font-medium leading-tight text-[#B3B3B3] transition-colors hover:border-accent/40 hover:text-white active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {t(preset.labelKey)}
                        </button>
                      ))}
                    </div>

                    {scanError ? (
                      <div
                        role="alert"
                        className="sonora-fade-in rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                      >
                        <p className="break-words">{scanError}</p>
                        <p className="mt-1 text-[10px] leading-relaxed text-red-200/70">
                          {t("androidPermissionHint")}
                        </p>
                      </div>
                    ) : scanning ? (
                      <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center text-xs text-[#B3B3B3]">
                        {t("scanningLibrary")}
                      </p>
                    ) : scanResult ? (
                      <p className="sonora-fade-in rounded-xl border border-accent/20 bg-accent/[0.08] px-3 py-2 text-center text-xs font-medium text-accent">
                        {t("foundTracks", { n: scanResult.scanned })}
                      </p>
                    ) : null}
                  </div>
                )}

                {!isMobile && (
                  <button
                    type="button"
                    onClick={handleScan}
                    disabled={scanning}
                    className="group mt-4 flex min-h-11 w-full items-center justify-center gap-2.5 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-accent-foreground sonora-accent-glow transition-all duration-300 hover:scale-[1.01] hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
                  >
                    {scanning ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent-foreground/25 border-t-accent-foreground" />
                    ) : (
                      <FolderPlusIcon className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
                    )}
                    {scanning ? t("scanningEllipsis") : t("chooseMusicFolder")}
                  </button>
                )}

                <div className="mt-4 rounded-xl border border-white/5 bg-black/20 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="settings-min-duration"
                      className="min-w-0"
                    >
                      <span className="block text-xs font-medium text-white">
                        {t("minDurationLabel")}
                      </span>
                      <span className="mt-0.5 block text-[10px] leading-relaxed text-[#8a8a8a]">
                        {t("minDurationHint")}
                      </span>
                    </label>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <input
                        id="settings-min-duration"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={MIN_DURATION_MAX_SEC}
                        step={5}
                        value={minDuration ?? ""}
                        onChange={(event) =>
                          handleMinDurationChange(event.target.value)
                        }
                        className="h-11 w-20 rounded-xl border border-white/10 bg-[#242424] px-3 text-right text-sm font-semibold tabular-nums text-white outline-none transition-colors focus:border-accent/60 focus:ring-2 focus:ring-accent/15"
                      />
                      <span className="text-[11px] text-[#8a8a8a]">
                        {t("secondsUnit")}
                      </span>
                    </div>
                  </div>
                  {isMobile && (
                    <p className="mt-2 text-[10px] leading-relaxed text-[#717171]">
                      {t("ignoredFoldersHint")}
                    </p>
                  )}
                </div>

                {lastFolder && !scanning && (
                  <p className="mt-2.5 truncate text-center text-[11px] text-[#717171]">
                    {t("lastFolder")}{" "}
                    <span className="text-[#B3B3B3]">{lastFolder}</span>
                  </p>
                )}

                {scanning && (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#B3B3B3]">
                        {t("scanningLibrary")}
                      </span>
                      <span className="tabular-nums text-white/60">
                        {t("secondsShort", { n: elapsed })}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[#717171]">
                      {t("scanMayTake")}
                    </p>
                  </div>
                )}

                {scanResult && !scanning && (
                  <div className="sonora-fade-in mt-4 rounded-xl border border-accent/15 bg-accent/[0.06] p-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      <span className="text-[#B3B3B3]">
                        {t("scannedLabel")}{" "}
                        <span className="font-semibold text-white">
                          {scanResult.scanned}
                        </span>
                      </span>
                      <span className="text-[#B3B3B3]">
                        {t("addedLabel")}{" "}
                        <span className="font-semibold text-accent">
                          {scanResult.added}
                        </span>
                      </span>
                      <span className="text-[#B3B3B3]">
                        {t("updatedLabel")}{" "}
                        <span className="font-semibold text-white">
                          {scanResult.updated}
                        </span>
                      </span>
                    </div>
                    {scanResult.errors.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {scanResult.errors.slice(0, 2).map((item) => (
                          <p
                            key={item.path}
                            className="truncate text-[11px] text-amber-300/80"
                            title={`${item.path}: ${item.error}`}
                          >
                            {item.path.split(/[\\/]/).pop()}: {item.error}
                          </p>
                        ))}
                        {scanResult.errors.length > 2 && (
                          <p className="text-[11px] text-[#717171]">
                            {t("moreErrors", { n: scanResult.errors.length - 2 })}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {scanError && !isMobile && (
                  <p
                    role="alert"
                    className="sonora-fade-in mt-3 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                  >
                    {scanError}
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-3">
                <SparklesIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <p className="text-[11px] leading-relaxed text-[#717171]">
                  {t("formatsHint")}
                </p>
              </div>

              {isMobile && (
                <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-accent/15 bg-accent/[0.05] px-3.5 py-3">
                  <MusicIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <p className="text-[11px] leading-relaxed text-[#8a8a8a]">
                    {t("autoScanHint")}
                  </p>
                </div>
              )}
            </div>
          ) : tab === "appearance" ? (
            <div
              key="appearance"
              id="settings-panel-appearance"
              role="tabpanel"
              aria-labelledby="settings-tab-appearance"
              className="sonora-fade-in"
            >
              <section>
                <SectionTitle
                  title={t("backgroundModeTitle")}
                  hint={t("backgroundModeHint")}
                />
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {MODES.map((item) => {
                    const active = backgroundMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setBackgroundMode(item.id)}
                        aria-pressed={active}
                        className={`group relative overflow-hidden rounded-2xl border p-2 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                          active
                            ? "sonora-accent-card"
                            : "border-white/5 bg-white/[0.02] hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.05]"
                        }`}
                      >
                        <span
                          className="relative flex h-16 w-full items-center justify-center overflow-hidden rounded-xl bg-[#161616] ring-1 ring-inset ring-white/10"
                          style={{
                            background:
                              item.id === "adaptive"
                                ? `linear-gradient(135deg, ${backdropAccent} 0%, #1c1c1c 58%, #101010 100%)`
                                : item.id === "oled"
                                  ? "#000000"
                                  : item.id === "blur" && !coverUrl
                                    ? `radial-gradient(circle at 30% 30%, ${backdropAccent} 0%, #141414 68%)`
                                    : undefined,
                          }}
                        >
                          {item.id === "image" ? (
                            bgImageUrl ? (
                              <img
                                src={bgImageUrl}
                                alt=""
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center bg-[#222] text-[#666]">
                                <ImageIcon className="h-7 w-7" />
                              </span>
                            )
                          ) : item.id === "blur" ? (
                            coverUrl ? (
                              <>
                                <img
                                  src={coverUrl}
                                  alt=""
                                  className="h-full w-full scale-125 object-cover blur-[7px] transition-transform duration-500 group-hover:scale-[1.35]"
                                />
                                <span className="absolute inset-0 bg-black/45" />
                                <BlurIcon className="relative h-6 w-6 text-white/85 drop-shadow" />
                              </>
                            ) : (
                              <BlurIcon className="relative h-7 w-7 text-white/80 drop-shadow" />
                            )
                          ) : item.id === "oled" ? (
                            <OledIcon className="h-7 w-7 text-white/70" />
                          ) : (
                            <SparklesIcon className="h-7 w-7 text-white/80 drop-shadow" />
                          )}

                          {active && (
                            <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg">
                              <CheckIcon className="h-3 w-3" />
                            </span>
                          )}
                        </span>
                        <span className="mt-2 block px-1 text-[11px] font-semibold leading-tight text-white sm:text-xs">
                          {t(item.titleKey)}
                        </span>
                        <span className="mt-0.5 block px-1 text-[10px] leading-snug text-[#8a8a8a]">
                          {t(item.hintKey)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="mt-6">
                <SectionTitle
                  title={t("accentColorTitle")}
                  hint={t("accentColorHint")}
                />
                <div className="mt-3 space-y-2.5">
                  {/* Авто — цвет из обложки текущего трека */}
                  <button
                    type="button"
                    onClick={setAccentAuto}
                    aria-pressed={accentMode === "auto"}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                      accentMode === "auto"
                        ? "sonora-accent-card"
                        : "border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]"
                    }`}
                  >
                    <span
                      className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-inner ring-1 ring-white/20"
                      style={{
                        background:
                          "conic-gradient(from 210deg, #1DB954, #14B8A6, #6366F1, #E11D48, #F59E0B, #1DB954)",
                      }}
                    >
                      <SparklesIcon className="h-4 w-4 drop-shadow" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-white">
                        {t("accentAutoLabel")}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-[#8a8a8a]">
                        {t("accentAutoHint")}
                      </span>
                    </span>
                    {accentMode === "auto" && (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <CheckIcon className="h-3 w-3" />
                      </span>
                    )}
                  </button>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {ACCENT_PRESETS.map((preset) => {
                      const active =
                        accentMode === "manual" &&
                        accentColor.toLowerCase() === preset.color.toLowerCase();
                      const presetLabel = t(
                        ACCENT_PRESET_LABELS[preset.id] ?? "customColor",
                      );
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setAccentColor(preset.color)}
                          aria-label={t("accentColorAria", {
                            color: presetLabel,
                          })}
                          aria-pressed={active}
                          className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                            active
                              ? "border-accent/70 bg-accent/10"
                              : "border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]"
                          }`}
                        >
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 ring-inset ring-white/25"
                            style={{
                              backgroundColor: preset.color,
                              color: readableOnColor(preset.color),
                              boxShadow: active
                                ? `0 0 14px ${preset.color}99`
                                : undefined,
                            }}
                          >
                            {active && <CheckIcon className="h-3.5 w-3.5" />}
                          </span>
                          <span className="min-w-0 flex-1 text-[11px] font-medium leading-tight text-white sm:text-xs">
                            {presetLabel}
                          </span>
                        </button>
                      );
                    })}

                    {/* Свой цвет через <input type="color"> */}
                    <label
                      title={t("customColor")}
                      className={`relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-300 focus-within:ring-2 focus-within:ring-accent/50 ${
                        customAccentActive
                          ? "border-accent/70 bg-accent/10"
                          : "border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]"
                      }`}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full p-[2px]"
                        style={{ background: CUSTOM_COLOR_RING }}
                      >
                        <span
                          className="flex h-full w-full items-center justify-center rounded-full bg-[#1a1a1a]"
                          style={
                            customAccentActive
                              ? {
                                  backgroundColor: accentColor,
                                  color: accentForeground,
                                }
                              : { color: "#B3B3B3" }
                          }
                        >
                          <PlusIcon className="h-3.5 w-3.5" />
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] font-medium leading-tight text-white sm:text-xs">
                          {t("customColor")}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[10px] uppercase tracking-wide text-[#8a8a8a]">
                          {accentMode === "manual" ? accentColor : effectiveAccent}
                        </span>
                      </span>
                      <input
                        type="color"
                        value={accentMode === "manual" ? accentColor : effectiveAccent}
                        onChange={(event) => setAccentColor(event.target.value)}
                        aria-label={t("customAccentAria")}
                        className="absolute inset-0 h-full w-full cursor-pointer rounded-xl opacity-0"
                      />
                    </label>
                  </div>
                </div>
              </section>

              <section className="mt-6 rounded-2xl border border-white/5 bg-[#1d1d1d] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-[#B3B3B3] ring-1 ring-inset ring-white/5">
                      <ImageIcon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white">
                        {t("bgImageTitle")}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-[#8a8a8a]">
                        {bgImagePath
                          ? bgImagePath.split(/[\\/]/).pop()
                          : t("bgImageFormats")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void chooseImage()}
                      className="rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white transition-all duration-300 hover:border-accent/40 hover:bg-accent/10 hover:text-accent"
                    >
                      {t("chooseEllipsis")}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetBackground}
                      disabled={!bgImagePath}
                      className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#B3B3B3] transition-all duration-300 hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-transparent disabled:hover:text-[#B3B3B3]"
                    >
                      {t("reset")}
                    </button>
                  </div>
                </div>

                {bgImageUrl && (
                  <div className="sonora-fade-in mt-3 flex items-center gap-3 rounded-xl bg-black/20 p-2">
                    <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg ring-1 ring-inset ring-white/10">
                      <img
                        src={bgImageUrl}
                        alt={t("bgPreviewAlt")}
                        className="h-full w-full object-cover"
                        style={{
                          filter: `blur(${Math.min(bgBlur, 6)}px)`,
                          transform: bgBlur > 0 ? "scale(1.08)" : undefined,
                        }}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundColor: `rgba(18, 18, 18, ${bgDim})`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#717171]">
                      {t("bgPreviewHint")}
                    </p>
                  </div>
                )}

                <div
                  className={`mt-4 space-y-3 transition-opacity duration-300 ${
                    bgImageUrl ? "" : "pointer-events-none opacity-35"
                  }`}
                >
                  <RangeRow
                    label={t("dimming")}
                    value={bgDim}
                    min={0.3}
                    max={0.9}
                    step={0.05}
                    display={`${Math.round(bgDim * 100)}%`}
                    onChange={setBgDim}
                  />
                  <RangeRow
                    label={t("blur")}
                    value={bgBlur}
                    min={0}
                    max={20}
                    step={1}
                    display={`${bgBlur}px`}
                    onChange={setBgBlur}
                  />
                </div>
              </section>

              <section className="mt-6">
                <SectionTitle
                  title={t("trackListTitle")}
                  hint={t("trackListHint")}
                />
                <div className="mt-3 space-y-2.5">
                  <div className="rounded-2xl border border-white/5 bg-[#1d1d1d] p-4">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white">
                        {t("trackDensityLabel")}
                      </h3>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#8a8a8a]">
                        {t("trackDensityHint")}
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label={t("trackDensityLabel")}
                      className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-white/5 bg-black/25 p-1"
                    >
                      {DENSITY_OPTIONS.map((option) => {
                        const active = trackDensity === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setTrackDensity(option.id)}
                            aria-pressed={active}
                            className={`min-h-11 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-9 ${
                              active
                                ? "bg-accent text-accent-foreground sonora-accent-glow-sm"
                                : "text-[#B3B3B3] hover:bg-white/5 hover:text-white"
                            }`}
                          >
                            {t(option.labelKey)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <ToggleRow
                    label={t("showTrackCoversLabel")}
                    hint={t("showTrackCoversHint")}
                    checked={showTrackCovers}
                    onChange={setShowTrackCovers}
                  />
                </div>
              </section>
            </div>
          ) : (
            <div
              key="system"
              id="settings-panel-system"
              role="tabpanel"
              aria-labelledby="settings-tab-system"
              className="sonora-fade-in"
            >
              <section>
                <SectionTitle
                  title={t("languageTitle")}
                  hint={t("languageHint")}
                />
                <div className="mt-3">
                  <div
                    role="group"
                    aria-label={t("languageTitle")}
                    className="grid grid-cols-2 gap-1 rounded-2xl border border-white/5 bg-white/[0.02] p-1"
                  >
                    {(["ru", "en"] as const).map((lang) => {
                      const active = language === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setLanguage(lang)}
                          aria-pressed={active}
                          className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                            active
                              ? "bg-accent text-accent-foreground sonora-accent-glow-sm"
                              : "text-[#B3B3B3] hover:bg-white/5 hover:text-white"
                          }`}
                        >
                          {lang === "ru" ? t("languageRu") : t("languageEn")}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {!isMobile && (
                <>
                  <section className="mt-6">
                    <SectionTitle
                      title={t("trayTitle")}
                      hint={t("trayHint")}
                    />
                    <div className="mt-3">
                      <ToggleRow
                        label={t("trayCloseLabel")}
                        hint={t("trayCloseHint")}
                        checked={trayClose}
                        onChange={saveTrayClose}
                      />
                    </div>
                  </section>

                  <section className="mt-6">
                    <SectionTitle
                      title={t("discordTitle")}
                      hint={t("discordHint")}
                    />
                    <div className="mt-3 space-y-2.5">
                      <ToggleRow
                        label={t("discordToggleLabel")}
                        hint={t("discordToggleHint")}
                        checked={discordSettings.enabled}
                        onChange={setDiscordEnabled}
                      />
                    </div>
                  </section>

                  <section className="mt-6">
                    <div className="flex items-start justify-between gap-3">
                      <SectionTitle
                        title={t("blacklistTitle")}
                        hint={t("blacklistHint")}
                      />
                      <span className="mt-0.5 shrink-0 rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-[#9a9a9a] ring-1 ring-inset ring-white/5">
                        {hiddenTrackEntries.length + hiddenPlaylistEntries.length}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <BlacklistGroup
                        icon={<MusicIcon className="h-4 w-4" />}
                        title={t("tracks")}
                        items={hiddenTrackEntries}
                        emptyText={t("noHiddenTracks")}
                        onRemove={removeTrackFromBlacklist}
                      />
                      <BlacklistGroup
                        icon={<NoteIcon className="h-4 w-4" />}
                        title={t("playlists")}
                        items={hiddenPlaylistEntries}
                        emptyText={t("noHiddenPlaylists")}
                        onRemove={removePlaylistFromBlacklist}
                      />
                    </div>
                  </section>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-white/5 bg-black/20 px-5 py-3 sm:px-7" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 48px)" }}>
          <p className="text-[11px] text-white/35">
            {t("settingsAutosave")}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-white transition-all duration-300 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {t("done")}
          </button>
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  id,
  controls,
  children,
}: {
  active: boolean;
  onClick: () => void;
  id: string;
  controls: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-selected={active}
      aria-controls={controls}
      onClick={onClick}
      className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-[11px] font-semibold transition-all duration-300 sm:gap-2 sm:px-3 sm:text-xs [&>svg]:hidden sm:[&>svg]:block ${
        active
          ? "bg-accent text-accent-foreground sonora-accent-glow-sm"
          : "text-[#9a9a9a] hover:bg-white/5 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function StatCard({
  icon,
  value,
  label,
  tone = "neutral",
}: {
  icon: ReactNode;
  value: number;
  label: string;
  tone?: "neutral" | "accent" | "danger";
}) {
  const toneClass =
    tone === "accent"
      ? "text-accent bg-accent/10 ring-accent/20"
      : tone === "danger"
        ? "text-red-300 bg-red-500/10 ring-red-500/20"
        : "text-[#B3B3B3] bg-white/5 ring-white/5";

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.02] px-3.5 py-3 transition-colors duration-300 hover:bg-white/[0.04]">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${toneClass}`}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-xl font-bold leading-none tabular-nums text-white">
          {value}
        </span>
        <span className="mt-1 block truncate text-[10px] text-[#8a8a8a]">
          {label}
        </span>
      </span>
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-3 text-left transition-colors duration-300 hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white">{label}</span>
        {hint && (
          <span className="mt-0.5 block text-[11px] text-[#8a8a8a]">{hint}</span>
        )}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 ${
          checked ? "bg-accent" : "bg-white/10"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}

interface BlacklistItem {
  id: number;
  label: string;
  hint?: string;
}

function BlacklistGroup({
  icon,
  title,
  items,
  emptyText,
  onRemove,
}: {
  icon: ReactNode;
  title: string;
  items: BlacklistItem[];
  emptyText: string;
  onRemove: (id: number) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="rounded-2xl border border-white/5 bg-[#1d1d1d] p-3">
      <div className="flex items-center gap-2 px-1 pb-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/5 text-[#9a9a9a] ring-1 ring-inset ring-white/5">
          {icon}
        </span>
        <span className="text-xs font-semibold text-white">{title}</span>
        <span className="ml-auto text-[10px] tabular-nums text-[#6f6f6f]">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/5 px-3 py-4 text-center text-[11px] text-[#6f6f6f]">
          {emptyText}
        </p>
      ) : (
        <ul className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 transition-colors duration-200 hover:bg-white/[0.06]"
            >
              <EyeOffIcon className="h-3.5 w-3.5 shrink-0 text-[#6f6f6f]" />
              <span className="min-w-0 flex-1">
                <span
                  className="block truncate text-xs font-medium text-[#E6E6E6]"
                  title={item.label}
                >
                  {item.label}
                </span>
                {item.hint && (
                  <span
                    className="block truncate text-[10px] text-[#7a7a7a]"
                    title={item.hint}
                  >
                    {item.hint}
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={t("removeFromBlacklistAria", { label: item.label })}
                title={t("removeFromBlacklist")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#9a9a9a] transition-colors duration-200 hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SectionTitle({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B3B3B3]">
        {title}
      </h3>
      <p className="mt-1 text-[11px] text-[#717171]">{hint}</p>
    </div>
  );
}

function RangeRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-xs text-[#B3B3B3]">
      <span className="w-24 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-1 flex-1 cursor-pointer accent-[var(--accent-color)]"
      />
      <span className="w-11 shrink-0 text-right font-medium tabular-nums text-white">
        {display}
      </span>
    </label>
  );
}
