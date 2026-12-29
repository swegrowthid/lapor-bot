import { useEffect, useRef, useState } from "react";
import { Check, Languages } from "lucide-react";
import {
  SUPPORTED_LANGUAGES,
  languageName,
  useLanguage,
  useTranslation,
} from "@lapor-bot/i18n";

/** Language menu with one option per supported language. */
export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const label = t("common.language.label");

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        className="brutal-press flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-none border border-border bg-panel px-2.5 text-ink shadow-sm hover:bg-panel-raised"
      >
        <Languages size={17} aria-hidden="true" />
        <span className="label-mono hidden text-[11px] font-bold sm:inline">
          {language.toUpperCase()}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label={label}
          className="absolute right-0 top-full z-50 mt-1.5 min-w-48 rounded-none border border-border bg-panel p-1 shadow-md"
        >
          {SUPPORTED_LANGUAGES.map((item) => {
            const active = item === language;
            return (
              <button
                key={item}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                lang={item}
                onClick={() => {
                  setLanguage(item);
                  setOpen(false);
                }}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-none px-3 text-left text-sm font-bold ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink hover:bg-panel-raised"
                }`}
              >
                {languageName(item)}
                {active && <Check size={15} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
