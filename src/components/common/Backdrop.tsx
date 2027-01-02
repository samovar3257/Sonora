import { NEUTRAL_DYNAMIC_COLOR, useTheme } from "../../contexts/ThemeContext";
import { withAlpha } from "../../utils/color";

export function Backdrop() {
  const {
    backgroundMode,
    backdropAccent,
    coverUrl,
    bgImageUrl,
    bgDim,
    bgBlur,
  } = useTheme();

  // Чистый тёмный (OLED / Minimal): сплошной чёрный без градиентов и размытия.
  if (backgroundMode === "oled") {
    return <div className="pointer-events-none absolute inset-0 bg-black" aria-hidden="true" />;
  }

  // Размытая обложка (Blur): крупная сильно размытая обложка под тёмным затемнением.
  if (backgroundMode === "blur") {
    return (
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0a0a0a]"
        aria-hidden="true"
      >
        {coverUrl ? (
          <img
            key={coverUrl}
            src={coverUrl}
            alt=""
            className="absolute inset-0 h-full w-full scale-[1.35] object-cover"
            style={{ filter: "blur(64px) saturate(1.35)" }}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at 30% 20%, ${withAlpha(backdropAccent, 0.4)} 0%, transparent 62%)`,
            }}
          />
        )}
        {/* Затемнение, чтобы текст и обложки в списке оставались читаемыми. */}
        <div className="absolute inset-0 bg-black/50" />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgba(0, 0, 0, 0.25) 0%, rgba(10, 10, 10, 0.55) 55%, #0a0a0a 100%)",
          }}
        />
      </div>
    );
  }

  if (backgroundMode === "image") {
    if (bgImageUrl) {
      return (
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <img
            src={bgImageUrl}
            alt=""
            className="h-full w-full object-cover"
            style={{
              filter: `blur(${bgBlur}px)`,
              transform: bgBlur > 0 ? "scale(1.05)" : undefined,
            }}
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: `rgba(18, 18, 18, ${bgDim})` }}
          />
        </div>
      );
    }

    // Режим картинки без выбранного изображения — нейтральный тёмный фон.
    return (
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background: `linear-gradient(to bottom, ${NEUTRAL_DYNAMIC_COLOR} 0%, #121212 100%)`,
        }}
      />
    );
  }

  // adaptive — адаптивный градиент под цвета обложки (или акцента, если обложки нет).
  return (
    <div
      className="pointer-events-none absolute inset-0"
      aria-hidden="true"
      style={{
        background: `linear-gradient(to bottom, ${withAlpha(backdropAccent, 0.5)} 0%, rgba(18, 18, 18, 0.65) 55%, #121212 100%)`,
      }}
    />
  );
}
