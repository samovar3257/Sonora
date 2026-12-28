import { useState } from "react";
import type { Track } from "../../types/music";
import { TrackRow } from "./TrackRow";
import { EditTrackModal } from "./EditTrackModal";
import { usePlayer } from "../../hooks/usePlayer";
import { api } from "../../services/api";
import { useBlacklist } from "../../utils/blacklist";
import { useI18n } from "../../i18n/I18nContext";

interface Props {
  tracks: Track[];
  likedIds: Set<number>;
  onToggleLike: (track: Track) => void;
  /** Если задан, включается режим плейлиста: порядковые номера и ↑/↓. */
  playlistId?: number | null;
  /** Активный плейлист для очереди (учитывается чёрным списком Discord). */
  contextPlaylistId?: number | null;
  /** Вызывается после перестановки или изменения тегов, чтобы обновить список. */
  onTracksChanged?: () => void;
}

export function TrackList({
  tracks,
  likedIds,
  onToggleLike,
  playlistId = null,
  contextPlaylistId = null,
  onTracksChanged,
}: Props) {
  const { t } = useI18n();
  const { currentTrack, playTrack } = usePlayer();
  const { hiddenTrackIds, toggleTrackHidden } = useBlacklist();
  const [editing, setEditing] = useState<Track | null>(null);
  const [moving, setMoving] = useState(false);

  if (tracks.length === 0) {
    return <div className="p-6 text-center text-sm text-[#B3B3B3]">{t("tracksNotFound")}</div>;
  }

  const reorderable = playlistId != null;

  const move = async (index: number, direction: -1 | 1) => {
    if (playlistId == null || moving) return;
    const target = index + direction;
    if (target < 0 || target >= tracks.length) return;

    const next = tracks.slice();
    [next[index], next[target]] = [next[target], next[index]];

    setMoving(true);
    try {
      await api.reorderPlaylistTracks(
        playlistId,
        next.map((track) => track.id),
      );
      onTracksChanged?.();
    } catch {
      /* ignore */
    } finally {
      setMoving(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-0.5">
        {tracks.map((track, index) => (
          <TrackRow
            key={track.id}
            track={track}
            ordinal={index + 1}
            isActive={currentTrack?.id === track.id}
            isLiked={likedIds.has(track.id)}
            isHidden={hiddenTrackIds.includes(track.id)}
            onPlay={() => playTrack(track, tracks, contextPlaylistId)}
            onToggleLike={() => onToggleLike(track)}
            onToggleHidden={() => toggleTrackHidden(track.id)}
            canMoveUp={reorderable && index > 0 && !moving}
            canMoveDown={reorderable && index < tracks.length - 1 && !moving}
            onMoveUp={reorderable ? () => move(index, -1) : undefined}
            onMoveDown={reorderable ? () => move(index, 1) : undefined}
            onEdit={() => setEditing(track)}
          />
        ))}
      </div>

      <EditTrackModal
        open={editing !== null}
        track={editing}
        onClose={() => setEditing(null)}
        onSaved={() => onTracksChanged?.()}
      />
    </>
  );
}
