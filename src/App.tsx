import { useCallback, useEffect, useRef, useState } from "react";
import type { Playlist, PlaylistMetaUpdate, Track } from "./types/music";
import { api } from "./services/api";
import { PlayerProvider } from "./contexts/PlayerContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { DesktopLayout } from "./components/desktop/DesktopLayout";
import type { View } from "./components/desktop/DesktopLayout";
import { MobileLayout } from "./components/mobile/MobileLayout";
import { useIsMobile } from "./hooks/useIsMobile";
import {
  AUTO_SCAN_COOLDOWN_MS,
  loadLibraryFolder,
  loadMinDuration,
} from "./utils/library";

export default function App() {
  const isMobile = useIsMobile();
  const [view, setView] = useState<View>({ kind: "all" });
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [likedIds, setLikedIds] = useState<Set<number>>(new Set());
  const [libraryCount, setLibraryCount] = useState(0);

  const loadPlaylists = useCallback(async () => {
    try { setPlaylists(await api.listPlaylists()); } catch { /* ignore */ }
  }, []);

  const loadTracks = useCallback(async (v: View) => {
    try {
      if (v.kind === "liked") {
        const liked = await api.getLikedTracks();
        setTracks(liked);
      } else if (v.kind === "playlist") {
        setTracks(await api.getPlaylistTracks(v.id));
      } else {
        setTracks(await api.getTracks());
      }
    } catch {
      setTracks([]);
    }
  }, []);

  const loadLikedIds = useCallback(async () => {
    try {
      const liked = await api.getLikedTracks();
      setLikedIds(new Set(liked.map((t) => t.id)));
    } catch { /* ignore */ }
  }, []);

  const loadLibraryCount = useCallback(async () => {
    try {
      const all = await api.getTracks();
      setLibraryCount(all.length);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    loadPlaylists();
    loadLikedIds();
    loadLibraryCount();
  }, [loadPlaylists, loadLikedIds, loadLibraryCount]);

  useEffect(() => {
    loadTracks(view);
  }, [view, loadTracks]);

  const refresh = useCallback(() => {
    loadPlaylists();
    loadLikedIds();
    loadLibraryCount();
    loadTracks(view);
  }, [loadPlaylists, loadLikedIds, loadLibraryCount, loadTracks, view]);

  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const autoScanInFlightRef = useRef(false);
  const lastAutoScanAtRef = useRef(0);

  /* Мобильные: при возврате в приложение (например, после скачивания трека
     в браузере или мессенджере) фоново пересканируем выбранную папку
     медиатеки. Не чаще одного раза в AUTO_SCAN_COOLDOWN_MS (5 секунд). */
  useEffect(() => {
    if (!isMobile) return;

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const folder = loadLibraryFolder();
      if (!folder) return;
      if (autoScanInFlightRef.current) return;
      const now = Date.now();
      if (now - lastAutoScanAtRef.current < AUTO_SCAN_COOLDOWN_MS) return;

      lastAutoScanAtRef.current = now;
      autoScanInFlightRef.current = true;
      void api
        .scanFolder(folder, loadMinDuration())
        .then(() => {
          refreshRef.current();
        })
        .catch(() => {
          /* ошибки фонового сканирования не показываем пользователю */
        })
        .finally(() => {
          autoScanInFlightRef.current = false;
        });
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [isMobile]);

  const updatePlaylistMeta = useCallback(async (payload: PlaylistMetaUpdate) => {
    const updated = await api.updatePlaylist(
      payload.id,
      payload.name,
      payload.description,
      payload.coverPath,
    );
    setPlaylists((prev) =>
      prev.map((playlist) =>
        playlist.id === updated.id
          ? { ...playlist, ...updated }
          : playlist,
      ),
    );
    // Не сбрасываем активный view/плейлист, но освежаем список треков,
    // чтобы шапка плейлиста и обложка оставались актуальными после сохранения.
    if (view.kind === "playlist" && view.id === updated.id) {
      await loadTracks(view);
    }
  }, [view, loadTracks]);

  const toggleLike = useCallback(async (track: Track) => {
    try {
      await api.toggleLikeTrack(track.id);
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (next.has(track.id)) next.delete(track.id);
        else next.add(track.id);
        return next;
      });
      if (view.kind === "liked") loadTracks(view);
    } catch { /* ignore */ }
  }, [view, loadTracks]);

  return (
    <PlayerProvider>
      <ThemeProvider>
      <div className="hidden h-screen w-full md:flex">
        <DesktopLayout
          tracks={tracks}
          playlists={playlists}
          view={view}
          setView={setView}
          likedIds={likedIds}
          onToggleLike={toggleLike}
          onScanResult={refresh}
          libraryCount={libraryCount}
          onUpdatePlaylist={updatePlaylistMeta}
        />
      </div>
      <div className="h-screen w-full md:hidden">
        <MobileLayout
          tracks={tracks}
          playlists={playlists}
          view={view}
          setView={setView}
          likedIds={likedIds}
          onToggleLike={toggleLike}
          onScanResult={refresh}
          libraryCount={libraryCount}
          onUpdatePlaylist={updatePlaylistMeta}
        />
      </div>
            </ThemeProvider>
    </PlayerProvider>
  );
}
