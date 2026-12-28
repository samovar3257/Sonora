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
