import { useEffect, useState } from "react";
import {
  ACCENT_PRESETS,
  useTheme,
  type BackgroundMode,
} from "../../contexts/ThemeContext";
import { readableOnColor } from "../../utils/color";
import { useI18n } from "../../i18n/I18nContext";
import type { TranslationKey } from "../../i18n/translations";

const MODES: { id: BackgroundMode; labelKey: TranslationKey }[] = [
  { id: "adaptive", labelKey: "bgModeAdaptiveTitle" },
  { id: "blur", labelKey: "bgModeBlurTitle" },
  { id: "oled", labelKey: "bgModeOledTitle" },
  { id: "image", labelKey: "bgModeImageTitle" },
];

const PRESET_LABELS: Record<string, TranslationKey> = {
  emerald: "accentPresetEmerald",
  indigo: "accentPresetIndigo",
  crimson: "accentPresetCrimson",
  amber: "accentPresetAmber",
  teal: "accentPresetTeal",
};

/** Компактная модалка оформления (совместимый API с ThemeContext). */
export function ThemeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const {
    backgroundMode,
    setBackgroundMode,
    accentMode,
    accentColor,
    setAccentColor,
    setAccentAuto,
    effectiveAccent,
    bgImagePath,
    bgDim,
    bgBlur,
    setBgDim,
    setBgBlur,
    chooseImage,
    resetImage,
    trackDensity,
    setTrackDensity,
    showTrackCovers,
    setShowTrackCovers,
  } = useTheme();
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
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#282828] bg-[#1a1a1a] p-5 shadow-2xl"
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
              onClick={() => setBackgroundMode(m.id)}
              className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition ${backgroundMode === m.id ? "border-accent bg-[#242424] text-white" : "border-[#282828] text-[#B3B3B3] hover:bg-[#242424] hover:text-white"}`}
            >
              <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${backgroundMode === m.id ? "border-accent" : "border-[#4a4a4a]"}`}>
                {backgroundMode === m.id && <span className="h-2 w-2 rounded-full bg-accent" />}
              </span>
              {t(m.labelKey)}
            </button>
          ))}
        </div>

        <div className="mt-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#717171]">{t("accentColorTitle")}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              onClick={setAccentAuto}
              aria-pressed={accentMode === "auto"}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${accentMode === "auto" ? "border-accent bg-accent/15 text-white" : "border-[#3a3a3a] text-[#B3B3B3] hover:border-white hover:text-white"}`}
            >
              {t("accentAutoLabel")}
            </button>
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setAccentColor(preset.color)}
                aria-label={t(PRESET_LABELS[preset.id] ?? "customColor")}
                aria-pressed={accentMode === "manual" && accentColor === preset.color}
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm transition ${
                  accentMode === "manual" && accentColor === preset.color
                    ? "scale-110 border-white"
                    : "border-transparent"
                }`}
                style={{ backgroundColor: preset.color, color: readableOnColor(preset.color) }}
              >
                {accentMode === "manual" && accentColor === preset.color ? "✓" : ""}
              </button>
            ))}
            <label className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-[#3a3a3a] bg-[#242424] text-sm text-[#B3B3B3] hover:border-white">
              +
              <input
                type="color"
                value={accentMode === "manual" ? accentColor : effectiveAccent}
                onChange={(e) => setAccentColor(e.target.value)}
                aria-label={t("customAccentAria")}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
            <span className="text-xs text-[#B3B3B3]">{effectiveAccent}</span>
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
              className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground hover:brightness-110"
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

          <div className={`mt-4 space-y-3 ${backgroundMode === "image" ? "" : "pointer-events-none opacity-40"}`}>
            <label className="flex items-center gap-3 text-sm text-[#B3B3B3]">
              <span className="w-20">{t("dimming")}</span>
              <input
                type="range" min={0.3} max={0.9} step={0.05} value={bgDim}
                onChange={(e) => setBgDim(parseFloat(e.target.value))}
                className="flex-1 accent-[var(--accent-color)]"
              />
              <span className="w-10 text-right tabular-nums text-white">{Math.round(bgDim * 100)}%</span>
            </label>
            <label className="flex items-center gap-3 text-sm text-[#B3B3B3]">
              <span className="w-20">{t("blur")}</span>
              <input
                type="range" min={0} max={20} step={1} value={bgBlur}
                onChange={(e) => setBgBlur(parseFloat(e.target.value))}
                className="flex-1 accent-[var(--accent-color)]"
              />
              <span className="w-10 text-right tabular-nums text-white">{bgBlur}px</span>
            </label>
          </div>
        </div>

        <div className="mt-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#717171]">{t("trackListTitle")}</div>
          <div className="mt-2 flex gap-1 rounded-lg border border-[#282828] bg-black/20 p-1">
            {(["compact", "standard"] as const).map((density) => (
              <button
                key={density}
                onClick={() => setTrackDensity(density)}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  trackDensity === density
                    ? "bg-accent text-accent-foreground"
                    : "text-[#B3B3B3] hover:text-white"
                }`}
              >
                {t(density === "compact" ? "densityCompact" : "densityStandard")}
              </button>
            ))}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showTrackCovers}
            onClick={() => setShowTrackCovers(!showTrackCovers)}
            className="mt-2 flex w-full items-center justify-between gap-3 rounded-lg border border-[#282828] px-3 py-2.5 text-left text-sm text-white"
          >
            {t("showTrackCoversLabel")}
            <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${showTrackCovers ? "bg-accent" : "bg-white/10"}`}>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${showTrackCovers ? "left-[18px]" : "left-0.5"}`} />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
