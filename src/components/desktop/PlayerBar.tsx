import { useState } from "react";
import { usePlayer } from "../../hooks/usePlayer";
import { assetUrl } from "../../services/api";
import { formatDuration } from "../../utils/format";
import { RepeatIcon, Volume1Icon, Volume2Icon, VolumeXIcon } from "../common/icons";
import { OnlineBadge } from "../common/OnlineBadge";
import { useI18n } from "../../i18n/I18nContext";

export function PlayerBar() {
  const { t } = useI18n();
  const { currentTrack, isPlaying, togglePlay, next, prev, shuffle, repeat, toggleShuffle, cycleRepeat, currentTime, duration, seek, volume, setVolume, error } = usePlayer();
  const [prevVolume, setPrevVolume] = useState(0.8);

  const cover = currentTrack ? assetUrl(currentTrack.cover_path) : null;
  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;

  const toggleMute = () => {
    if (volume > 0) {
      setPrevVolume(volume);
      setVolume(0);
    } else {
      setVolume(prevVolume > 0 ? prevVolume : 0.8);
    }
  };

  const repeatTitle =
    repeat === "off"
      ? t("repeatOff")
      : repeat === "one"
        ? t("repeatOne")
        : t("repeatAll");

  const VolumeIcon = volume === 0 ? VolumeXIcon : volume <= 0.5 ? Volume1Icon : Volume2Icon;

  return (
    <div className="flex h-20 w-full shrink-0 items-center gap-4 border-t border-[#282828] bg-[#181818] px-4">
      <div className="flex w-64 min-w-0 items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-[#242424]">
          {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <span className="text-xl text-[#B3B3B3]">♪</span>}
        </div>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-medium text-white">{currentTrack?.title ?? t("trackNotSelected")}</span>
            {currentTrack?.is_online && <OnlineBadge />}
          </div>
          <div className="truncate text-xs text-[#B3B3B3]">{currentTrack?.artist ?? ""}</div>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center gap-1">
        <div className="flex items-center gap-3">
          <button onClick={toggleShuffle} title={t("shuffle")} aria-label={t("shuffle")} className={`text-xs transition-colors ${shuffle ? "text-accent" : "text-[#B3B3B3] hover:text-white"}`}>⇄</button>
          <button onClick={prev} title={t("prevTrack")} aria-label={t("prevTrack")} className="text-xl text-[#B3B3B3] hover:text-white">⏮</button>
          <button onClick={togglePlay} title={isPlaying ? t("pause") : t("play")} aria-label={isPlaying ? t("pause") : t("play")} className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground sonora-accent-glow-sm transition-all duration-300 hover:scale-105 hover:brightness-110">
            {isPlaying ? "❚❚" : "▶"}
          </button>
          <button onClick={next} title={t("nextTrack")} aria-label={t("nextTrack")} className="text-xl text-[#B3B3B3] hover:text-white">⏭</button>
          <button
            onClick={cycleRepeat}
            title={repeatTitle}
            aria-label={repeatTitle}
            aria-pressed={repeat !== "off"}
            className={`relative flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              repeat === "off"
                ? "text-neutral-400 hover:text-white"
                : "text-accent hover:brightness-110"
            }`}
          >
            <RepeatIcon className="h-[18px] w-[18px]" />
            {repeat === "one" && (
              <span className="pointer-events-none absolute right-0.5 top-0.5 text-[9px] font-bold leading-none">
                1
              </span>
            )}
            {repeat !== "off" && (
              <span className="pointer-events-none absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent" />
            )}
          </button>
        </div>
        <div className="flex w-full items-center gap-2 text-[10px] tabular-nums text-[#B3B3B3]">
          <span className="w-9 text-right">{formatDuration(currentTime * 1000)}</span>
          <input
            type="range" min={0} max={Math.max(duration, 0.001)} step={0.1} value={currentTime}
            onChange={(e) => seek(parseFloat(e.target.value))}
            className="h-1 flex-1 cursor-pointer accent-[var(--accent-color)]"
            style={{ background: `linear-gradient(to right, var(--accent-color) ${pct}%, #3a3a3a ${pct}%)` }}
          />
          <span className="w-9">{formatDuration(duration * 1000)}</span>
        </div>

        {error && (
          <div className="max-w-full truncate text-center text-[10px] text-red-400" title={error}>{error}</div>
        )}
      </div>

      <div className="flex w-64 items-center justify-end gap-2">
        <button
          onClick={toggleMute}
          title={volume === 0 ? t("unmute") : t("mute")}
          aria-label={volume === 0 ? t("unmute") : t("mute")}
          className="flex h-8 w-8 items-center justify-center rounded-md text-neutral-400 transition-colors hover:text-white"
        >
          <VolumeIcon className="h-4 w-4" />
        </button>
        <input
          type="range" min={0} max={1} step={0.01} value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="w-24 cursor-pointer accent-[var(--accent-color)]"
          aria-label={t("volume")}
        />
      </div>
    </div>
  );
}
