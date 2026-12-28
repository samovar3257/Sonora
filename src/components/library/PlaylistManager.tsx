import type { Playlist } from "../../types/music";
import { useBlacklist } from "../../utils/blacklist";
import { EyeOffIcon } from "../common/icons";
import { useI18n } from "../../i18n/I18nContext";

interface Props {
  playlists: Playlist[];
  activeId: number | null;
  onSelect: (id: number) => void;
}

export function PlaylistManager({ playlists, activeId, onSelect }: Props) {
  const { t } = useI18n();
  const { hiddenPlaylistIds } = useBlacklist();

  return (
    <div className="flex flex-col gap-1">
      {playlists.map((p) => {
        const isHidden = hiddenPlaylistIds.includes(p.id);
        return (
          <div key={p.id} className={`flex items-center gap-1 rounded-md px-2 py-1.5 ${activeId === p.id ? "bg-[#1DB954]/20 text-[#1DB954]" : "text-[#B3B3B3] hover:bg-[#2a2a2a] hover:text-white"}`}>
            <button onClick={() => onSelect(p.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 text-left text-sm md:min-h-0">
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              {isHidden && (
                <span title={t("blacklisted")} aria-label={t("blacklisted")} className="shrink-0 text-[#8a8a8a]">
                  <EyeOffIcon className="h-3.5 w-3.5" />
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
