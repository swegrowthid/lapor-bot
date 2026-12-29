import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  intlLocale,
  normalizeLanguage,
  writeStoredLanguage,
  type Language,
} from "./languages";

export interface UseLanguageResult {
  language: Language;
  /** BCP 47 locale for Intl.NumberFormat and Intl.DateTimeFormat. */
  locale: string;
  setLanguage: (language: Language) => void;
}

export function useLanguage(): UseLanguageResult {
  const { i18n } = useTranslation();
  const language = normalizeLanguage(i18n.resolvedLanguage) ?? DEFAULT_LANGUAGE;

  const setLanguage = useCallback(
    (next: Language) => {
      writeStoredLanguage(next);
      void i18n.changeLanguage(next);
    },
    [i18n],
  );

  return { language, locale: intlLocale(language), setLanguage };
}
