import { useEffect, useRef, useState } from "react";
import type { Playlist, Track } from "../../types/music";
import { assetUrl } from "../../services/api";
import { useTheme } from "../../contexts/ThemeContext";
import { withAlpha } from "../../utils/color";
import { useBlacklist } from "../../utils/blacklist";
import { useIsMobile } from "../../hooks/useIsMobile";
import { EqualizerBars } from "../common/EqualizerBars";
import { useI18n } from "../../i18n/I18nContext";
import { formatTotalDuration, formatTrackCount } from "../../i18n/translations";
import {
  CameraIcon,
  CheckIcon,
  EyeOffIcon,
  MoreIcon,
  NoteIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
} from "../common/icons";

interface PlaylistHeaderProps {
  playlist: Playlist;
  tracks: Track[];
  /** Играет ли сейчас трек именно из этого плейлиста. */
  isPlaying?: boolean;
  onPlay: () => void;
  /** Открывает EditPlaylistModal. */
  onEdit: () => void;
  /** Клик по обложке. Если не передан — вызывается onEdit. */
  onChangeCover?: () => void;
  kind?: "playlist" | "album";
  className?: string;
}

export function PlaylistHeader({
  playlist,
  tracks,
  isPlaying = false,
  onPlay,
  onEdit,
  onChangeCover,
  kind = "playlist",
  className = "",
}: PlaylistHeaderProps) {
  const { t, language } = useI18n();
  const { backgroundMode, effectiveAccent, backdropAccent } = useTheme();
  const { hiddenPlaylistIds, togglePlaylistHidden } = useBlacklist();
  const isMobile = useIsMobile();
  const isHidden = hiddenPlaylistIds.includes(playlist.id);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const coverTrack =
    playlist.cover_track_id != null
      ? tracks.find((track) => track.id === playlist.cover_track_id)
      : undefined;
  const fallbackTrack = tracks.find((track) => Boolean(track.cover_path));
  const coverPath =
    playlist.cover_path ?? coverTrack?.cover_path ?? fallbackTrack?.cover_path ?? null;
  const cover = assetUrl(coverPath);

  const totalMs = tracks.reduce(
    (sum, track) => sum + (track.duration_ms ?? 0),
    0,
  );
  const description = playlist.description?.trim() ?? "";
  const accent = effectiveAccent || "#2A2A2A";
  const openCoverEditor = onChangeCover ?? onEdit;

  // adaptive — цвет обложки/акцента; blur и image — прозрачный тёмный градиент,
  // чтобы шапка растворялась в фоне; oled — минимальный нейтральный градиент.
  const headerAccent =
    backgroundMode === "adaptive" ? (backdropAccent ?? accent) : accent;
  const headerBackground =
    backgroundMode === "oled"
      ? "linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(18, 18, 18, 0) 100%)"
      : backgroundMode === "image" || backgroundMode === "blur"
        ? "linear-gradient(180deg, rgba(18, 18, 18, 0.62) 0%, rgba(18, 18, 18, 0.3) 55%, rgba(18, 18, 18, 0) 100%)"
        : `linear-gradient(180deg, ${withAlpha(headerAccent, 0.4)} 0%, ${withAlpha(headerAccent, 0.11)} 46%, rgba(18, 18, 18, 0) 100%)`;

  return (
    <section
      className={`relative shrink-0 overflow-hidden rounded-2xl border border-white/5 p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] sm:p-7 ${className}`}
      style={{
        background: headerBackground,
      }}
    >
      {backgroundMode !== "oled" && (
        <div
          className="pointer-events-none absolute -left-24 -top-28 h-72 w-72 rounded-full blur-3xl"
          style={{ backgroundColor: withAlpha(headerAccent, 0.2) }}
        />
      )}
      <div className="pointer-events-none absolute -right-20 top-0 h-64 w-64 rounded-full bg-white/[0.04] blur-3xl" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.07),transparent_55%)]" />

      <div className="relative">
        <div className="mb-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onEdit}
            title={t("customizePlaylist")}
            aria-label={t("customizePlaylist")}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-black/20 text-white/60 backdrop-blur-sm transition-all duration-300 hover:scale-105 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 md:h-9 md:w-9"
          >
            <PencilIcon className="h-4 w-4" />
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              title={t("more")}
              aria-label={t("playlistActions")}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className={`flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur-sm transition-all duration-300 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 md:h-9 md:w-9 ${
                menuOpen
                  ? "border-white/25 bg-white/15 text-white"
                  : "border-white/10 bg-black/20 text-white/60 hover:border-white/25 hover:bg-white/10 hover:text-white"
              }`}
            >
              <MoreIcon className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label={t("playlistActions")}
                className="sonora-fade-in absolute right-0 top-full z-30 mt-2 w-60 overflow-hidden rounded-xl border border-white/10 bg-[#1c1c1c]/95 p-1.5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    openCoverEditor();
                  }}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#D6D6D6] transition-colors duration-200 hover:bg-white/10 hover:text-white md:min-h-0"
                >
                  <CameraIcon className="h-4 w-4 text-[#8a8a8a]" />
                  {t("changeAppearance")}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit();
                  }}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#D6D6D6] transition-colors duration-200 hover:bg-white/10 hover:text-white md:min-h-0"
                >
                  <PencilIcon className="h-4 w-4 text-[#8a8a8a]" />
                  {t("rename")}
                </button>
                {kind === "playlist" && !isMobile && (
                  <>
                    <div className="my-1 h-px bg-white/5" />
                    <button
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={isHidden}
                      onClick={() => {
                        togglePlaylistHidden(playlist.id);
                        setMenuOpen(false);
                      }}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#D6D6D6] transition-colors duration-200 hover:bg-white/10 hover:text-white md:min-h-0"
                    >
                      <EyeOffIcon className="h-4 w-4 text-[#8a8a8a]" />
                      <span className="flex-1">{t("blacklisted")}</span>
                      {isHidden && (
                        <CheckIcon className="h-3.5 w-3.5 text-accent" />
                      )}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-6">
          <button
            type="button"
            onClick={openCoverEditor}
            aria-label={t("changeCover")}
            className="group/cover relative h-36 w-36 shrink-0 self-start overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/10 transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] hover:ring-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-[180px] sm:w-[180px]"
          >
            {cover ? (
              <img
                src={cover}
                alt={t("coverOf", { name: playlist.name })}
                className="h-full w-full object-cover transition-transform duration-500 group-hover/cover:scale-105"
              />
            ) : (
              <span
                className="relative flex h-full w-full flex-col items-center justify-center gap-2 overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${withAlpha(accent, 0.95)} 0%, ${withAlpha(accent, 0.35)} 42%, #121212 100%)`,
                }}
              >
                <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full border border-white/10" />
                <span className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full border border-white/10" />
                <NoteIcon className="relative h-14 w-14 text-white/85 drop-shadow-lg" />
                <span className="relative text-[9px] font-semibold uppercase tracking-[0.28em] text-white/50">
                  Sonora
                </span>
              </span>
            )}

            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-hover/cover:opacity-100">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-inset ring-white/25">
                <CameraIcon className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-semibold text-white">
                {t("changeCover")}
              </span>
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <span className="inline-flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-white/80">
              <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_var(--accent-color)]" />
              {kind === "album" ? t("album") : t("playlist")}
              {isHidden && (
                <span
                  title={t("playlistBlacklisted")}
                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold normal-case tracking-normal text-white/70 ring-1 ring-inset ring-white/10"
                >
                  <EyeOffIcon className="h-3 w-3" />
                  {t("blacklisted")}
                </span>
              )}
            </span>

            <h1 className="mt-2 line-clamp-2 break-words text-4xl font-black leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
              {playlist.name}
            </h1>

            {description && (
              <p className="mt-3 line-clamp-2 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-white/65">
                {description}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs font-medium text-white/55">
              <span>
                {formatTrackCount(language, tracks.length)}
              </span>
              <span className="text-white/25">•</span>
              <span>{formatTotalDuration(language, totalMs)}</span>

              {isPlaying && (
                <>
                  <span className="text-white/25">•</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent ring-1 ring-inset ring-accent/20">
                    <EqualizerBars className="text-accent" />
                    {t("onAir")}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onPlay}
              disabled={tracks.length === 0}
              className="group/play mt-5 inline-flex items-center gap-3 rounded-full bg-accent py-2 pl-2 pr-6 text-sm font-bold text-accent-foreground sonora-accent-glow transition-all duration-300 hover:scale-[1.04] hover:brightness-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121212] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:scale-100"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-accent transition-transform duration-300 group-hover/play:scale-110">
                {isPlaying ? (
                  <PauseIcon className="h-3.5 w-3.5" />
                ) : (
                  <PlayIcon className="h-4 w-4 translate-x-[1px]" />
                )}
              </span>
              {isPlaying ? t("pause") : t("play")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
