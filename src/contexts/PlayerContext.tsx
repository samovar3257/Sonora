import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Track } from "../types/music";
import { assetUrl, api } from "../services/api";
import { useBlacklist } from "../utils/blacklist";
import { DEFAULT_DISCORD_APP_ID, useDiscordSettings } from "../utils/discord";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../i18n/I18nContext";
import type { TranslationKey } from "../i18n/translations";

export type RepeatMode = "off" | "all" | "one";

const DEFAULT_VOLUME = 0.8;
const VOLUME_STORAGE_KEY = "sonora_volume";

function loadStoredVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw == null || raw.trim() === "") return DEFAULT_VOLUME;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
  } catch { /* ignore */ }
  return DEFAULT_VOLUME;
}

/** Итоговая громкость элемента: пользовательский уровень × gain трека. */
function effectiveVolume(volume: number, gain: number | null | undefined): number {
  return Math.max(0, Math.min(1, volume * (gain ?? 1.0)));
}

interface PlayerContextValue {
  queue: Track[];
  currentTrack: Track | null;
  currentIndex: number;
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  currentTime: number;
  duration: number;
  playQueue: (tracks: Track[], index: number, playlistId?: number | null) => void;
  playTrack: (track: Track, context?: Track[], playlistId?: number | null) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (v: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  error: string | null;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { t, language } = useI18n();
  const togglePlayRef = useRef<() => void>(() => {});
  const goNextRef = useRef<() => void>(() => {});
  const goPrevRef = useRef<() => void>(() => {});
  const currentTrackRef = useRef<Track | null>(null);
  const seekRef = useRef<(seconds: number) => void>(() => {});
  const isPlayingRef = useRef(false);

  const readTrayClosePref = useCallback(() => {
    try {
      const raw = localStorage.getItem("sonora_tray_close");
      if (raw === null) return true;
      const v = raw.trim().toLowerCase();
      return v !== "0" && v !== "false" && v !== "off";
    } catch { return true; }
  }, []);

  const { hiddenTrackIds, hiddenPlaylistIds } = useBlacklist();
  const discordSettings = useDiscordSettings();

  const clearDiscordPresence = useCallback(() => {
    api.clearDiscordPresence(DEFAULT_DISCORD_APP_ID).catch(() => {});
  }, []);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  /** Плейлист, из которого запущена текущая очередь (null — «Все треки»/«Понравившиеся»). */
  const [activePlaylistId, setActivePlaylistId] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [volume, setVolumeState] = useState(loadStoredVolume);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const recordedRef = useRef<Set<number>>(new Set());
  const currentTimeRef = useRef(0);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const error = errorKey ? t(errorKey) : null;

  currentTrackRef.current = index >= 0 && index < queue.length ? queue[index] : null;
  isPlayingRef.current = isPlaying;

  const currentTrack = index >= 0 && index < queue.length ? queue[index] : null;

  if (!audioRef.current && typeof window !== "undefined") {
    audioRef.current = new Audio();
    audioRef.current.preload = "metadata";
    audioRef.current.volume = volume;
  }

  const playQueue = useCallback(
    (tracks: Track[], startIndex: number, playlistId: number | null = null) => {
      setQueue(tracks);
      setIndex(startIndex);
      setActivePlaylistId(playlistId);
    },
    [],
  );

  const playTrack = useCallback(
    (track: Track, context?: Track[], playlistId: number | null = null) => {
      const list = context && context.length ? context : [track];
      const i = list.findIndex((t) => t.id === track.id);
      playQueue(list, i >= 0 ? i : 0, playlistId);
    },
    [playQueue],
  );

  const goNext = useCallback(() => {
    if (!queue.length) return;
    if (shuffle && queue.length > 1) {
      let next = Math.floor(Math.random() * queue.length);
      if (next === index) next = (next + 1) % queue.length;
      setIndex(next);
      return;
    }
    const nextIdx = index + 1;
    if (nextIdx < queue.length) setIndex(nextIdx);
    else if (repeat === "all") setIndex(0);
    else setIsPlaying(false);
  }, [queue, index, shuffle, repeat]);

  const goPrev = useCallback(() => {
    if (currentTimeRef.current > 3) {
      if (audioRef.current) audioRef.current.currentTime = 0;
      setCurrentTime(0);
      currentTimeRef.current = 0;
      return;
    }
    if (index > 0) setIndex(index - 1);
    else if (repeat === "all") setIndex(queue.length - 1);
  }, [index, queue.length, repeat]);

  // Load & play when track changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setErrorKey(null);
    if (!currentTrack) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    const startPlayback = (url: string | null) => {
      if (!url) {
        setErrorKey("errMissingPath");
        setIsPlaying(false);
        return;
      }
      recordedRef.current.clear();
      setDuration(0);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      audio.src = url;
      audio.volume = effectiveVolume(volume, currentTrack.gain);
      audio.play().then(() => setIsPlaying(true)).catch((err) => {
        setIsPlaying(false);
        // AbortError means the element was intentionally interrupted (e.g. track change); not a real failure.
        if (err?.name !== "AbortError") {
          setErrorKey("errPlaybackFailed");
        }
      });
    };

    // Трек из онлайн-плейлиста: у него известно только webpage_url
    // (`online_page_url`). Перед каждым запуском получаем свежую прямую
    // ссылку на поток, чтобы не подставить в <audio> веб-страницу SoundCloud
    // и не использовать устаревший/подписанный URL.
    const lazyPageUrl =
      currentTrack.is_online && currentTrack.online_page_url
        ? currentTrack.online_page_url
        : null;

    if (lazyPageUrl) {
      let cancelled = false;
      setIsPlaying(false);
      setDuration(0);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      audio.pause();
      // Сбрасываем предыдущий источник, чтобы случайный Play во время
      // резолва не запустил старый трек.
      audio.removeAttribute("src");
      audio.load();
      void api
        .resolveOnlineTrack(lazyPageUrl)
        .then((resolved) => {
          if (cancelled) return;
          const streamUrl = resolved.stream_url;
          // Сохраняем полученные метаданные (обложка, название, длительность)
          // в элемент очереди — UI и адаптивный фон подхватят их сразу.
          setQueue((prev) =>
            prev.map((item) =>
              item.id === currentTrack.id
                ? {
                    ...item,
                    title: resolved.title || item.title,
                    artist: resolved.artist ?? item.artist,
                    album: resolved.album ?? item.album,
                    duration_ms: resolved.duration_ms ?? item.duration_ms,
                    cover_path: resolved.cover_url ?? item.cover_path,
                    stream_url: streamUrl,
                    path: streamUrl,
                    // online_page_url сохраняем: при следующем запуске трека
                    // снова получим свежую ссылку на поток.
                  }
                : item,
            ),
          );
          startPlayback(streamUrl);
        })
        .catch(() => {
          if (cancelled) return;
          setIsPlaying(false);
          setErrorKey("errOnlineResolve");
        });
      return () => {
        cancelled = true;
        audio.pause();
      };
    }

    // Онлайн-треки играют напрямую с https-ссылки (без convertFileSrc).
    const url = currentTrack.is_online
      ? currentTrack.stream_url || currentTrack.path || null
      : assetUrl(currentTrack.path);
    startPlayback(url);
    return () => { audio.pause(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = effectiveVolume(volume, currentTrack?.gain);

    const onTimeUpdate = () => {
      currentTimeRef.current = audio.currentTime;
      setCurrentTime(audio.currentTime);
      if (currentTrack && !currentTrack.is_online && audio.currentTime >= 10 && !recordedRef.current.has(currentTrack.id)) {
        recordedRef.current.add(currentTrack.id);
        api.recordListen(currentTrack.id).catch(() => {});
      }
    };
    const onLoaded = () => { setDuration(audio.duration || 0); setErrorKey(null); };
    const onCanPlay = () => setErrorKey(null);
    const onError = () => {
      if (audio.error) {
        setIsPlaying(false);
        setErrorKey("errDecodeFailed");
      }
    };
    const onEnded = () => {
      if (currentTrack && !currentTrack.is_online && !recordedRef.current.has(currentTrack.id)) {
        recordedRef.current.add(currentTrack.id);
        api.recordListen(currentTrack.id).catch(() => {});
      }
      if (repeat === "one") {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      } else {
        goNext();
      }
    };
    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoaded);
    audio.addEventListener("durationchange", onLoaded);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoaded);
      audio.removeEventListener("durationchange", onLoaded);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("error", onError);
    };
  }, [currentTrack, repeat, goNext]);

  // MediaSession — OS media keys / notification overlay
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    if (!currentTrack) {
      try { navigator.mediaSession.metadata = null; } catch { /* ignore */ }
      try { navigator.mediaSession.playbackState = "none"; } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("play", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("pause", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("previoustrack", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("nexttrack", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("stop", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("seekforward", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("seekbackward", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("seekto", null); } catch { /* ignore */ }
      return;
    }

    const artwork = currentTrack.cover_path ? assetUrl(currentTrack.cover_path) : undefined;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist ?? "",
        album: currentTrack.album ?? "",
        artwork: artwork ? [{ src: artwork, sizes: "512x512", type: "image/jpeg" }] : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    } catch { /* unsupported metadata */ }

    try {
      navigator.mediaSession.setActionHandler("play", () => audioRef.current?.play().catch(() => {}));
      navigator.mediaSession.setActionHandler("pause", () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler("stop", () => {
        audioRef.current?.pause();
        setIsPlaying(false);
      });
      navigator.mediaSession.setActionHandler("previoustrack", () => goPrev());
      navigator.mediaSession.setActionHandler("nexttrack", () => goNext());
      navigator.mediaSession.setActionHandler("seekforward", (details) => {
        const audio = audioRef.current;
        if (!audio) return;
        const delta = details.seekOffset ? Math.abs(details.seekOffset) : 10;
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
        audio.currentTime = Math.max(0, Math.min(audio.currentTime + delta, duration));
        currentTimeRef.current = audio.currentTime;
      });
      navigator.mediaSession.setActionHandler("seekbackward", (details) => {
        const audio = audioRef.current;
        if (!audio) return;
        const delta = details.seekOffset ? Math.abs(details.seekOffset) : 10;
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
        audio.currentTime = Math.max(0, Math.min(audio.currentTime - delta, duration));
        currentTimeRef.current = audio.currentTime;
      });
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        const audio = audioRef.current;
        if (!audio || typeof details.seekTime !== "number") return;
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
        audio.currentTime = Math.max(0, Math.min(details.seekTime, duration));
        currentTimeRef.current = audio.currentTime;
      });
    } catch { /* unsupported actions */ }

    return () => {
      // release the overlay when the track changes/unmounts
      try { navigator.mediaSession.setActionHandler("play", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("pause", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("stop", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("previoustrack", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("nexttrack", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("seekforward", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("seekbackward", null); } catch { /* ignore */ }
      try { navigator.mediaSession.setActionHandler("seekto", null); } catch { /* ignore */ }
      try { navigator.mediaSession.playbackState = "none"; } catch { /* ignore */ }
      try { navigator.mediaSession.metadata = null; } catch { /* ignore */ }
    };
  }, [currentTrack, isPlaying, goNext, goPrev]);

  // Android media notification bridge - update service on track/play state changes
  useEffect(() => {
    const bridge = (window as any)?.AndroidMediaBridge;
    if (!bridge) return;
    if (!currentTrack) {
      bridge.stopNotification();
      return;
    }
    const audio = audioRef.current;
    const durationMs = Math.max(0, Math.round((audio?.duration || duration || 0) * 1000));
    const positionMs = Math.max(0, Math.round(currentTimeRef.current * 1000));
    bridge.updateNotification(
      currentTrack.title ?? "",
      currentTrack.artist ?? "",
      currentTrack.album ?? "",
      isPlaying,
      language,
      durationMs,
      positionMs,
      currentTrack.cover_path ?? ""
    );
  }, [currentTrack, isPlaying, language, duration]);

  // Keep the notification's position fresh while playing
  useEffect(() => {
    const bridge = (window as any)?.AndroidMediaBridge;
    if (!bridge || !currentTrack || !isPlaying) return;
    const id = window.setInterval(() => {
      const audio = audioRef.current;
      const durationMs = Math.max(0, Math.round((audio?.duration || 0) * 1000));
      const positionMs = Math.max(0, Math.round(currentTimeRef.current * 1000));
      bridge.updateNotification(
        currentTrack.title ?? "",
        currentTrack.artist ?? "",
        currentTrack.album ?? "",
        true,
        language,
        durationMs,
        positionMs,
        currentTrack.cover_path ?? ""
      );
    }, 2000);
    return () => window.clearInterval(id);
  }, [currentTrack, isPlaying, language]);

  // Android media notification - action events from native service
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail === "prev") goPrevRef.current();
      else if (detail === "toggle") togglePlayRef.current();
      else if (detail === "next") goNextRef.current();
    };
    const seekHandler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const ms = Number(detail);
      if (!Number.isFinite(ms) || ms < 0) return;
      seekRef.current(ms / 1000);
    };
    window.addEventListener("sonora:media-action", handler);
    window.addEventListener("sonora:media-seek", seekHandler);
    return () => {
      window.removeEventListener("sonora:media-action", handler);
      window.removeEventListener("sonora:media-seek", seekHandler);
    };
  }, []);

  // Tray listeners — events from lib.rs menu
  useEffect(() => {
    const unlisten: Array<() => void> = [];
    void (async () => {
      try {
        unlisten.push(await listen("tray:play-pause", () => togglePlayRef.current()));
        unlisten.push(await listen("tray:next", () => goNextRef.current()));
      } catch { /* tray events unavailable (non-Tauri env) */ }
    })();
    return () => { for (const fn of unlisten) fn(); };
  }, []);

  // Синхронизируем настройку «сворачивать в трей» с бэкендом:
  // закрытие окна обрабатывается в on_window_event (src-tauri/src/lib.rs).
  useEffect(() => {
    void invoke("set_minimize_to_tray", { enabled: readTrayClosePref() }).catch(() => {});
  }, [readTrayClosePref]);

  // Discord presence on track start / play-pause / blacklist or settings change
  useEffect(() => {
    if (!currentTrack || !isPlaying) { clearDiscordPresence(); return; }
    if (!discordSettings.enabled) { clearDiscordPresence(); return; }
    if (hiddenTrackIds.includes(currentTrack.id)) { clearDiscordPresence(); return; }
    if (
      activePlaylistId != null &&
      hiddenPlaylistIds.includes(activePlaylistId)
    ) {
      clearDiscordPresence();
      return;
    }
    api.updateDiscordPresence({
      appId: DEFAULT_DISCORD_APP_ID,
      title: currentTrack.title,
      artist: currentTrack.artist ?? null,
      isPlaying: true,
      durationSec: Number.isFinite(duration) && duration > 0 ? duration : null,
      positionSec: currentTimeRef.current,
      censorEnabled: true,
    }).catch(() => {});
  }, [
    currentTrack,
    isPlaying,
    duration,
    activePlaylistId,
    hiddenTrackIds,
    hiddenPlaylistIds,
    discordSettings.enabled,
    clearDiscordPresence,
  ]);
  // Keep audio element volume in sync (user volume × track gain).
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = effectiveVolume(volume, currentTrack?.gain);
  }, [volume, currentTrack?.gain]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }, [currentTrack]);

  togglePlayRef.current = togglePlay;
  goNextRef.current = goNext;
  goPrevRef.current = goPrev;

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds;
    const clamped = Math.min(Math.max(0, seconds), duration || 0);
    audio.currentTime = clamped;
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
  }, []);

  seekRef.current = seek;

  const seekBy = useCallback((delta: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(delta)) return;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Infinity;
    const clamped = Math.min(Math.max(0, audio.currentTime + delta), duration);
    audio.currentTime = clamped;
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.min(1, Math.max(0, v));
    setVolumeState(clamped);
    const audio = audioRef.current;
    if (audio) audio.volume = effectiveVolume(clamped, currentTrack?.gain);
    try { localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped)); } catch { /* ignore */ }
  }, [currentTrack?.gain]);
  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"));
  }, []);

  const value = useMemo<PlayerContextValue>(() => ({
    queue, currentTrack, currentIndex: index, isPlaying, shuffle, repeat, volume,
    currentTime, duration, playQueue, playTrack,
    togglePlay, next: goNext, prev: goPrev, seek, seekBy, setVolume, toggleShuffle, cycleRepeat,
    error,
  }), [queue, currentTrack, index, isPlaying, shuffle, repeat, volume, currentTime, duration,
    playQueue, playTrack, togglePlay, goNext, goPrev, seek, seekBy, setVolume, toggleShuffle, cycleRepeat, error]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}
