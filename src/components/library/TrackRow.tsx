import { useEffect, useRef, useState } from "react";
import type { Track, Playlist } from "../../types/music";
import { api, assetUrl } from "../../services/api";
import { formatDuration } from "../../utils/format";
import { usePlayer } from "../../hooks/usePlayer";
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

  const openPlaylists = async () => {
    if (menu === "playlist") { setMenu(null); return; }
    try { setPlaylists(await api.listPlaylists()); } catch { setPlaylists([]); }
    setMenu("playlist");
  };

  const toggleTrackMenu = () => {
    setMenu((current) => (current === "track" ? null : "track"));
  };

  const addTo = async (pid: number) => {
    try { await api.addTrackToPlaylist(pid, track.id); } catch { /* ignore */ }
    setMenu(null);
  };

  return (
    <div className={`group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors ${isActive ? "bg-[#1DB954]/15" : "hover:bg-[#2a2a2a]"}`}>
      {ordinal != null && (
        <span
          className={`w-6 shrink-0 text-right text-xs tabular-nums ${
            isActive ? "text-[#1DB954]" : "text-[#6f6f6f]"
          }`}
        >
          {ordinal}
        </span>
      )}
      <button onClick={onPlay} className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-[#242424]">
        {cover
          ? <img src={cover} alt="" className="h-full w-full object-cover" />
          : <span className="text-lg text-[#B3B3B3]">♪</span>}
      </button>
      <button onClick={onPlay} className="min-w-0 flex-1 text-left">
        <div className="flex min-w-0 items-center gap-2">
          <div className={`truncate text-sm font-medium ${isActive ? "text-[#1DB954]" : isHidden ? "text-white/60" : "text-white"}`}>{track.title}</div>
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
              className={`shrink-0 ${isPlaying ? "text-[#1DB954]" : "text-[#1DB954]/40"}`}
            />
          )}
        </div>
        <div className="truncate text-xs text-[#B3B3B3]">{track.artist ?? t("unknownArtist")}</div>
      </button>

      {showReorder && (
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            aria-label={t("moveUpAria")}
            title={t("moveUpAria")}
            className="flex h-6 w-6 items-center justify-center rounded text-xs text-[#B3B3B3] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#B3B3B3]"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            aria-label={t("moveDownAria")}
            title={t("moveDownAria")}
            className="flex h-6 w-6 items-center justify-center rounded text-xs text-[#B3B3B3] transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-[#B3B3B3]"
          >
            ↓
          </button>
        </div>
      )}

      <span className="hidden text-xs tabular-nums text-[#B3B3B3] sm:inline">{formatDuration(track.duration_ms)}</span>

      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={t("editTags")}
          title={t("editTags")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#B3B3B3] opacity-60 transition-all duration-200 hover:bg-white/10 hover:text-white focus-visible:opacity-100 focus-visible:outline-none sm:opacity-0 sm:group-hover:opacity-100"
        >
          <PencilIcon className="h-3.5 w-3.5" />
        </button>
      )}

      <button onClick={onToggleLike} aria-label={t("likeAria")} className={`px-1 text-lg leading-none transition-transform hover:scale-125 ${isLiked ? "text-[#1DB954]" : "text-[#B3B3B3]"}`}>
        {isLiked ? "♥" : "♡"}
      </button>

      <div ref={actionsRef} className="flex shrink-0 items-center gap-0.5">
        <div className="relative">
          <button
            type="button"
            onClick={openPlaylists}
            aria-label={t("addToPlaylist")}
            aria-haspopup="menu"
            aria-expanded={menu === "playlist"}
            className="px-1 text-lg leading-none text-[#B3B3B3] transition-transform hover:scale-125 hover:text-white"
          >
            +
          </button>
          {menu === "playlist" && (
            <div role="menu" className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-md border border-[#333] bg-[#1e1e1e] shadow-xl">
              <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-[#B3B3B3]">{t("addToPlaylist")}</div>
              {playlists.length === 0 && <div className="px-2 py-1 text-xs text-[#B3B3B3]">{t("noPlaylists")}</div>}
              {playlists.map((p) => (
                <button key={p.id} onClick={() => addTo(p.id)} className="block w-full truncate px-2 py-1.5 text-left text-xs text-white hover:bg-[#2a2a2a]">
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {onToggleHidden && (
          <div className="relative">
            <button
              type="button"
              onClick={toggleTrackMenu}
              aria-label={t("trackActions")}
              title={t("more")}
              aria-haspopup="menu"
              aria-expanded={menu === "track"}
              className={`flex h-6 w-6 items-center justify-center rounded text-[#B3B3B3] transition-all duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${menu === "track" ? "bg-white/10 text-white" : "opacity-60 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"}`}
            >
              <MoreIcon className="h-3.5 w-3.5" />
            </button>
            {menu === "track" && (
              <div
                role="menu"
                aria-label={t("trackActions")}
                className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-lg border border-[#333] bg-[#1e1e1e] p-1 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleHidden();
                    setMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-xs text-white transition-colors hover:bg-[#2a2a2a]"
                >
                  <EyeOffIcon className="h-3.5 w-3.5 shrink-0 text-[#B3B3B3]" />
                  {isHidden ? t("removeFromBlacklist") : t("addToBlacklist")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
