import { useEffect, useState } from "react";
import { Backdrop } from "../common/Backdrop";
import { SettingsModal } from "../common/SettingsModal";
import type { Playlist, PlaylistMetaUpdate, Track } from "../../types/music";
import { usePlayer } from "../../hooks/usePlayer";
import { useTheme } from "../../contexts/ThemeContext";
import { assetUrl } from "../../services/api";
import { formatDuration } from "../../utils/format";
import { TrackList } from "../library/TrackList";
import { PlaylistManager } from "../library/PlaylistManager";
import { PlaylistHeader } from "../library/PlaylistHeader";
import { EditPlaylistModal } from "../library/EditPlaylistModal";
import { GearIcon } from "../common/icons";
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
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer();
  const { setDynamicCoverSource } = useTheme();
  const [seekOpen, setSeekOpen] = useState(false);
  const [query, setQuery] = useState("");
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

  const togglePlaylists = () => {
    if (view.kind === "playlist" && showPlaylists) {
      setShowPlaylists(false);
      return;
    }
    const first = view.kind === "playlist" ? view.id : playlists[0]?.id;
    setShowPlaylists(true);
    setView({ kind: "playlist", id: first ?? 0 });
  };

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

  return (
    <div className="flex h-screen flex-col bg-[#121212] text-white">
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-[#282828] bg-[#181818] px-3">
        <button
          type="button"
          onClick={() => setSeekOpen((open) => !open)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded bg-[#242424]">
            {cover ? (
              <img src={cover} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-base text-[#B3B3B3]">♪</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">
              {currentTrack?.title ?? t("trackNotSelected")}
            </div>
            <div className="truncate text-xs text-[#B3B3B3]">
              {currentTrack?.artist ?? ""}
            </div>
          </div>
          <span className="text-base text-[#B3B3B3]">
            {isPlaying ? "❚❚" : "▶"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          aria-label={t("settings")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#B3B3B3] transition-all duration-300 hover:rotate-45 hover:bg-white/10 hover:text-[#1DB954]"
        >
          <GearIcon className="h-4 w-4" />
        </button>
      </div>

      {seekOpen && (
        <div className="border-b border-[#282828] bg-[#181818] px-4 py-3">
          <SeekMini />
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Vertical quick switch */}
        <div className="flex w-12 shrink-0 flex-col items-center gap-2 border-r border-[#282828] bg-[#181818] py-3">
          <button
            type="button"
            onClick={() => setView({ kind: "all" })}
            aria-label={t("allTracks")}
            className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300 ${
              view.kind === "all"
                ? "bg-[#1DB954] text-black"
                : "text-[#B3B3B3] hover:bg-white/5 hover:text-white"
            }`}
          >
            1
          </button>
          <button
            type="button"
            onClick={() => setView({ kind: "liked" })}
            aria-label={t("likedSongs")}
            className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300 ${
              view.kind === "liked"
                ? "bg-[#1DB954] text-black"
                : "text-[#B3B3B3] hover:bg-white/5 hover:text-white"
            }`}
          >
            2
          </button>
          <button
            type="button"
            onClick={togglePlaylists}
            aria-label={t("playlists")}
            className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-all duration-300 ${
              view.kind === "playlist"
                ? "bg-[#1DB954] text-black"
                : "text-[#B3B3B3] hover:bg-white/5 hover:text-white"
            }`}
          >
            3
          </button>
        </div>

        {/* Main area */}
        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <Backdrop />
          <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {view.kind === "playlist" && showPlaylists ? (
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
                      <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#1DB954]">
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
                    className="w-full rounded-full border border-white/10 bg-[#242424]/85 px-3.5 py-2 text-sm text-white outline-none transition-all duration-300 placeholder:text-[#717171] focus:border-[#1DB954]/60 focus:ring-2 focus:ring-[#1DB954]/15"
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
      </div>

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
      <button onClick={prev} aria-label={t("prevTrack")} className="text-lg text-[#B3B3B3]">
        ⏮
      </button>
      <button
        onClick={togglePlay}
        aria-label={t("playPauseAria")}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black"
      >
        {isPlaying ? "❚❚" : "▶"}
      </button>
      <button onClick={next} aria-label={t("nextTrack")} className="text-lg text-[#B3B3B3]">
        ⏭
      </button>
      <input
        type="range"
        min={0}
        max={Math.max(duration, 0.001)}
        step={0.1}
        value={currentTime}
        onChange={(event) => seek(parseFloat(event.target.value))}
        className="h-1 flex-1 cursor-pointer accent-[#1DB954]"
        style={{
          background: `linear-gradient(to right, #1DB954 ${pct}%, #3a3a3a ${pct}%)`,
        }}
      />
      <span className="w-14 text-right text-xs tabular-nums text-[#B3B3B3]">
        {formatDuration(currentTime * 1000)} / {formatDuration(duration * 1000)}
      </span>
    </div>
  );
}
