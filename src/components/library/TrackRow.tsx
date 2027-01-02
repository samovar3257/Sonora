import { useEffect, useRef, useState } from "react";
import type { Track, Playlist } from "../../types/music";
import { api, assetUrl } from "../../services/api";
import { formatDuration } from "../../utils/format";
import { usePlayer } from "../../hooks/usePlayer";
import { useIsMobile } from "../../hooks/useIsMobile";
import { useTheme } from "../../contexts/ThemeContext";
import { EqualizerBars } from "../common/EqualizerBars";
import { EyeOffIcon, MoreIcon, PencilIcon } from "../common/icons";
import { useI18n } from "../../i18n/I18nContext";

interface Props {
  track: Track;
  /** Порядковый номер в текущем списке (1-based). */
  ordinal?: number;
  isActive: boolean;
  isLiked: boolean;
  /** Находится ли трек в локальном чёрном списке. */
  isHidden?: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
  onToggleHidden?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onEdit?: () => void;
}

type RowMenu = "playlist" | "track" | null;

export function TrackRow({
  track,
  ordinal,
  isActive,
  isLiked,
  isHidden = false,
  onPlay,
  onToggleLike,
  onToggleHidden,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  onEdit,
}: Props) {
  const { t } = useI18n();
  const { isPlaying } = usePlayer();
  const { trackDensity, showTrackCovers } = useTheme();
  const isMobile = useIsMobile();
  const compact = trackDensity === "compact";
  const [menu, setMenu] = useState<RowMenu>(null);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  const cover = assetUrl(track.cover_path);
  const showReorder = Boolean(onMoveUp || onMoveDown);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!actionsRef.current?.contains(event.target as Node)) {
        setMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menu]);

  const loadPlaylists = async () => {
    try { setPlaylists(await api.listPlaylists()); } catch { setPlaylists([]); }
  };

  const openPlaylists = async () => {
    if (menu === "playlist") { setMenu(null); return; }
    await loadPlaylists();
    setMenu("playlist");
  };

  const toggleTrackMenu = async () => {
    if (menu === "track") { setMenu(null); return; }
    // На мобильных меню трека содержит и выбор плейлиста.
    if (isMobile) await loadPlaylists();
    setMenu("track");
  };

  const addTo = async (pid: number) => {
    try { await api.addTrackToPlaylist(pid, track.id); } catch { /* ignore */ }
    setMenu(null);
  };

  const rowSpacing = compact
    ? "gap-1.5 px-1.5 py-1 md:gap-2 md:px-2"
    : "gap-2 px-1.5 py-2 md:gap-3 md:px-2";
  const ordinalWidth = compact ? "w-5 text-[11px]" : "w-6 text-xs";
  const coverSize = compact ? "h-9 w-9 md:h-8 md:w-8" : "h-11 w-11 md:h-10 md:w-10";
  const titleSize = compact ? "text-[13px] md:text-xs" : "text-sm";
  const artistSize = compact ? "text-[11px]" : "text-xs";
  const titleButtonSize = compact ? "min-h-11 md:min-h-7" : "min-h-11";

  return (
    <div className={`group flex items-center rounded-lg transition-colors ${rowSpacing} ${isActive ? "bg-accent/15" : "hover:bg-[#2a2a2a]"}`}>
      {ordinal != null && (
        <span
          className={`shrink-0 text-right tabular-nums ${ordinalWidth} ${
            isActive ? "text-accent" : "text-[#6f6f6f]"
          }`}
        >
          {ordinal}
        </span>
      )}
      {showTrackCovers && (
        <button
          type="button"
          onClick={onPlay}
          aria-label={t("play")}
          className={`flex shrink-0 items-center justify-center overflow-hidden rounded bg-[#242424] ${coverSize}`}
        >
          {cover
            ? <img src={cover} alt="" className="h-full w-full object-cover" />
            : <span className={`${compact ? "text-base" : "text-lg"} text-[#B3B3B3]`}>♪</span>}
        </button>
      )}
      <button onClick={onPlay} className={`flex min-w-0 flex-1 flex-col justify-center text-left ${titleButtonSize}`}>
        <div className="flex min-w-0 items-center gap-2">
          <div className={`truncate font-medium ${titleSize} ${isActive ? "text-accent" : isHidden ? "text-white/60" : "text-white"}`}>{track.title}</div>
          {isHidden && (
            <span
              title={t("blacklisted")}
              aria-label={t("blacklisted")}
              className="shrink-0 text-[#8a8a8a]"
            >
              <EyeOffIcon className="h-3.5 w-3.5" />
            </span>
          )}
          {isActive && (
            <EqualizerBars
              paused={!isPlaying}
              className={`shrink-0 ${isPlaying ? "text-accent" : "text-accent/40"}`}
            />
          )}
        </div>
        <div className={`truncate ${artistSize} text-[#B3B3B3]`}>{track.artist ?? t("unknownArtist")}</div>
      </button>

      {/* На мобильных действия спрятаны в меню «⋯», чтобы кнопки были не меньше 44×44 px */}
      {showReorder && (
        <div className="hidden shrink-0 items-center gap-0.5 md:flex">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            aria-label={t("moveUpAria")}
            title={t("moveUpAria")}
            className="flex h-11 w-11 items-center justify-center rounded text-xs text-[#B3B3B3] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#B3B3B3] md:h-6 md:w-6"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            aria-label={t("moveDownAria")}
            title={t("moveDownAria")}
            className="flex h-11 w-11 items-center justify-center rounded text-xs text-[#B3B3B3] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#B3B3B3] md:h-6 md:w-6"
          >
            ↓
          </button>
        </div>
      )}

      <span className={`hidden tabular-nums text-[#B3B3B3] sm:inline ${compact ? "text-[11px]" : "text-xs"}`}>{formatDuration(track.duration_ms)}</span>

      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={t("editTags")}
          title={t("editTags")}
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded text-[#B3B3B3] opacity-60 transition-all duration-200 hover:bg-white/10 hover:text-white focus-visible:opacity-100 focus-visible:outline-none sm:opacity-0 sm:group-hover:opacity-100 md:flex md:h-6 md:w-6"
        >
          <PencilIcon className="h-3.5 w-3.5" />
        </button>
      )}

      <button onClick={onToggleLike} aria-label={t("likeAria")} className={`flex h-11 w-11 shrink-0 items-center justify-center text-lg leading-none transition-transform hover:scale-125 md:h-6 md:w-6 md:px-1 ${isLiked ? "text-accent" : "text-[#B3B3B3]"}`}>
        {isLiked ? "♥" : "♡"}
      </button>

      <div ref={actionsRef} className="flex shrink-0 items-center gap-0.5">
        <div className="relative hidden shrink-0 md:block">
          <button
            type="button"
            onClick={openPlaylists}
            aria-label={t("addToPlaylist")}
            aria-haspopup="menu"
            aria-expanded={menu === "playlist"}
            className="flex h-11 w-11 items-center justify-center text-lg leading-none text-[#B3B3B3] transition-transform hover:scale-125 hover:text-white md:h-6 md:w-6 md:px-1"
          >
            +
          </button>
          {menu === "playlist" && (
            <div role="menu" className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-md border border-[#333] bg-[#1e1e1e] shadow-xl">
              <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-[#B3B3B3]">{t("addToPlaylist")}</div>
              {playlists.length === 0 && <div className="px-2 py-1 text-xs text-[#B3B3B3]">{t("noPlaylists")}</div>}
              {playlists.map((p) => (
                <button key={p.id} onClick={() => addTo(p.id)} className="block min-h-11 w-full truncate px-2 py-1.5 text-left text-xs text-white hover:bg-[#2a2a2a] md:min-h-0">
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {(onToggleHidden || isMobile) && (
          <div className="relative">
            <button
              type="button"
              onClick={toggleTrackMenu}
              aria-label={t("trackActions")}
              title={t("more")}
              aria-haspopup="menu"
              aria-expanded={menu === "track"}
              className={`flex h-11 w-11 items-center justify-center rounded text-[#B3B3B3] transition-all duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 md:h-6 md:w-6 ${menu === "track" ? "bg-white/10 text-white" : "opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"}`}
            >
              <MoreIcon className="h-3.5 w-3.5" />
            </button>
            {menu === "track" && (
              <div
                role="menu"
                aria-label={t("trackActions")}
                className="absolute right-0 z-20 mt-1 max-h-[70vh] w-60 overflow-y-auto rounded-lg border border-[#333] bg-[#1e1e1e] p-1 shadow-xl"
              >
                {isMobile && (
                  <>
                    <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#8a8a8a]">
                      {t("addToPlaylist")}
                    </div>
                    {playlists.length === 0 ? (
                      <div className="px-2.5 py-2 text-xs text-[#B3B3B3]">{t("noPlaylists")}</div>
                    ) : (
                      playlists.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          role="menuitem"
                          onClick={() => void addTo(p.id)}
                          className="flex min-h-11 w-full items-center rounded px-2.5 text-left text-xs text-white transition-colors hover:bg-[#2a2a2a]"
                        >
                          <span className="truncate">{p.name}</span>
                        </button>
                      ))
                    )}
                    {(onEdit || showReorder || onToggleHidden) && (
                      <div className="my-1 h-px bg-white/10" />
                    )}
                  </>
                )}

                {isMobile && showReorder && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!canMoveUp}
                      onClick={() => {
                        onMoveUp?.();
                        setMenu(null);
                      }}
                      className="flex min-h-11 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-white transition-colors hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <span className="w-4 shrink-0 text-center text-[#B3B3B3]">↑</span>
                      {t("moveUpAria")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!canMoveDown}
                      onClick={() => {
                        onMoveDown?.();
                        setMenu(null);
                      }}
                      className="flex min-h-11 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-white transition-colors hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                      <span className="w-4 shrink-0 text-center text-[#B3B3B3]">↓</span>
                      {t("moveDownAria")}
                    </button>
                  </>
                )}

                {isMobile && onEdit && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenu(null);
                      onEdit();
                    }}
                    className="flex min-h-11 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-white transition-colors hover:bg-[#2a2a2a]"
                  >
                    <PencilIcon className="h-3.5 w-3.5 shrink-0 text-[#B3B3B3]" />
                    {t("editTags")}
                  </button>
                )}

                {onToggleHidden && !isMobile && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onToggleHidden();
                      setMenu(null);
                    }}
                    className="flex min-h-11 w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs text-white transition-colors hover:bg-[#2a2a2a] md:min-h-0 md:py-2"
                  >
                    <EyeOffIcon className="h-3.5 w-3.5 shrink-0 text-[#B3B3B3]" />
                    {isHidden ? t("removeFromBlacklist") : t("addToBlacklist")}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
