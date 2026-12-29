import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import { detectLanguage, normalizeLanguage, type Language } from "./languages";
import { en } from "./locales/en";
import { id } from "./locales/id";

export const defaultNS = "translation" as const;

const resources = {
  en: { translation: en },
  id: { translation: id },
};

function applyDocumentLanguage(language: Language): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
}

i18next.use(initReactI18next).init({
  resources,
  lng: detectLanguage(),
  fallbackLng: "id",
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

applyDocumentLanguage(normalizeLanguage(i18next.resolvedLanguage) ?? "id");

i18next.on("languageChanged", (language) => {
  applyDocumentLanguage(normalizeLanguage(language) ?? "id");
});
