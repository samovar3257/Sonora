import { convertFileSrc } from "@tauri-apps/api/core";

const REMOTE_URL_RE = /^(https?:|data:|blob:)/i;

/** Нейтральный графит — используется, если обложки нет или цвет не извлёкся. */
export const NEUTRAL_COVER_COLOR = "#2A2A2A";

interface ColorBucket {
  r: number;
  g: number;
  b: number;
  weight: number;
}

/**
 * Извлекает доминирующий цвет обложки.
 *
 * Пиксели группируются в грубые RGB-корзины; «вес» пикселя выше у насыщенных
 * и средних по светлоте цветов, поэтому тёмные/белые поля обложки не
 * перетягивают результат в серый. Если картинка не загрузилась или не
 * содержит подходящих пикселей — возвращается нейтральный графит.
 */
export function extractDominantColor(
  imagePath: string,
  fallback = NEUTRAL_COVER_COLOR,
): Promise<string> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 32;
          canvas.height = 32;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(fallback);
          ctx.drawImage(img, 0, 0, 32, 32);
          const data = ctx.getImageData(0, 0, 32, 32).data;
          const buckets = new Map<number, ColorBucket>();

          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;

            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const lightness = (max + min) / 2;

            // Пропускаем почти чёрные и почти белые области (поля, тени, блики).
            if (lightness < 20 || lightness > 238) continue;

            const saturation = max === 0 ? 0 : (max - min) / max;
            const weight =
              1 + saturation * 6 + (1 - Math.abs(lightness - 128) / 128) * 2;
            const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
            const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, weight: 0 };

            bucket.r += r * weight;
            bucket.g += g * weight;
            bucket.b += b * weight;
            bucket.weight += weight;
            buckets.set(key, bucket);
          }

          let best: ColorBucket | null = null;
          for (const bucket of buckets.values()) {
            if (!best || bucket.weight > best.weight) best = bucket;
          }
          if (!best || best.weight === 0) return resolve(fallback);

          const r = Math.round(best.r / best.weight);
          const g = Math.round(best.g / best.weight);
          const b = Math.round(best.b / best.weight);
          resolve(
            "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join(""),
          );
        } catch {
          resolve(fallback);
        }
      };
      img.onerror = () => resolve(fallback);
      img.src = REMOTE_URL_RE.test(imagePath.trim())
        ? imagePath
        : convertFileSrc(imagePath);
    } catch {
      resolve(fallback);
    }
  });
}
