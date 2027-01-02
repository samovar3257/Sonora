import { useEffect, useRef, useState } from "react";
import {
  Globe,
  Heart,
  ListMusic,
  Menu,
  Music,
  Settings,
  X,
} from "lucide-react";
import { Backdrop } from "../common/Backdrop";
import { OnlineBadge } from "../common/OnlineBadge";
import { SettingsModal } from "../common/SettingsModal";
import { OnlinePanel } from "../online/OnlinePanel";
import type { Playlist, PlaylistMetaUpdate, Track } from "../../types/music";
import { usePlayer } from "../../hooks/usePlayer";
import { useTheme } from "../../contexts/ThemeContext";
import { assetUrl } from "../../services/api";
import { formatDuration } from "../../utils/format";
import { TrackList } from "../library/TrackList";
import { PlaylistManager } from "../library/PlaylistManager";
import { PlaylistHeader } from "../library/PlaylistHeader";
import { EditPlaylistModal } from "../library/EditPlaylistModal";
import type { View } from "../desktop/DesktopLayout";
import { useI18n } from "../../i18n/I18nContext";
import { formatTracksInList } from "../../i18n/translations";

interface Props {
  tracks: Track[];
  playlists: Playlist[];
  view: View;
  setView: (v: View) => void;
  likedIds: Set<number>;
  onToggleLike: (t: Track) => void;
  onScanResult: () => void;
  libraryCount: number;
  onUpdatePlaylist: (payload: PlaylistMetaUpdate) => void | Promise<void>;
}

export function MobileLayout({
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
  const { t, language } = useI18n();
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    currentTime,
    duration,
  } = usePlayer();
  const { setDynamicCoverSource } = useTheme();
  const [query, setQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [playerOpen, setPlayerOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const [showPlaylists, setShowPlaylists] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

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

  const cover = currentTrack ? assetUrl(currentTrack.cover_path) : null;

  const selectPlaylist = (id: number) => {
    setView({ kind: "playlist", id });
    setShowPlaylists(false);
  };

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

  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;

  const closeDrawer = () => setDrawerOpen(false);

  const goAllTracks = () => {
    setShowPlaylists(false);
    setView({ kind: "all" });
    closeDrawer();
  };

  const goLiked = () => {
    setShowPlaylists(false);
    setView({ kind: "liked" });
    closeDrawer();
  };

  const goOnline = () => {
    setShowPlaylists(false);
    setView({ kind: "online" });
    closeDrawer();
  };

  const openPlaylists = () => {
    const first = view.kind === "playlist" ? view.id : playlists[0]?.id;
    setShowPlaylists(true);
    setView({ kind: "playlist", id: first ?? 0 });
    closeDrawer();
  };

  const selectDrawerPlaylist = (id: number) => {
    selectPlaylist(id);
    closeDrawer();
  };

  const openSettings = () => {
    setSettingsOpen(true);
    closeDrawer();
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    if (startX == null) return;
    const endX = event.changedTouches[0]?.clientX ?? startX;
    const dx = endX - startX;
    if (startX <= 35 && dx > 60) setDrawerOpen(true);
    else if (drawerOpen && dx < -60) setDrawerOpen(false);
  };

  return (
    <div
      className="flex h-screen flex-col bg-[#121212] text-white"
      style={{
        paddingTop: "env(safe-area-inset-top)",
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-[#282828] bg-[#181818] px-3">
        <button
          type="button"
          onClick={() => setDrawerOpen((open) => !open)}
          aria-label={t("menu")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/10"
        >
          <Menu className="h-6 w-6" aria-hidden="true" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-base font-bold">
          {heading}
        </h1>
      </div>

      {/* Main area */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Backdrop />
        <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {view.kind === "online" ? (
              <div>
                <div className="mb-3 px-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-accent">
                    {t("onlineEyebrow")}
                  </p>
                  <h1 className="mt-1 truncate text-2xl font-black tracking-tight">
                    {t("onlineTitle")}
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-[#B3B3B3]">
                    {t("onlineSubtitle")}
                  </p>
                </div>
                <OnlinePanel onScanResult={onScanResult} />
              </div>
            ) : view.kind === "playlist" && showPlaylists ? (
              <PlaylistManager
                playlists={playlists}
                activeId={view.id}
                onSelect={selectPlaylist}
              />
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
                    className="mb-4"
                  />
                ) : (
                  <div className="mb-3 px-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-accent">
                      {view.kind === "liked" ? t("collection") : t("library")}
                    </p>
                    <h1 className="mt-1 truncate text-2xl font-black tracking-tight">
                      {heading}
                    </h1>
                    <p className="mt-1 text-xs text-[#B3B3B3]">
                      {formatTracksInList(language, tracks.length)}
                    </p>
                  </div>
                )}

                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("searchPlaceholder")}
                  className="w-full rounded-full border border-white/10 bg-[#242424]/85 px-3.5 py-2 text-sm text-white outline-none transition-all duration-300 placeholder:text-[#717171] focus:border-accent/60 focus:ring-2 focus:ring-accent/15"
                />

                <div className="mt-3">
                  <TrackList
                    tracks={filtered}
                    likedIds={likedIds}
                    onToggleLike={onToggleLike}
                    playlistId={
                      view.kind === "playlist" && !query.trim()
                        ? view.id
                        : null
                    }
                    contextPlaylistId={view.kind === "playlist" ? view.id : null}
                    onTracksChanged={onScanResult}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Compact mini-player */}
      <div
        className="relative z-20 shrink-0 border-t border-[#282828] bg-[#181818]"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom), 48px)" }}
      >
        <button
          type="button"
          onClick={() => setPlayerOpen(true)}
          className="flex h-14 w-full items-center gap-3 px-3 text-left"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded bg-[#242424]">
            {cover ? (
              <img src={cover} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-base text-[#B3B3B3]">♪</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-medium">
                {currentTrack?.title ?? t("trackNotSelected")}
              </span>
              {currentTrack?.is_online && <OnlineBadge />}
            </div>
            <div className="truncate text-xs text-[#B3B3B3]">
              {currentTrack?.artist ?? ""}
            </div>
          </div>
          <span className="text-base text-accent">
            {isPlaying ? "❚❚" : "▶"}
          </span>
        </button>
        <div className="absolute top-0 left-0 h-0.5 w-full bg-[#2c2c2c]">
          <div
            className="h-full bg-accent transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Left drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-zinc-950/95 backdrop-blur-md transition-transform duration-300 ease-out ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{
          paddingTop: "max(env(safe-area-inset-top), 16px)",
          paddingBottom: "max(env(safe-area-inset-bottom), 16px)",
        }}
        aria-hidden={!drawerOpen}
      >
        <div className="flex items-center justify-between px-4 pb-2">
          <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#B3B3B3]">
            Sonora
          </span>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label={t("close")}
            className="flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-2">
          <button
            type="button"
            onClick={goAllTracks}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition hover:bg-white/5 ${
              view.kind === "all" && !showPlaylists ? "bg-accent/10 text-accent" : ""
            }`}
            aria-current={view.kind === "all" && !showPlaylists ? "page" : undefined}
          >
            <Music className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>{t("allTracks")}</span>
          </button>
          <button
            type="button"
            onClick={goLiked}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition hover:bg-white/5 ${
              view.kind === "liked" ? "bg-accent/10 text-accent" : ""
            }`}
            aria-current={view.kind === "liked" ? "page" : undefined}
          >
            <Heart className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>{t("likedSongs")}</span>
          </button>
          <button
            type="button"
            onClick={goOnline}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition hover:bg-white/5 ${
              view.kind === "online" ? "bg-accent/10 text-accent" : ""
            }`}
            aria-current={view.kind === "online" ? "page" : undefined}
          >
            <Globe className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>{t("onlineNav")}</span>
          </button>
          <button
            type="button"
            onClick={openPlaylists}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition hover:bg-white/5 ${
              view.kind === "playlist" ? "bg-accent/10 text-accent" : ""
            }`}
            aria-current={view.kind === "playlist" ? "page" : undefined}
          >
            <ListMusic className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>{t("playlists")}</span>
          </button>
          {playlists.length > 0 && (
            <div className="ml-6 mt-1 border-l border-white/10 pl-2">
              {playlists.map((playlist) => (
                <button
                  key={playlist.id}
                  type="button"
                  onClick={() => selectDrawerPlaylist(playlist.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-white/5 ${
                    view.kind === "playlist" && view.id === playlist.id
                      ? "text-accent"
                      : "text-[#c9c9c9]"
                  }`}
                >
                  <ListMusic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{playlist.name}</span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={openSettings}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium transition hover:bg-white/5"
          >
            <Settings className="h-5 w-5 text-accent" aria-hidden="true" />
            <span>{t("settings")}</span>
          </button>
        </nav>
      </aside>

      {/* Fullscreen player */}
      {playerOpen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-[#101010]"
          style={{
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "max(env(safe-area-inset-bottom), 48px)",
          }}
        >
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#B3B3B3]">
              {heading}
            </span>
            <button
              type="button"
              onClick={() => setPlayerOpen(false)}
              aria-label={t("close")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6">
            <div className="flex aspect-square w-full max-w-[320px] items-center justify-center overflow-hidden rounded-2xl bg-[#242424] shadow-2xl">
              {cover ? (
                <img src={cover} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-6xl text-[#B3B3B3]">♪</span>
              )}
            </div>
            <div className="w-full text-center">
              <div className="flex min-w-0 items-center justify-center gap-2">
                <span className="truncate text-xl font-bold">
                  {currentTrack?.title ?? t("trackNotSelected")}
                </span>
                {currentTrack?.is_online && <OnlineBadge />}
              </div>
              <div className="mt-1 truncate text-sm text-[#B3B3B3]">
                {currentTrack?.artist ?? ""}
              </div>
            </div>
            <div className="w-full">
              <SeekMini />
            </div>
          </div>
        </div>
      )}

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

function SeekMini() {
  const { t } = useI18n();
  const { currentTime, duration, seek, togglePlay, isPlaying, next, prev } =
    usePlayer();
  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex items-center gap-3">
      <button onClick={prev} aria-label={t("prevTrack")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-[#B3B3B3]">
        ⏮
      </button>
      <button
        onClick={togglePlay}
        aria-label={t("playPauseAria")}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground sonora-accent-glow-sm transition-all active:scale-95"
      >
        {isPlaying ? "❚❚" : "▶"}
      </button>
      <button onClick={next} aria-label={t("nextTrack")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-[#B3B3B3]">
        ⏭
      </button>
      <input
        type="range"
        min={0}
        max={Math.max(duration, 0.001)}
        step={0.1}
        value={currentTime}
        onChange={(event) => seek(parseFloat(event.target.value))}
        className="h-1 flex-1 cursor-pointer accent-[var(--accent-color)]"
        style={{
          background: `linear-gradient(to right, var(--accent-color) ${pct}%, #3a3a3a ${pct}%)`,
        }}
      />
      <span className="w-14 text-right text-xs tabular-nums text-[#B3B3B3]">
        {formatDuration(currentTime * 1000)} / {formatDuration(duration * 1000)}
      </span>
    </div>
  );
}
