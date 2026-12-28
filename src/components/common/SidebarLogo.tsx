import type { MouseEventHandler } from "react";
import { useI18n } from "../../i18n/I18nContext";

interface SidebarLogoProps {
  onClick?: MouseEventHandler<HTMLButtonElement>;
  collapsed?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * Логотип Sonora: зелёный градиентный «винил» с эквалайзером.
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
      className={`group flex w-full items-center gap-3 rounded-xl px-1 py-1 text-left outline-none transition-all duration-300 focus-visible:ring-2 focus-visible:ring-[#1DB954]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#181818] ${className}`}
    >
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_20%,#3be97a_0%,#1DB954_46%,#0b7a36_100%)] shadow-[0_8px_24px_-8px_rgba(29,185,84,0.9)] ring-1 ring-white/20 transition-all duration-300 group-hover:-rotate-6 group-hover:shadow-[0_0_30px_rgba(29,185,84,0.5)] group-hover:ring-white/40">
        <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-white/30 via-transparent to-black/20 opacity-70" />
        <svg
          viewBox="0 0 32 32"
          className="relative h-6 w-6"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="16"
            cy="16"
            r="11.5"
            stroke="#04220f"
            strokeOpacity="0.16"
            strokeWidth="1.2"
          />
          <rect x="6.2" y="13.6" width="2.4" height="4.8" rx="1.2" fill="#04220f" />
          <rect x="10.4" y="10.5" width="2.4" height="11" rx="1.2" fill="#04220f" />
          <rect x="14.6" y="7" width="2.4" height="18" rx="1.2" fill="#04220f" />
          <rect x="18.8" y="10.8" width="2.4" height="10.4" rx="1.2" fill="#04220f" />
          <rect x="23" y="13.2" width="2.4" height="5.6" rx="1.2" fill="#04220f" />
        </svg>
      </span>

      {!collapsed && (
        <span className="min-w-0">
          <span className="block truncate text-[19px] font-black leading-none tracking-tight text-white transition-all duration-300 group-hover:[text-shadow:0_0_20px_rgba(29,185,84,0.55)]">
            Sonora
          </span>
          <span className="mt-1 block truncate text-[9px] font-semibold uppercase tracking-[0.24em] text-[#8a8a8a] transition-colors duration-300 group-hover:text-[#1DB954]">
            {subtitle}
          </span>
        </span>
      )}
    </button>
  );
}
