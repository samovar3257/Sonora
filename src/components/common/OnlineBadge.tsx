import { useI18n } from "../../i18n/I18nContext";

/** Маленький бейдж «ONLINE» рядом с названием трека, играющего по ссылке. */
export function OnlineBadge({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full bg-accent/15 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none tracking-[0.12em] text-accent ${className}`}
    >
      {t("onlineBadge")}
    </span>
  );
}
