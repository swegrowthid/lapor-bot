import "./i18next-types";
import "./i18n";

export { useTranslation } from "react-i18next";
export { useLanguage } from "./use-language";
export type { UseLanguageResult } from "./use-language";
export {
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
  languageName,
  normalizeLanguage,
  intlLocale,
  intlLocaleFor,
  detectLanguage,
  readStoredLanguage,
  writeStoredLanguage,
  LANGUAGE_STORAGE_KEY,
} from "./languages";
export type { Language, LanguageStorage } from "./languages";
export type { Translation } from "./locales/en";
