import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  Track,
  Playlist,
  ScannerResult,
  OnlineTrack,
  OnlineSource,
} from "../types/music";

export const api = {
  scanFolder: (path: string, minDurationSec?: number | null) =>
    invoke<ScannerResult>("scan_folder", {
      path,
      minDurationSec: minDurationSec ?? null,
    }),
  getDefaultMinDuration: () => invoke<number>("get_default_min_duration"),
  getTracks: (query?: string, limit?: number, offset?: number) =>
    invoke<Track[]>("get_tracks", {
      query: query ?? null,
      limit: limit ?? null,
      offset: offset ?? null,
    }),
  getTrackById: (id: number) => invoke<Track>("get_track_by_id", { id }),
  listPlaylists: () => invoke<Playlist[]>("list_playlists"),
  createPlaylist: (name: string, description?: string | null) =>
    invoke<Playlist>("create_playlist", { name, description: description ?? null }),
  updatePlaylist: (
    id: number,
    name: string,
    description: string | null,
    coverPath: string | null,
  ) =>
    invoke<Playlist>("update_playlist", {
      id,
      name,
      description,
      coverPath,
    }),
  deletePlaylist: (id: number) => invoke<void>("delete_playlist", { id }),
  addTrackToPlaylist: (playlistId: number, trackId: number, position?: number | null) =>
    invoke<void>("add_track_to_playlist", { playlistId, trackId, position: position ?? null }),
  removeTrackFromPlaylist: (playlistId: number, trackId: number) =>
    invoke<void>("remove_track_from_playlist", { playlistId, trackId }),
  getPlaylistTracks: (id: number) => invoke<Track[]>("get_playlist_tracks", { id }),
  toggleLikeTrack: (trackId: number) => invoke<boolean>("toggle_like_track", { trackId }),
  getLikedTracks: () => invoke<Track[]>("get_liked_tracks"),
  recordListen: (trackId: number) => invoke<void>("record_listen", { trackId }),
  reorderPlaylistTracks: (playlistId: number, trackIds: number[]) =>
    invoke<void>("reorder_playlist_tracks", { playlistId, trackIds }),
  updateTrackMetadata: (
    id: number,
    payload: {
      title: string;
      artist: string | null;
      album: string | null;
      trackNumber: number | null;
    },
  ) =>
    invoke<string>("update_track_metadata", {
      id,
      title: payload.title,
      artist: payload.artist,
      album: payload.album,
      trackNumber: payload.trackNumber,
    }),
  updateDiscordPresence: (payload: {
    appId: string;
    title: string | null;
    artist: string | null;
    isPlaying: boolean;
    durationSec: number | null;
    positionSec: number | null;
    censorEnabled?: boolean;
  }) =>
    invoke<void>("update_discord_presence", {
      appId: payload.appId,
      title: payload.title,
      artist: payload.artist,
      isPlaying: payload.isPlaying,
      durationSec: payload.durationSec,
      positionSec: payload.positionSec,
      censorEnabled: payload.censorEnabled ?? true,
    }),
  clearDiscordPresence: (appId: string) =>
    invoke<void>("clear_discord_presence", { appId }),
  resolveOnlineTrack: (url: string) =>
    invoke<OnlineTrack>("resolve_online_track", { url }),
  resolveOnlineSource: (url: string) =>
    invoke<OnlineSource>("resolve_online_source", { url }),
  downloadYtdlp: () => invoke<string>("download_ytdlp"),
  saveOnlineTrack: (url: string, targetDir: string) =>
    invoke<Track>("save_online_track", { url, targetDir }),
};

/** true, если путь — уже готовый URL (http/https/data/blob), а не файл на диске. */
export function isRemoteUrl(path: string): boolean {
  return /^(https?:|data:|blob:)/i.test(path.trim());
}



export async function pickFolder(): Promise<string | null> {
  const result = await open({ directory: true, multiple: false });
  if (typeof result === "string") return result;
  if (Array.isArray(result)) return result[0] ?? null;
  return null;
}

export async function pickImage(): Promise<string | null> {
  const result = await open({
    multiple: false,
    filters: [
      {
        name: "Изображения",
        extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"],
      },
    ],
  });
  if (typeof result === "string") return result;
  if (Array.isArray(result)) return result[0] ?? null;
  return null;
}

export function assetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (isRemoteUrl(path)) return path;
  return convertFileSrc(path);
}
