import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  detectLanguage,
  normalizeLanguage,
  type Language,
} from "./languages";
import { en } from "./locales/en";
import { id } from "./locales/id";

export const defaultNS = "translation" as const;

const resources = {
  en: { translation: en },
  id: { translation: id },
};

// Locale-aware number rendering inside translations: "{{count, number}}".
// Plural selection needs a numeric count, so format inside the string and not
// at the call site.
i18next.services.formatter?.add("number", (value, lng, options) =>
  new Intl.NumberFormat(lng ?? DEFAULT_LANGUAGE, options).format(Number(value)),
);

function applyDocumentLanguage(language: Language): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", i18next.t("common.meta.description"));
}

i18next.use(initReactI18next).init({
  resources,
  lng: detectLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: ["id", "en"],
  defaultNS,
  interpolation: {
    // React already escapes rendered values.
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

applyDocumentLanguage(
  normalizeLanguage(i18next.resolvedLanguage) ?? DEFAULT_LANGUAGE,
);

i18next.on("languageChanged", (language) => {
  applyDocumentLanguage(normalizeLanguage(language) ?? DEFAULT_LANGUAGE);
});
