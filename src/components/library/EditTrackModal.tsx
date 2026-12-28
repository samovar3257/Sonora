import { useEffect, useState, type FormEvent } from "react";
import type { Track } from "../../types/music";
import { api } from "../../services/api";
import { CloseIcon, NoteIcon, PencilIcon } from "../common/icons";
import { useI18n } from "../../i18n/I18nContext";

interface EditTrackModalProps {
  open: boolean;
  track: Track | null;
  /** Номер трека по порядку в текущем списке (для подстановки, если тег не задан). */
  fallbackTrackNumber?: number | null;
  onClose: () => void;
  /** Вызывается после успешного сохранения тегов (статус с бэкенда). */
  onSaved?: (status: string) => void;
}

export function EditTrackModal({
  open,
  track,
  fallbackTrackNumber = null,
  onClose,
  onSaved,
}: EditTrackModalProps) {
  const { t } = useI18n();
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);

  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [trackNumber, setTrackNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  /* Заполняем форму при открытии нового трека */
  useEffect(() => {
    if (!open || !track) return;
    setTitle(track.title);
    setArtist(track.artist ?? "");
    setAlbum(track.album ?? "");
    const number = track.track_number ?? fallbackTrackNumber ?? null;
    setTrackNumber(number != null ? String(number) : "");
    setError(null);
    setSaving(false);
  }, [open, track?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Escape закрывает, если сохранение не идёт */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!track || saving) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError(t("errTrackTitleEmpty"));
      return;
    }

    let parsedNumber: number | null = null;
    if (trackNumber.trim()) {
      const value = Number.parseInt(trackNumber, 10);
      if (!Number.isFinite(value) || value <= 0) {
        setError(t("errTrackNumberPositive"));
        return;
      }
      parsedNumber = value;
    }

    setSaving(true);
    setError(null);

    try {
      const status = await api.updateTrackMetadata(track.id, {
        title: trimmedTitle,
        artist: artist.trim() ? artist.trim() : null,
        album: album.trim() ? album.trim() : null,
        trackNumber: parsedNumber,
      });
      onSaved?.(status);
      onClose();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : t("errSaveTrackTags"),
      );
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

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
        aria-labelledby="edit-track-title"
        onClick={(event) => event.stopPropagation()}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#161616]/95 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] transition-all duration-300 sm:max-w-lg sm:rounded-3xl ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-6 scale-[0.98] opacity-0 sm:translate-y-2"
        }`}
      >
        <div className="relative shrink-0 overflow-hidden border-b border-white/5 px-5 py-5 sm:px-6">
          <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-[#1DB954]/15 blur-3xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1DB954]/12 text-[#1DB954] ring-1 ring-inset ring-[#1DB954]/20">
                <PencilIcon className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="edit-track-title"
                  className="text-lg font-bold tracking-tight text-white"
                >
                  {t("trackTags")}
                </h2>
                <p className="mt-0.5 text-xs text-[#9a9a9a]">
                  {t("trackTagsSubtitle")}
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
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-[#B3B3B3]">
                {t("titleLabel")}
              </span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                placeholder={t("titlePlaceholder")}
                autoFocus
                className="w-full rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm text-white outline-none transition-all duration-300 placeholder:text-[#5f5f5f] focus:border-[#1DB954]/60 focus:bg-black/35 focus:ring-2 focus:ring-[#1DB954]/15"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-[#B3B3B3]">
                {t("artistLabel")}
              </span>
              <input
                value={artist}
                onChange={(event) => setArtist(event.target.value)}
                maxLength={200}
                placeholder={t("artistPlaceholder")}
                className="w-full rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm text-white outline-none transition-all duration-300 placeholder:text-[#5f5f5f] focus:border-[#1DB954]/60 focus:bg-black/35 focus:ring-2 focus:ring-[#1DB954]/15"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-[#B3B3B3]">
                {t("albumLabel")}
              </span>
              <input
                value={album}
                onChange={(event) => setAlbum(event.target.value)}
                maxLength={200}
                placeholder={t("albumPlaceholder")}
                className="w-full rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm text-white outline-none transition-all duration-300 placeholder:text-[#5f5f5f] focus:border-[#1DB954]/60 focus:bg-black/35 focus:ring-2 focus:ring-[#1DB954]/15"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold text-[#B3B3B3]">
                {t("trackNumberLabel")}
              </span>
              <input
                value={trackNumber}
                onChange={(event) =>
                  setTrackNumber(event.target.value.replace(/[^0-9]/g, ""))
                }
                inputMode="numeric"
                placeholder={t("trackNumberPlaceholder")}
                className="w-full rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm tabular-nums text-white outline-none transition-all duration-300 placeholder:text-[#5f5f5f] focus:border-[#1DB954]/60 focus:bg-black/35 focus:ring-2 focus:ring-[#1DB954]/15"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="sonora-fade-in rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300"
              >
                {error}
              </p>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5">
              <NoteIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1DB954]" />
              <p className="text-[10px] leading-relaxed text-[#717171]">
                {t("trackTagsHint")}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/5 bg-black/20 px-5 py-3 sm:px-6">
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
              disabled={saving || !title.trim()}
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
