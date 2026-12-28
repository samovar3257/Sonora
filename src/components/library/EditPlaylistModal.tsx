import { useEffect, useState, type FormEvent } from "react";
import type { Playlist, PlaylistMetaUpdate } from "../../types/music";
import { assetUrl, pickImage } from "../../services/api";
import { useTheme } from "../../contexts/ThemeContext";
import { withAlpha } from "../../utils/color";
import { useBlacklist } from "../../utils/blacklist";
import { useIsMobile } from "../../hooks/useIsMobile";
import { useI18n } from "../../i18n/I18nContext";
import {
  CameraIcon,
  CloseIcon,
  EyeOffIcon,
  ImageIcon,
  NoteIcon,
  PencilIcon,
  SparklesIcon,
  TrashIcon,
} from "../common/icons";

interface EditPlaylistModalProps {
  open: boolean;
  playlist: Playlist | null;
  /** Обложка первого трека — показывается, если у плейлиста нет своей. */
  fallbackCoverPath?: string | null;
  kind?: "playlist" | "album";
  onClose: () => void;
  onSave: (payload: PlaylistMetaUpdate) => void | Promise<void>;
}

export function EditPlaylistModal({
  open,
  playlist,
  fallbackCoverPath = null,
  kind = "playlist",
  onClose,
  onSave,
}: EditPlaylistModalProps) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { t } = useI18n();
  const { effectiveAccent } = useTheme();
  const accent = effectiveAccent || "#1DB954";
  const { hiddenPlaylistIds, togglePlaylistHidden } = useBlacklist();
  const isMobile = useIsMobile();
  const playlistHidden = playlist ? hiddenPlaylistIds.includes(playlist.id) : false;

  /* Плавное появление / исчезновение */
  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = window.setTimeout(() => setVisible(true), 10);
      return () => window.clearTimeout(id);
    }

    setVisible(false);
    const id = window.setTimeout(() => setMounted(false), 220);
    return () => window.clearTimeout(id);
  }, [open]);

  /* Заполняем форму при открытии нового плейлиста */
  useEffect(() => {
    if (!open || !playlist) return;
    setName(playlist.name);
    setDescription(playlist.description ?? "");
    setCoverPath(playlist.cover_path ?? null);
    setError(null);
    setSaving(false);
  }, [open, playlist?.id]);

  /* Escape закрывает, если сохранение не идёт */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  const chooseCover = async () => {
    setError(null);
    try {
      const path = await pickImage();
      if (path) setCoverPath(path);
    } catch {
      setError(t("errImageOpen"));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!playlist || saving) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t("errEmptyName"));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await onSave({
        id: playlist.id,
        name: trimmedName,
        description: description.trim() ? description.trim() : null,
        coverPath,
      });
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : t("errSaveChanges"),
      );
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  const previewPath = coverPath ?? fallbackCoverPath;
  const preview = assetUrl(previewPath);
  const usingFallbackCover = !coverPath && Boolean(fallbackCoverPath);

  return (
    <div
      className={`fixed inset-0 z-[90] flex items-end justify-center transition-opacity duration-300 sm:items-center sm:p-6 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-playlist-title"
        onClick={(event) => event.stopPropagation()}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#161616]/95 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] transition-all duration-300 sm:max-w-xl sm:rounded-3xl ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-6 scale-[0.98] opacity-0 sm:translate-y-2"
        }`}
      >
        <div className="relative shrink-0 overflow-hidden border-b border-white/5 px-5 py-5 sm:px-6">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full blur-3xl"
            style={{ backgroundColor: withAlpha(accent, 0.18) }}
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset"
                style={{
                  backgroundColor: withAlpha(accent, 0.12),
                  color: accent,
                  boxShadow: `inset 0 0 0 1px ${withAlpha(accent, 0.2)}`,
                }}
              >
                <PencilIcon className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="edit-playlist-title"
                  className="text-lg font-bold tracking-tight text-white"
                >
                  {kind === "album" ? t("albumSettings") : t("playlistSettings")}
                </h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">
                  {t("playlistSettingsSubtitle")}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label={t("close")}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#B3B3B3] transition-all duration-300 hover:rotate-90 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-40"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-5 pb-24 sm:px-6 sm:pt-6 sm:pb-6">
            <div className="grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6">
              <div>
                <div className="group/cover relative aspect-square w-full overflow-hidden rounded-2xl shadow-2xl ring-1 ring-inset ring-white/10 transition-all duration-300 hover:ring-white/25">
                  {preview ? (
                    <img
                      src={preview}
                      alt={t("coverPreview")}
                      className={`h-full w-full object-cover transition-transform duration-500 group-hover/cover:scale-105 ${
                        usingFallbackCover ? "opacity-80" : ""
                      }`}
                    />
                  ) : (
                    <span
                      className="flex h-full w-full flex-col items-center justify-center gap-2"
                      style={{
                        background: `linear-gradient(135deg, ${accent} 0%, ${withAlpha(accent, 0.33)} 45%, #121212 100%)`,
                      }}
                    >
                      <NoteIcon className="h-12 w-12 text-white/85 drop-shadow-lg" />
                      <span className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/50">
                        {t("cover")}
                      </span>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={chooseCover}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-hover/cover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-inset ring-white/25">
                      <CameraIcon className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-semibold text-white">
                      {t("replaceCover")}
                    </span>
                  </button>
                </div>

                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={chooseCover}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-[11px] font-semibold text-white transition-all duration-300 hover:border-[#1DB954]/40 hover:bg-[#1DB954]/10 hover:text-[#1DB954]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    {t("choose")}
                  </button>
                  {coverPath && (
                    <button
                      type="button"
                      onClick={() => setCoverPath(null)}
                      className="rounded-lg border border-white/10 px-2.5 py-2 text-[11px] font-semibold text-[#B3B3B3] transition-all duration-300 hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300"
                      title={t("removeOwnCover")}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <p className="mt-2 text-center text-[10px] leading-relaxed text-[#717171]">
                  {usingFallbackCover
                    ? t("fallbackCoverHint")
                    : t("squareImageHint")}
                </p>
              </div>

              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#B3B3B3]">
                    {t("nameLabel")}
                    <span className="tabular-nums text-[#5f5f5f]">
                      {name.length}/80
                    </span>
                  </span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={80}
                    placeholder={t("namePlaceholder")}
                    autoFocus
                    className="w-full rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm text-white outline-none transition-all duration-300 placeholder:text-[#5f5f5f] focus:border-[#1DB954]/60 focus:bg-black/35 focus:ring-2 focus:ring-[#1DB954]/15"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#B3B3B3]">
                    {t("descriptionLabel")}
                    <span className="tabular-nums text-[#5f5f5f]">
                      {description.length}/300
                    </span>
                  </span>
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={300}
                    rows={5}
                    placeholder={t("descriptionPlaceholder")}
                    className="w-full resize-none rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm leading-relaxed text-white outline-none transition-all duration-300 placeholder:text-[#5f5f5f] focus:border-[#1DB954]/60 focus:bg-black/35 focus:ring-2 focus:ring-[#1DB954]/15"
                  />
                </label>

                {kind === "playlist" && playlist && !isMobile && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <EyeOffIcon className="h-4 w-4 shrink-0 text-[#8a8a8a]" />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-white">
                          {t("blacklisted")}
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-relaxed text-[#717171]">
                          {t("playlistBlacklistHint")}
                        </span>
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={playlistHidden}
                      aria-label={t("blacklisted")}
                      onClick={() => togglePlaylistHidden(playlist.id)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                        playlistHidden ? "bg-[#1DB954]" : "bg-white/10"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${
                          playlistHidden ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </button>
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    className="sonora-fade-in rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300"
                  >
                    {error}
                  </p>
                )}

                <div className="flex items-start gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5">
                  <SparklesIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1DB954]" />
                  <p className="text-[10px] leading-relaxed text-[#717171]">
                    {t("playlistCoverStorageHint")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/5 bg-black/20 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),48px)] sm:px-6 sm:pb-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-full px-4 py-2 text-xs font-semibold text-[#B3B3B3] transition-colors duration-300 hover:bg-white/5 hover:text-white disabled:opacity-40"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="inline-flex items-center gap-2 rounded-full bg-[#1DB954] px-5 py-2 text-xs font-bold text-black shadow-[0_10px_24px_-10px_rgba(29,185,84,0.9)] transition-all duration-300 hover:scale-[1.03] hover:bg-[#1ed760] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
            >
              {saving && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-black/25 border-t-black" />
              )}
              {t("save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
