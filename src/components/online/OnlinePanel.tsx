import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardPaste,
  Download,
  FolderOpen,
  HardDriveDownload,
  Link2,
  Loader2,
  Music,
  Pause,
  Play,
  Search,
} from "lucide-react";
import { api, assetUrl, pickFolder } from "../../services/api";
import type {
  OnlinePlaylist,
  OnlinePlaylistEntry,
  OnlineTrack,
} from "../../types/music";
import { formatDuration } from "../../utils/format";
import { loadLibraryFolder, saveLibraryFolder } from "../../utils/library";
import {
  errorCode,
  errorDetail,
  errorMessage,
  onlinePlaylistToTracks,
  onlineToPlayableTrack,
} from "../../utils/online";
import { useI18n } from "../../i18n/I18nContext";
import { formatTrackCount } from "../../i18n/translations";
import { usePlayer } from "../../hooks/usePlayer";
import { OnlineBadge } from "../common/OnlineBadge";

interface Props {
  /** Вызывается после успешного сохранения трека/плейлиста в медиатеку. */
  onScanResult: () => void;
}

export function OnlinePanel({ onScanResult }: Props) {
  const { t, language } = useI18n();
  const { playTrack, currentTrack, isPlaying, togglePlay } = usePlayer();

  const [url, setUrl] = useState("");
  const [resolving, setResolving] = useState(false);
  const [result, setResult] = useState<OnlineTrack | null>(null);
  const [playlist, setPlaylist] = useState<OnlinePlaylist | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [needsEngine, setNeedsEngine] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pasteFailed, setPasteFailed] = useState(false);
  const [folder, setFolder] = useState<string | null>(() => loadLibraryFolder());

  // Состояние сохранения плейлиста.
  const [savedPlaylistTitle, setSavedPlaylistTitle] = useState<string | null>(null);
  const [playlistSaveError, setPlaylistSaveError] = useState<string | null>(null);
  const [entryBusyIndex, setEntryBusyIndex] = useState<number | null>(null);
  const [bulkSaving, setBulkSaving] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [savedEntries, setSavedEntries] = useState<Set<number>>(() => new Set());

  // Очередь-заготовка для плейлиста: потоки треков подгрузятся лениво при Play.
  const playlistTracks = useMemo(
    () => (playlist ? onlinePlaylistToTracks(playlist) : []),
    [playlist],
  );

  const anySavingBusy =
    saving || bulkSaving !== null || entryBusyIndex !== null;

  const resolve = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      setSavedTitle(null);
      setSaveError(null);
      setSavedPlaylistTitle(null);
      setPlaylistSaveError(null);
      setSavedEntries(new Set());
      setEntryBusyIndex(null);
      setBulkSaving(null);
      setInstallError(null);
      if (!value) {
        setErrorText(t("onlineEmptyUrl"));
        setNeedsEngine(false);
        return;
      }
      setResolving(true);
      setErrorText(null);
      setNeedsEngine(false);
      try {
        const source = await api.resolveOnlineSource(value);
        if (source.kind === "playlist") {
          setResult(null);
          if (source.playlist.entries.length === 0) {
            setPlaylist(null);
            setErrorText(t("onlineEmptyPlaylist"));
          } else {
            setPlaylist(source.playlist);
          }
        } else {
          setPlaylist(null);
          setResult(source.track);
        }
      } catch (error) {
        const code = errorCode(error);
        setResult(null);
        setPlaylist(null);
        if (code === "YTDLP_MISSING") {
          setNeedsEngine(true);
        } else if (code === "SPOTIFY_FETCH_FAILED" || code === "SPOTIFY_PARSE_FAILED") {
          setErrorText(`${t("onlineSpotifyError")} ${errorDetail(error)}`.trim());
        } else if (code === "EMPTY_URL") {
          setErrorText(t("onlineEmptyUrl"));
        } else if (code === "PLAYLIST_EMPTY") {
          setErrorText(t("onlineEmptyPlaylist"));
        } else {
          setErrorText(`${t("onlineResolveError")} ${errorDetail(error)}`.trim());
        }
      } finally {
        setResolving(false);
      }
    },
    [t],
  );

  const installEngine = async () => {
    setInstalling(true);
    setInstallError(null);
    try {
      await api.downloadYtdlp();
      setNeedsEngine(false);
      if (url.trim()) {
        await resolve(url);
      }
    } catch (error) {
      setInstallError(`${t("onlineInstallFailed")} ${errorDetail(error)}`.trim());
    } finally {
      setInstalling(false);
    }
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setUrl(text.trim());
        setPasteFailed(false);
        setErrorText(null);
      } else {
        setPasteFailed(true);
      }
    } catch {
      setPasteFailed(true);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (resolving || installing) return;
    void resolve(url);
  };

  const playOnline = (track: OnlineTrack) => {
    const playable = onlineToPlayableTrack(track);
    if (
      currentTrack?.is_online &&
      currentTrack.stream_url === playable.stream_url
    ) {
      togglePlay();
      return;
    }
    playTrack(playable, [playable], null);
  };

  const handlePlayPlaylist = () => {
    if (!playlist || !playlistTracks.length) return;
    const first = playlistTracks[0];
    if (currentTrack?.id === first.id) {
      if (!isPlaying) togglePlay();
      return;
    }
    playTrack(first, playlistTracks, null);
  };

  const handlePlayEntry = (entry: OnlinePlaylistEntry) => {
    const track = playlistTracks[entry.index];
    if (!track) return;
    if (currentTrack?.id === track.id) {
      togglePlay();
      return;
    }
    playTrack(track, playlistTracks, null);
  };

  const ensureSaveFolder = async (): Promise<string | null> => {
    let dir = folder ?? loadLibraryFolder();
    if (dir) return dir;
    try {
      dir = await pickFolder();
    } catch {
      dir = null;
    }
    if (!dir) return null;
    saveLibraryFolder(dir);
    setFolder(dir);
    return dir;
  };

  const chooseFolder = async () => {
    try {
      const picked = await pickFolder();
      if (picked) {
        saveLibraryFolder(picked);
        setFolder(picked);
      }
    } catch {
      /* диалог недоступен — оставляем прежнюю папку */
    }
  };

  const saveTrack = async () => {
    if (!result || saving) return;
    setSaveError(null);
    setSavedTitle(null);

    const dir = await ensureSaveFolder();
    if (!dir) {
      setSaveError(t("onlineNoFolder"));
      return;
    }

    setSaving(true);
    try {
      // download_target уже содержит готовую цель для yt-dlp (например,
      // ytsearch1: для Spotify), поэтому не приходится повторно читать страницу.
      const saved = await api.saveOnlineTrack(
        result.download_target || result.source_url || url.trim(),
        dir,
      );
      setSavedTitle(saved.title || result.title);
      onScanResult();
    } catch (error) {
      const code = errorCode(error);
      if (code === "YTDLP_MISSING") {
        setNeedsEngine(true);
      } else if (code === "TARGET_DIR_MISSING") {
        setSaveError(t("onlineNoFolder"));
      } else {
        const detail = errorDetail(error);
        setSaveError(
          `${t("onlineSaveError")} ${detail || errorMessage(error)}`.trim(),
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const savePlaylistEntry = async (entry: OnlinePlaylistEntry) => {
    if (!playlist || entryBusyIndex !== null || bulkSaving || saving) return;
    setPlaylistSaveError(null);
    setSavedPlaylistTitle(null);

    const dir = await ensureSaveFolder();
    if (!dir) {
      setPlaylistSaveError(t("onlineNoFolder"));
      return;
    }

    setEntryBusyIndex(entry.index);
    try {
      await api.saveOnlineTrack(entry.url, dir);
      setSavedEntries((prev) => {
        const next = new Set(prev);
        next.add(entry.index);
        return next;
      });
      onScanResult();
    } catch (error) {
      const code = errorCode(error);
      if (code === "YTDLP_MISSING") {
        setNeedsEngine(true);
      } else if (code === "TARGET_DIR_MISSING") {
        setPlaylistSaveError(t("onlineNoFolder"));
      } else {
        const detail = errorDetail(error);
        setPlaylistSaveError(
          `${t("onlineSaveEntryError", { title: entry.title })} ${detail}`.trim(),
        );
      }
    } finally {
      setEntryBusyIndex(null);
    }
  };

  const saveWholePlaylist = async () => {
    if (!playlist || bulkSaving || entryBusyIndex !== null || saving) return;
    setPlaylistSaveError(null);
    setSavedPlaylistTitle(null);

    const pending = playlist.entries.filter(
      (entry) => !savedEntries.has(entry.index),
    );
    if (!pending.length) {
      setSavedPlaylistTitle(playlist.title);
      return;
    }

    const dir = await ensureSaveFolder();
    if (!dir) {
      setPlaylistSaveError(t("onlineNoFolder"));
      return;
    }

    let savedAny = false;
    let savedCount = 0;
    setBulkSaving({ current: 1, total: pending.length });
    try {
      for (const entry of pending) {
        setBulkSaving({ current: savedCount + 1, total: pending.length });
        try {
          await api.saveOnlineTrack(entry.url, dir);
          savedAny = true;
          savedCount += 1;
          setSavedEntries((prev) => {
            const next = new Set(prev);
            next.add(entry.index);
            return next;
          });
        } catch (error) {
          const code = errorCode(error);
          if (code === "YTDLP_MISSING") {
            setNeedsEngine(true);
          }
          const detail = errorDetail(error);
          setPlaylistSaveError(
            `${t("onlineSaveEntryError", { title: entry.title })} ${detail}`.trim(),
          );
          break;
        }
      }
      if (savedAny) onScanResult();
      if (savedCount === pending.length) {
        setSavedPlaylistTitle(playlist.title);
      }
    } finally {
      setBulkSaving(null);
    }
  };

  const bulkPercent = bulkSaving
    ? Math.round(
        (bulkSaving.current / Math.max(1, bulkSaving.total)) * 100,
      )
    : 0;

  return (
    <div className="w-full max-w-3xl space-y-4">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-white/[0.06] bg-[#181818]/80 p-4 shadow-xl backdrop-blur-sm sm:p-5"
      >
        <label
          htmlFor="online-url-input"
          className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#8a8a8a]"
        >
          {t("onlineUrlLabel")}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#717171]">
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <input
              id="online-url-input"
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                if (pasteFailed) setPasteFailed(false);
              }}
              placeholder={t("onlineUrlPlaceholder")}
              className="h-11 w-full rounded-xl border border-white/10 bg-[#242424]/90 py-2.5 pl-10 pr-3 text-sm text-white outline-none transition-all duration-300 placeholder:text-[#717171] focus:border-accent/60 focus:ring-2 focus:ring-accent/15"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void pasteFromClipboard()}
              aria-label={t("onlinePasteAria")}
              title={t("onlinePasteAria")}
              className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm font-semibold text-[#cfcfcf] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            >
              <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t("onlinePaste")}</span>
            </button>
            <button
              type="submit"
              disabled={resolving || installing}
              className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground sonora-accent-glow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resolving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
              {resolving ? t("onlineResolving") : t("onlineResolve")}
            </button>
          </div>
        </div>
        <p className="mt-2.5 text-[11px] text-[#777]">{t("onlineHint")}</p>
        {pasteFailed && (
          <p className="mt-2 text-xs text-amber-300/90">{t("onlinePasteFailed")}</p>
        )}
      </form>

      {errorText && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 py-3 text-sm text-red-200"
        >
          <CircleAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-red-400"
            aria-hidden="true"
          />
          <span className="min-w-0 break-words">{errorText}</span>
        </div>
      )}

      {needsEngine && (
        <div className="rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <Download className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-white">
                {t("onlineEngineTitle")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#b9b9b9]">
                {t("onlineEngineDesc")}
              </p>
              <button
                type="button"
                onClick={() => void installEngine()}
                disabled={installing}
                className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground sonora-accent-glow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {installing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {installing ? t("onlineInstallingEngine") : t("onlineInstallEngine")}
              </button>
              {installError && (
                <p className="mt-2 break-words text-xs text-red-300">{installError}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {result && (
        <div className="rounded-2xl border border-white/[0.07] bg-[#181818]/85 p-4 shadow-xl backdrop-blur-sm sm:p-5">
          <div className="flex items-start gap-4">
            <CoverImage
              key={`single-${result.cover_url ?? result.source_url}`}
              src={result.cover_url}
              className="h-24 w-24 rounded-xl shadow-lg sm:h-28 sm:w-28"
              iconClassName="h-9 w-9"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent">
                  {t("onlineFound")}
                </span>
                <OnlineBadge />
              </div>
              <h2 className="mt-1.5 break-words text-lg font-bold leading-snug text-white sm:text-xl">
                {result.title}
              </h2>
              <p className="mt-1 truncate text-sm text-[#B3B3B3]">
                {result.artist ?? t("unknownArtist")}
              </p>
              {result.album && (
                <p className="mt-0.5 truncate text-xs text-[#777]">{result.album}</p>
              )}
              <p className="mt-1.5 text-xs tabular-nums text-[#8a8a8a]">
                {formatDuration(result.duration_ms)}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={() => playOnline(result)}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground sonora-accent-glow-sm transition hover:brightness-110"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              {t("onlinePlayNow")}
            </button>
            <button
              type="button"
              onClick={() => void saveTrack()}
              disabled={saving}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-accent/40 hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <HardDriveDownload className="h-4 w-4" aria-hidden="true" />
              )}
              {saving ? t("onlineSaving") : t("onlineSaveLibrary")}
            </button>
          </div>

          <SaveFolderRow
            folder={folder}
            disabled={saving}
            onChoose={() => void chooseFolder()}
          />

          {savedTitle && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-2.5 text-xs text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="font-bold text-emerald-100">{t("onlineSaved")}</div>
                <div className="mt-0.5 break-words text-emerald-200/80">
                  {t("onlineSavedDesc", { title: savedTitle })}
                </div>
              </div>
            </div>
          )}
          {saveError && (
            <p role="alert" className="mt-2 break-words text-xs text-red-300">
              {saveError}
            </p>
          )}
        </div>
      )}

      {playlist && (
        <div className="rounded-2xl border border-white/[0.07] bg-[#181818]/85 p-4 shadow-xl backdrop-blur-sm sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <CoverImage
              key={`pl-${playlist.cover_url ?? playlist.source_url}`}
              src={playlist.cover_url}
              className="h-32 w-32 rounded-xl shadow-lg sm:h-36 sm:w-36"
              iconClassName="h-10 w-10"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent">
                  {t("onlinePlaylistLabel")}
                </span>
                <OnlineBadge />
              </div>
              <h2 className="mt-1.5 break-words text-xl font-bold leading-snug text-white sm:text-2xl">
                {playlist.title}
              </h2>
              {playlist.artist && (
                <p className="mt-1 truncate text-sm text-[#B3B3B3]">{playlist.artist}</p>
              )}
              <p className="mt-1 text-xs text-[#8a8a8a]">
                {formatTrackCount(language, playlist.entries.length)}
              </p>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={handlePlayPlaylist}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground sonora-accent-glow-sm transition hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {t("onlinePlayAll")}
                </button>
                <button
                  type="button"
                  onClick={() => void saveWholePlaylist()}
                  disabled={anySavingBusy}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-accent/40 hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {bulkSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <HardDriveDownload className="h-4 w-4" aria-hidden="true" />
                  )}
                  {bulkSaving
                    ? t("onlineSavingProgress", {
                        current: bulkSaving.current,
                        total: bulkSaving.total,
                      })
                    : t("onlineSavePlaylist")}
                </button>
              </div>

              {bulkSaving && (
                <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300"
                    style={{ width: `${bulkPercent}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 max-h-[380px] overflow-y-auto rounded-xl border border-white/[0.05] bg-black/20">
            {playlist.entries.map((entry) => {
              const track = playlistTracks[entry.index];
              const isCurrent = Boolean(track && currentTrack?.id === track.id);
              const saved = savedEntries.has(entry.index);
              const busy = entryBusyIndex === entry.index;
              return (
                <div
                  key={`${entry.index}-${entry.url}`}
                  className={`flex items-center gap-2.5 px-2.5 py-2 transition-colors sm:gap-3 sm:px-3 ${
                    isCurrent ? "bg-accent/10" : "hover:bg-white/[0.04]"
                  }`}
                >
                  <span
                    className={`w-6 shrink-0 text-right text-[11px] tabular-nums ${
                      isCurrent ? "text-accent" : "text-[#6f6f6f]"
                    }`}
                  >
                    {entry.index + 1}
                  </span>
                  <CoverImage
                    src={entry.cover_url}
                    className="h-10 w-10 rounded-md"
                    iconClassName="h-4 w-4"
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-sm font-medium ${
                        isCurrent ? "text-accent" : "text-white"
                      }`}
                    >
                      {entry.title}
                    </div>
                    <div className="truncate text-xs text-[#8a8a8a]">
                      {entry.artist ?? t("unknownArtist")}
                    </div>
                  </div>
                  <span className="hidden w-10 shrink-0 text-right text-[11px] tabular-nums text-[#8a8a8a] sm:block">
                    {entry.duration_ms != null ? formatDuration(entry.duration_ms) : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePlayEntry(entry)}
                    aria-label={isCurrent && isPlaying ? t("pause") : t("play")}
                    title={isCurrent && isPlaying ? t("pause") : t("play")}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-white/10 ${
                      isCurrent ? "text-accent" : "text-white"
                    }`}
                  >
                    {isCurrent && isPlaying ? (
                      <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void savePlaylistEntry(entry)}
                    disabled={
                      saved || busy || anySavingBusy || entryBusyIndex !== null
                    }
                    aria-label={saved ? t("onlineSaved") : t("onlineSaveLibrary")}
                    title={saved ? t("onlineSaved") : t("onlineSaveLibrary")}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                      saved
                        ? "text-emerald-400"
                        : "text-[#B3B3B3] hover:bg-white/10 hover:text-white disabled:cursor-default"
                    } ${saved || busy ? "" : "disabled:opacity-40"}`}
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : saved ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <SaveFolderRow
            folder={folder}
            disabled={anySavingBusy}
            onChoose={() => void chooseFolder()}
          />

          {playlistSaveError && (
            <p role="alert" className="mt-2 break-words text-xs text-red-300">
              {playlistSaveError}
            </p>
          )}
          {savedPlaylistTitle && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-2.5 text-xs text-emerald-200">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="font-bold text-emerald-100">{t("onlineSaved")}</div>
                <div className="mt-0.5 break-words text-emerald-200/80">
                  {t("onlinePlaylistSavedDesc", { title: savedPlaylistTitle })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CoverImage({
  src,
  className = "",
  iconClassName = "h-9 w-9",
}: {
  src: string | null;
  className?: string;
  iconClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const url = src && !failed ? assetUrl(src) : null;
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-[#242424] ${className}`}
    >
      {url ? (
        <img
          src={url}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Music className={`${iconClassName} text-[#666]`} aria-hidden="true" />
      )}
    </div>
  );
}

function SaveFolderRow({
  folder,
  disabled = false,
  onChoose,
}: {
  folder: string | null;
  disabled?: boolean;
  onChoose: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/[0.06] pt-3 text-[11px] text-[#8a8a8a]">
      <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="shrink-0 uppercase tracking-[0.12em] text-[#6f6f6f]">
        {t("onlineFolderLabel")}:
      </span>
      <span
        className="min-w-0 max-w-full truncate text-[#b3b3b3]"
        title={folder ?? undefined}
      >
        {folder ?? t("onlineFolderAuto")}
      </span>
      <button
        type="button"
        onClick={onChoose}
        disabled={disabled}
        className="shrink-0 rounded-md px-1.5 py-0.5 font-semibold text-accent transition hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {t("onlineChooseFolder")}
      </button>
    </div>
  );
}
