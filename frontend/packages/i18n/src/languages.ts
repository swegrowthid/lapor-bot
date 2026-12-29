export const SUPPORTED_LANGUAGES = ["id", "en"] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = "id";

export const LANGUAGE_STORAGE_KEY = "lapor-bot-language";

const LANGUAGE_NAMES: Record<Language, string> = {
  id: "Bahasa Indonesia",
  en: "English",
};

export function languageName(language: Language): string {
  return LANGUAGE_NAMES[language];
}

const INTL_LOCALES: Record<Language, string> = {
  id: "id-ID",
  en: "en-US",
};

/** BCP 47 locale for Intl.NumberFormat and Intl.DateTimeFormat. */
export function intlLocale(language: Language): string {
  return INTL_LOCALES[language];
}

/** Maps a raw i18next language tag to its Intl locale. */
export function intlLocaleFor(tag: string | null | undefined): string {
  return intlLocale(normalizeLanguage(tag) ?? DEFAULT_LANGUAGE);
}

/** Maps a BCP 47 tag such as "en-US" to a supported language. */
export function normalizeLanguage(
  tag: string | null | undefined,
): Language | null {
  if (!tag) return null;
  const base = tag.toLowerCase().split(/[-_]/)[0];
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(base)
    ? (base as Language)
    : null;
}

export interface LanguageStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): LanguageStorage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function readStoredLanguage(
  storage: LanguageStorage | null = defaultStorage(),
): Language | null {
  if (!storage) return null;
  try {
    return normalizeLanguage(storage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeStoredLanguage(
  language: Language,
  storage: LanguageStorage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage unavailable (private mode) - the choice stays in memory.
  }
}

function browserLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  if (navigator.languages?.length) return navigator.languages;
  return navigator.language ? [navigator.language] : [];
}

/**
 * Resolution order: saved choice, then the first browser preference the app
 * supports, then the product default (Indonesian).
 */
export function detectLanguage(
  storage: LanguageStorage | null = defaultStorage(),
  preferredLanguages: readonly string[] = browserLanguages(),
): Language {
  const saved = readStoredLanguage(storage);
  if (saved) return saved;

  for (const tag of preferredLanguages) {
    const match = normalizeLanguage(tag);
    if (match) return match;
  }
  return DEFAULT_LANGUAGE;
}
