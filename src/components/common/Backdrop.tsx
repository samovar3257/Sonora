import { NEUTRAL_DYNAMIC_COLOR, useTheme } from "../../contexts/ThemeContext";

export function Backdrop() {
  const { mode, effectiveAccent, bgImageUrl, bgDim, bgBlur } = useTheme();

  if (mode === "image") {
    if (bgImageUrl) {
      return (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={bgImageUrl}
            alt=""
            className="h-full w-full object-cover"
            style={{ filter: `blur(${bgBlur}px)`, transform: bgBlur > 0 ? "scale(1.05)" : undefined }}
          />
          <div className="absolute inset-0" style={{ backgroundColor: `rgba(18, 18, 18, ${bgDim})` }} />
        </div>
      );
    }

    // Режим картинки без выбранного изображения — нейтральный тёмный фон.
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(to bottom, ${NEUTRAL_DYNAMIC_COLOR} 0%, #121212 100%)`,
        }}
      />
    );
  }

  // dynamic — цвет обложки (или нейтральный графит), gradient — выбранный акцент.
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        background: `linear-gradient(to bottom, ${hexWithAlpha(effectiveAccent, 0.5)} 0%, rgba(18, 18, 18, 0.65) 55%, #121212 100%)`,
      }}
    />
  );
}

function hexWithAlpha(hex: string, alpha: number) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return hex;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
