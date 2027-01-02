import type { MouseEventHandler } from "react";
import { useI18n } from "../../i18n/I18nContext";

interface SidebarLogoProps {
  onClick?: MouseEventHandler<HTMLButtonElement>;
  collapsed?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * Логотип Sonora: градиентный «винил» с эквалайзером, окрашенный в акцентный цвет.
 * Кликабельный — удобно использовать как возврат на главный экран.
 */
export function SidebarLogo({
  onClick,
  collapsed = false,
  subtitle = "OFFLINE MUSIC",
  className = "",
}: SidebarLogoProps) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("backHomeAria")}
      className={`group flex w-full items-center gap-3 rounded-xl px-1 py-1 text-left outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#181818] ${className}`}
    >
      <span
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ring-white/20 transition-all duration-300 group-hover:-rotate-6 group-hover:ring-white/40"
        style={{
          background:
            "radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--accent-color) 72%, white) 0%, var(--accent-color) 46%, color-mix(in srgb, var(--accent-color) 55%, black) 100%)",
          boxShadow:
            "0 8px 24px -8px color-mix(in srgb, var(--accent-color) 85%, transparent)",
        }}
      >
        <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-white/30 via-transparent to-black/20 opacity-70" />
        <svg
          viewBox="0 0 32 32"
          className="relative h-6 w-6"
          fill="none"
          aria-hidden="true"
          style={{ color: "var(--accent-foreground)" }}
        >
          <circle
            cx="16"
            cy="16"
            r="11.5"
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeWidth="1.2"
          />
          <rect x="6.2" y="13.6" width="2.4" height="4.8" rx="1.2" fill="currentColor" />
          <rect x="10.4" y="10.5" width="2.4" height="11" rx="1.2" fill="currentColor" />
          <rect x="14.6" y="7" width="2.4" height="18" rx="1.2" fill="currentColor" />
          <rect x="18.8" y="10.8" width="2.4" height="10.4" rx="1.2" fill="currentColor" />
          <rect x="23" y="13.2" width="2.4" height="5.6" rx="1.2" fill="currentColor" />
        </svg>
      </span>

      {!collapsed && (
        <span className="min-w-0">
          <span className="block truncate text-[19px] font-black leading-none tracking-tight text-white transition-all duration-300 group-hover:[text-shadow:0_0_20px_var(--accent-color)]">
            Sonora
          </span>
          <span className="mt-1 block truncate text-[9px] font-semibold uppercase tracking-[0.24em] text-[#8a8a8a] transition-colors duration-300 group-hover:text-accent">
            {subtitle}
          </span>
        </span>
      )}
    </button>
  );
}
