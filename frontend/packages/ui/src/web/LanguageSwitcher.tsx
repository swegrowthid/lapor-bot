import { Languages } from "lucide-react";
import {
  SUPPORTED_LANGUAGES,
  languageName,
  useLanguage,
  useTranslation,
} from "@lapor-bot/i18n";

interface LanguageSwitcherProps {
  className?: string;
}

/**
 * Toggles between the supported languages. The label names the language the
 * button switches to, so screen readers announce the result of the action.
 */
export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const nextLanguage =
    SUPPORTED_LANGUAGES.find((item) => item !== language) ?? language;
  const label = t("common.language.switchTo", {
    language: languageName(nextLanguage),
  });

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      title={label}
      aria-label={label}
      className={`brutal-press flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-none border border-border bg-panel px-2.5 text-ink shadow-sm hover:bg-panel-raised ${className ?? ""}`}
    >
      <Languages size={17} aria-hidden="true" />
      <span className="label-mono hidden text-[11px] font-bold sm:inline">
        {language.toUpperCase()}
      </span>
    </button>
  );
}
