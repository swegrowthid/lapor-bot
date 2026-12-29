import { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";
import { useTranslation } from "@lapor-bot/i18n";

export function MotivationBanner() {
  const { t } = useTranslation();
  const [quote, setQuote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/motivation")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.quote) setQuote(data.quote);
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!quote) return null;

  return (
    <div className="animate-fade-in rounded-lg border border-border bg-panel px-5 py-4 shadow-sm">
      <p className="flex items-center gap-2 text-ink-muted">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-border bg-yellow text-on-fill shadow-sm">
          <Sparkles size={14} aria-hidden="true" />
        </span>
        <span className="label-mono">{t("dashboard.motivation.label")}</span>
      </p>
      <p className="text-sm text-ink-soft mt-1.5">&ldquo;{quote}&rdquo;</p>
    </div>
  );
}
