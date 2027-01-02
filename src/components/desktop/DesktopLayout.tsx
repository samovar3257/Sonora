import { useEffect, useState, type ReactNode } from "react";
import { Globe } from "lucide-react";
import type { Playlist, PlaylistMetaUpdate, Track } from "../../types/music";
import { PlaylistManager } from "../library/PlaylistManager";
import { TrackList } from "../library/TrackList";
import { PlaylistHeader } from "../library/PlaylistHeader";
import { EditPlaylistModal } from "../library/EditPlaylistModal";
import { OnlinePanel } from "../online/OnlinePanel";
import { PlayerBar } from "./PlayerBar";
import { Backdrop } from "../common/Backdrop";
import { SidebarLogo } from "../common/SidebarLogo";
import { SettingsModal } from "../common/SettingsModal";
import {
  ChevronRightIcon,
  GearIcon,
  HeartIcon,
  HomeIcon,
  SearchIcon,
} from "../common/icons";
import { usePlayer } from "../../hooks/usePlayer";
import { useTheme } from "../../contexts/ThemeContext";
import { useI18n } from "../../i18n/I18nContext";
import { formatTracksInList } from "../../i18n/translations";

export type View =
  | { kind: "all" }
  | { kind: "liked" }
  | { kind: "playlist"; id: number }
  | { kind: "online" };

interface Props {
  tracks: Track[];
  playlists: Playlist[];
  view: View;
  setView: (v: View) => void;
  likedIds: Set<number>;
  onToggleLike: (t: Track) => void;
  onScanResult: () => void;
  /** Общее число треков во всей медиатеке (для статистики в настройках). */
  libraryCount: number;
  /** Сохраняет название, описание и обложку плейлиста. */
  onUpdatePlaylist: (payload: PlaylistMetaUpdate) => void | Promise<void>;
}

export function DesktopLayout({
  tracks,
  playlists,
  view,
  setView,
  likedIds,
  onToggleLike,
  onScanResult,
  libraryCount,
  onUpdatePlaylist,
}: Props) {
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const { t, language } = useI18n();
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();
  const { setDynamicCoverSource } = useTheme();

  const filtered = tracks.filter((track) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      track.title.toLowerCase().includes(q) ||
      (track.artist ?? "").toLowerCase().includes(q)
    );
  });

  const activePlaylist =
    view.kind === "playlist"
      ? playlists.find((playlist) => playlist.id === view.id) ?? null
      : null;

  // Приоритет обложки для динамического цвета: обложка открытого плейлиста
  // (даже на паузе и без выбранного трека) → обложка текущего трека.
  const dynamicCoverPath =
    view.kind === "playlist"
      ? activePlaylist?.cover_path ?? tracks[0]?.cover_path ?? null
      : currentTrack?.cover_path ?? null;

  useEffect(() => {
    setDynamicCoverSource(dynamicCoverPath);
  }, [dynamicCoverPath, setDynamicCoverSource]);

  const heading =
    view.kind === "liked"
      ? t("likedSongs")
      : view.kind === "playlist"
        ? activePlaylist?.name ?? t("playlist")
        : view.kind === "online"
          ? t("onlineNav")
          : t("allTracks");

  const editingPlaylist =
    editingId != null
      ? playlists.find((playlist) => playlist.id === editingId) ?? null
      : null;

  const editingCoverFallback = editingPlaylist
    ? (editingPlaylist.cover_track_id != null
        ? tracks.find((track) => track.id === editingPlaylist.cover_track_id)
            ?.cover_path
        : null) ??
      tracks.find((track) => Boolean(track.cover_path))?.cover_path ??
      null
    : null;

  const isThisPlaylistPlaying =
    isPlaying &&
    currentTrack != null &&
    tracks.some((track) => track.id === currentTrack.id);

  const handlePlayPlaylist = () => {
    if (isThisPlaylistPlaying) {
      togglePlay();
      return;
    }
    if (tracks[0]) playTrack(tracks[0], tracks, activePlaylist?.id ?? null);
  };

  const handleSavePlaylist = async (payload: PlaylistMetaUpdate) => {
    await onUpdatePlaylist(payload);
    setEditingId(null);
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#121212] text-white">
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-64 shrink-0 flex-col gap-3 overflow-y-auto border-r border-white/[0.04] bg-[#181818] p-3">
          <div className="px-1 py-2">
            <SidebarLogo onClick={() => setView({ kind: "all" })} />
          </div>

          <div className="h-px bg-white/[0.05]" />

          <nav className="flex flex-col gap-1">
            <NavButton
              active={view.kind === "all"}
              onClick={() => setView({ kind: "all" })}
              icon={<HomeIcon className="h-4 w-4" />}
              label={t("allTracks")}
            />
            <NavButton
              active={view.kind === "liked"}
              onClick={() => setView({ kind: "liked" })}
              icon={<HeartIcon className="h-4 w-4" />}
              label={t("likedSongs")}
            />
            <NavButton
              active={view.kind === "online"}
              onClick={() => setView({ kind: "online" })}
              icon={<Globe className="h-4 w-4" />}
              label={t("onlineNav")}
            />
          </nav>

          <div className="mt-1 flex min-h-0 flex-1 flex-col border-t border-white/[0.05] pt-3">
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#717171]">
                {t("playlists")}
              </span>
              <span className="text-[10px] tabular-nums text-[#4f4f4f]">
                {playlists.length}
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <PlaylistManager
                playlists={playlists}
                activeId={view.kind === "playlist" ? view.id : null}
                onSelect={(id) => setView({ kind: "playlist", id })}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="group mt-auto flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5 text-left text-sm font-semibold text-[#B3B3B3] transition-all duration-300 hover:border-accent/35 hover:bg-accent/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <span className="text-[#8a8a8a] transition-all duration-300 group-hover:rotate-45 group-hover:text-accent">
              <GearIcon className="h-4 w-4" />
            </span>
            {t("settings")}
            <span className="ml-auto text-[#4f4f4f] transition-colors duration-300 group-hover:text-accent/70">
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </span>
          </button>
        </aside>

        <main className="relative flex min-w-0 w-full flex-1 flex-col overflow-y-auto">
          <Backdrop />

          <div className="relative z-10 flex min-h-0 flex-1 flex-col px-6 pb-8 pt-6">
            {view.kind === "online" ? (
              <>
                <div className="px-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">
                    {t("onlineEyebrow")}
                  </p>
                  <h1 className="mt-1.5 text-4xl font-black tracking-tight text-white">
                    {t("onlineTitle")}
                  </h1>
                  <p className="mt-2 max-w-xl text-sm text-[#B3B3B3]">
                    {t("onlineSubtitle")}
                  </p>
                </div>
                <div className="mt-5">
                  <OnlinePanel onScanResult={onScanResult} />
                </div>
              </>
            ) : (
              <>
                {activePlaylist ? (
                  <PlaylistHeader
                    playlist={activePlaylist}
                    tracks={tracks}
                    isPlaying={isThisPlaylistPlaying}
                    onPlay={handlePlayPlaylist}
                    onEdit={() => setEditingId(activePlaylist.id)}
                    onChangeCover={() => setEditingId(activePlaylist.id)}
                  />
                ) : (
                  <div className="px-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">
                      {view.kind === "liked" ? t("collection") : t("library")}
                    </p>
                    <h1 className="mt-1.5 text-4xl font-black tracking-tight text-white">
                      {heading}
                    </h1>
                    <p className="mt-2 text-sm text-[#B3B3B3]">
                      {formatTracksInList(language, tracks.length)}
                    </p>
                  </div>
                )}

                <div className="mt-5 flex items-center gap-3">
                  <div className="relative w-full max-w-md">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#717171]">
                      <SearchIcon className="h-4 w-4" />
                    </span>
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={t("searchPlaceholder")}
                      className="w-full rounded-full border border-white/10 bg-[#242424]/80 py-2.5 pl-10 pr-4 text-sm text-white outline-none backdrop-blur-sm transition-all duration-300 placeholder:text-[#717171] focus:border-accent/60 focus:bg-[#242424] focus:ring-2 focus:ring-accent/15"
                    />
                  </div>
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#B3B3B3] transition-colors duration-300 hover:bg-white/5 hover:text-white"
                    >
                      {t("clearSearch")}
                    </button>
                  )}
                </div>

                <div className="mt-5">
                  <TrackList
                    tracks={filtered}
                    likedIds={likedIds}
                    onToggleLike={onToggleLike}
                    playlistId={
                      view.kind === "playlist" && !query.trim() ? view.id : null
                    }
                    contextPlaylistId={view.kind === "playlist" ? view.id : null}
                    onTracksChanged={onScanResult}
                  />
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      <PlayerBar />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        trackCount={libraryCount}
        onScanResult={onScanResult}
      />

      <EditPlaylistModal
        open={editingId !== null && editingPlaylist !== null}
        playlist={editingPlaylist}
        fallbackCoverPath={editingCoverFallback}
        onClose={() => setEditingId(null)}
        onSave={handleSavePlaylist}
      />
    </div>
  );
}

function NavButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-all duration-300 ${
        active
          ? "bg-white/[0.07] text-white shadow-[inset_2px_0_0_var(--accent-color)]"
          : "text-[#B3B3B3] hover:bg-white/[0.04] hover:text-white"
      }`}
    >
      <span
        className={`transition-colors duration-300 ${
          active ? "text-accent" : "text-[#8a8a8a] group-hover:text-white"
        }`}
      >
        {icon}
      </span>
      {label}
    </button>
  );
}

