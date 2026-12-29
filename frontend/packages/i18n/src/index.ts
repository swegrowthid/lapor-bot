import "./i18next-types";
import "./i18n";

export { useTranslation } from "react-i18next";
export type { TFunction } from "i18next";
export { useLanguage } from "./use-language";
export type { UseLanguageResult } from "./use-language";
export {
  SUPPORTED_LANGUAGES,
  languageName,
  intlLocaleFor,
} from "./languages";
export type { Language } from "./languages";
export type { Translation } from "./locales/en";
