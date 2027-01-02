/** Превращает #rgb / #rrggbb в rgba(). Для неизвестных значений — зелёный акцент. */
export function withAlpha(color: string, alpha: number): string {
  const value = color.trim();
  const short = /^#?([a-f\d])([a-f\d])([a-f\d])$/i.exec(value);
  const full = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(value);

  if (short) {
    const r = parseInt(short[1] + short[1], 16);
    const g = parseInt(short[2] + short[2], 16);
    const b = parseInt(short[3] + short[3], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  if (full) {
    const r = parseInt(full[1], 16);
    const g = parseInt(full[2], 16);
    const b = parseInt(full[3], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return `rgba(29, 185, 84, ${alpha})`;
}

/**
 * Приводит цвет к виду `#rrggbb` (нижний регистр).
 * Понимает `#rgb`, `#rrggbb` и значение без `#`. Для некорректных значений — null.
 */
export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let hex = value.trim().toLowerCase();
  if (!hex.startsWith("#")) hex = `#${hex}`;
  if (/^#[0-9a-f]{3}$/.test(hex)) {
    hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
}

/** Относительная яркость цвета (WCAG) от 0 до 1. */
export function relativeLuminance(color: string): number {
  const hex = normalizeHex(color) ?? "#1db954";
  const channels = [1, 3, 5].map((offset) => {
    const srgb = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * Подбирает цвет текста/иконок поверх акцентной заливки:
 * тёмный — для светлых цветов (изумруд, янтарь, бирюза), белый — для тёмных (индиго, малиновый).
 */
export function readableOnColor(color: string): string {
  return relativeLuminance(color) < 0.2 ? "#ffffff" : "#0b0b0b";
}
