import { useEffect, useState } from "react";
import { useTheme, ACCENT_PRESETS, type ThemeMode } from "../../contexts/ThemeContext";
import { useI18n } from "../../i18n/I18nContext";
import type { TranslationKey } from "../../i18n/translations";

const MODES: { id: ThemeMode; labelKey: TranslationKey }[] = [
  { id: "dynamic", labelKey: "themeModeDynamic" },
  { id: "gradient", labelKey: "themeModeGradient" },
  { id: "image", labelKey: "themeModeImage" },
];

export function ThemeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { mode, setMode, accentColor, setAccentColor, chooseImage, resetImage, bgImagePath, bgDim, bgBlur, setBgDim, setBgBlur } = useTheme();
  const [mounted, setMounted] = useState(open);

  useEffect(() => { if (open) setMounted(true); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 transition-opacity sm:items-center ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#282828] bg-[#1a1a1a] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{t("appearanceTitle")}</h2>
          <button onClick={onClose} aria-label={t("close")} className="rounded-full p-1.5 text-[#B3B3B3] hover:bg-[#282828] hover:text-white">✕</button>
        </div>

        <div className="mt-4 space-y-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition ${mode === m.id ? "border-[#1DB954] bg-[#242424] text-white" : "border-[#282828] text-[#B3B3B3] hover:bg-[#242424] hover:text-white"}`}
            >
              <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${mode === m.id ? "border-[#1DB954]" : "border-[#4a4a4a]"}`}>
                {mode === m.id && <span className="h-2 w-2 rounded-full bg-[#1DB954]" />}
              </span>
              {t(m.labelKey)}
            </button>
          ))}
        </div>

        <div className="mt-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#717171]">{t("accentColorTitle")}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c}
                onClick={() => setAccentColor(c)}
                aria-label={c}
                className={`h-9 w-9 rounded-full border-2 transition ${accentColor === c ? "border-white scale-110" : "border-transparent"}`}
                style={{ backgroundColor: c }}
              />
            ))}
            <label className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-[#3a3a3a] bg-[#242424] text-sm text-[#B3B3B3] hover:border-white">
              +
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
            <span className="text-xs text-[#B3B3B3]">{accentColor}</span>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#717171]">{t("bgImageTitle")}</div>
            {bgImagePath && <span className="max-w-[60%] truncate text-xs text-[#B3B3B3]">{bgImagePath.split(/[\\/]/).pop()}</span>}
          </div>
          <div className="mt-2 flex gap-2">
            <button
              onClick={chooseImage}
              className="rounded-md bg-[#1DB954] px-3 py-2 text-sm font-semibold text-black hover:brightness-110"
            >
              {t("chooseImageEllipsis")}
            </button>
            <button
              onClick={resetImage}
              disabled={!bgImagePath}
              className="rounded-md border border-[#3a3a3a] px-3 py-2 text-sm text-[#B3B3B3] hover:text-white disabled:opacity-40"
            >
              {t("reset")}
            </button>
          </div>

          <div className={`mt-4 space-y-3 ${mode === "image" ? "" : "pointer-events-none opacity-40"}`}>
            <label className="flex items-center gap-3 text-sm text-[#B3B3B3]">
              <span className="w-20">{t("dimming")}</span>
              <input
                type="range" min={0.3} max={0.9} step={0.05} value={bgDim}
                onChange={(e) => setBgDim(parseFloat(e.target.value))}
                className="flex-1 accent-[#1DB954]"
              />
              <span className="w-10 text-right tabular-nums text-white">{Math.round(bgDim * 100)}%</span>
            </label>
            <label className="flex items-center gap-3 text-sm text-[#B3B3B3]">
              <span className="w-20">{t("blur")}</span>
              <input
                type="range" min={0} max={20} step={1} value={bgBlur}
                onChange={(e) => setBgBlur(parseFloat(e.target.value))}
                className="flex-1 accent-[#1DB954]"
              />
              <span className="w-10 text-right tabular-nums text-white">{bgBlur}px</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
