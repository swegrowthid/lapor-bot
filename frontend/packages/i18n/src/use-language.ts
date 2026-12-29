import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  normalizeLanguage,
  writeStoredLanguage,
  type Language,
} from "./languages";

export interface UseLanguageResult {
  language: Language;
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

  return { language, setLanguage };
}
