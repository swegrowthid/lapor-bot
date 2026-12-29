import { useState, useRef, type FormEvent } from "react";
import {
  Send,
  Loader2,
  Dumbbell,
  Footprints,
  Bike,
  Timer,
  Sparkles,
  ChevronDown,
  ScrollText,
  Activity,
} from "lucide-react";
import type { ReportResult } from "@lapor-bot/shared";
import { useLanguage, useTranslation } from "@lapor-bot/i18n";

/** Default payload for an empty quick report. The bot parses Indonesian keywords. */
const DEFAULT_REPORT_MESSAGE = "Olahraga";

export interface QuickReportCallbacks {
  /** date is YYYY-MM-DD for backfill (max 7 days back); omit for today. */
  createReport(message: string, date?: string): Promise<ReportResult>;
  createSidequestReport(activities: string[]): Promise<ReportResult>;
}

function jakartaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

function jakartaMinDate(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  return d.toISOString().slice(0, 10);
}

function formatTanggal(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

interface QuickReportProps {
  /** Called after a successful report to refresh user data. */
  onReported: () => Promise<void>;
  /** Repository-mapped callbacks for API calls. */
  callbacks: QuickReportCallbacks;
  /** Whether the user already reported today. The API only exposes 0 or 1. */
  hasReportedToday: boolean;
}

type QuickChipLabelKey =
  | "personal.quickReport.chips.gym"
  | "personal.quickReport.chips.run"
  | "personal.quickReport.chips.bike"
  | "personal.quickReport.chips.steps5k"
  | "personal.quickReport.chips.walk62km"
  | "personal.quickReport.chips.workout";

const QUICK_CHIPS: {
  labelKey: QuickChipLabelKey;
  icon: typeof Dumbbell;
  message: string;
}[] = [
  { labelKey: "personal.quickReport.chips.gym", icon: Dumbbell, message: "Gym hari ini" },
  { labelKey: "personal.quickReport.chips.run", icon: Footprints, message: "Lari" },
  { labelKey: "personal.quickReport.chips.bike", icon: Bike, message: "Sepeda" },
  {
    labelKey: "personal.quickReport.chips.steps5k",
    icon: Footprints,
    message: "jalan kaki 5000",
  },
  {
    labelKey: "personal.quickReport.chips.walk62km",
    icon: Footprints,
    message: "jalan kaki 8000 langkah 6,2 km",
  },
  {
    labelKey: "personal.quickReport.chips.workout",
    icon: Activity,
    message: "Olahraga",
  },
];

type SidequestQuickLabelKey =
  | "personal.quickReport.quick.walk"
  | "personal.quickReport.quick.pushUp"
  | "personal.quickReport.quick.squat"
  | "personal.quickReport.quick.bike";

const SIDEQUEST_QUICK: {
  labelKey: SidequestQuickLabelKey;
  value: string;
}[] = [
  { labelKey: "personal.quickReport.quick.walk", value: "jalan kaki 4000" },
  { labelKey: "personal.quickReport.quick.pushUp", value: "pushup 15" },
  { labelKey: "personal.quickReport.quick.squat", value: "squat 20" },
  { labelKey: "personal.quickReport.quick.bike", value: "sepeda 5 km" },
];

export function QuickReport({
  onReported,
  callbacks,
  hasReportedToday,
}: QuickReportProps) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const [message, setMessage] = useState("");
  const todayJakarta = jakartaToday();
  const [reportDate, setReportDate] = useState(todayJakarta);
  const isBackfill = reportDate !== todayJakarta;
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);
  const [showSidequest, setShowSidequest] = useState(false);
  const [sidequestInput, setSidequestInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const sidequestRef = useRef<HTMLInputElement>(null);
  const feedbackTimer = useRef<number | null>(null);

  const showFeedback = (text: string, tone: "success" | "error") => {
    setFeedback({ text, tone });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = message.trim();
    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await callbacks.createReport(
        // The bot matches Indonesian activity keywords, so the default payload
        // stays Indonesian like the other quick report messages.
        text || DEFAULT_REPORT_MESSAGE,
        isBackfill ? reportDate : undefined,
      );
      showFeedback(result.message, "success");
      setMessage("");
      setReportDate(todayJakarta);
      inputRef.current?.focus();
      await onReported();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : t("personal.quickReport.sendFailed");
      showFeedback(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSidequestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const value = sidequestInput.trim();
    if (!value) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await callbacks.createSidequestReport([value]);
      showFeedback(result.message, "success");
      setSidequestInput("");
      setShowSidequest(false);
      await onReported();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : t("personal.quickReport.sideQuestFailed");
      showFeedback(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleChipClick = (chipMessage: string) => {
    setMessage(chipMessage);
    inputRef.current?.focus();
  };

  return (
    <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5 mb-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-lg font-bold text-ink flex items-center gap-2">
            <Sparkles className="text-accent" size={18} />
            {isBackfill
              ? t("personal.quickReport.titleBackfill", {
                  date: formatTanggal(reportDate, locale),
                })
              : t("personal.quickReport.titleToday")}
          </h3>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            {isBackfill
              ? t("personal.quickReport.descBackfill")
              : hasReportedToday
                ? t("personal.quickReport.descReported")
                : t("personal.quickReport.descFirst")}
          </p>
        </div>
        <span
          className={`label-mono shrink-0 rounded-none border px-1.5 py-0.5 text-[10px] ${
            hasReportedToday
              ? "border-border bg-lime text-on-fill"
              : "border-border bg-panel-raised text-ink-soft"
          }`}
        >
          {hasReportedToday
            ? t("personal.quickReport.reported")
            : t("personal.quickReport.notReported")}
        </span>
      </div>

      {/* Report date (today by default; past dates backfill max 7 days) */}
      <div className="flex items-center gap-2 mb-3">
        <label
          htmlFor="quick-report-date"
          className="label-mono text-ink-muted shrink-0"
        >
          {t("personal.quickReport.dateLabel")}
        </label>
        <input
          id="quick-report-date"
          type="date"
          value={reportDate}
          min={jakartaMinDate(todayJakarta)}
          max={todayJakarta}
          onChange={(e) => setReportDate(e.target.value || todayJakarta)}
          disabled={submitting}
          className="rounded-none border border-border bg-panel px-3 py-2 text-sm text-ink shadow-sm focus:border-accent transition-colors disabled:opacity-50 min-h-[44px]"
        />
        {isBackfill && (
          <button
            type="button"
            onClick={() => setReportDate(todayJakarta)}
            className="text-xs font-bold text-accent underline-offset-4 hover:underline shrink-0"
          >
            {t("personal.quickReport.backToToday")}
          </button>
        )}
      </div>

      {/* Main report form */}
      <form onSubmit={handleSubmit} className="mb-3">
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <input
              ref={inputRef}
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                isBackfill
                  ? t("personal.quickReport.placeholderBackfill", {
                      date: formatTanggal(reportDate, locale),
                    })
                  : t("personal.quickReport.placeholderToday")
              }
              disabled={submitting}
              className="w-full rounded-none border border-border bg-panel px-3 py-3 text-base text-ink shadow-sm placeholder:text-ink-faint focus:border-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="brutal-press shrink-0 flex items-center gap-2 rounded-none border border-border bg-accent px-4 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:opacity-40 disabled:cursor-not-allowed min-h-[44px]"
          >
            {submitting ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <Send size={16} />
            )}
            {t("personal.quickReport.submit")}
          </button>
        </div>
      </form>

      {/* Quick chips */}
      <div className="flex flex-wrap gap-2 mb-3">
        {QUICK_CHIPS.map((chip) => {
          const Icon = chip.icon;
          return (
            <button
              key={chip.labelKey}
              type="button"
              disabled={submitting}
              onClick={() => handleChipClick(chip.message)}
              className="brutal-press inline-flex items-center gap-1.5 rounded-none border border-border bg-panel px-2.5 py-1.5 text-xs font-bold text-ink shadow-sm hover:bg-panel-raised disabled:opacity-50 min-h-[44px]"
            >
              <Icon size={12} />
              {t(chip.labelKey)}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-ink-muted mb-3">
        {t("personal.quickReport.walkHint")}{" "}
        <span className="text-ink-soft">jalan kaki 8000 langkah 6,2 km</span>
      </p>

      {/* Sidequest expandable section */}
      <div>
        <button
          type="button"
          onClick={() => {
            setShowSidequest((v) => !v);
            if (!showSidequest) {
              setTimeout(() => sidequestRef.current?.focus(), 100);
            }
          }}
          className="flex items-center gap-2 text-xs font-medium text-ink-muted hover:text-ink transition-colors min-h-[44px]"
        >
          <ScrollText size={14} />
          {t("personal.quickReport.sideQuestToggle")}
          <ChevronDown
            size={12}
            className={`transition-transform ${showSidequest ? "rotate-180" : ""}`}
          />
        </button>

        {showSidequest && (
          <div className="mt-3 rounded-lg border border-border bg-panel-raised p-4">
            <p className="text-xs text-ink-muted mb-3">
              {t("personal.quickReport.sideQuestHint")}
            </p>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {SIDEQUEST_QUICK.map((sq) => (
                <button
                  key={sq.labelKey}
                  type="button"
                  disabled={submitting}
                  onClick={() => setSidequestInput(sq.value)}
                  className="rounded-none border border-border bg-panel px-3 py-1 text-xs font-bold text-ink shadow-sm hover:bg-panel-raised transition-colors disabled:opacity-50 min-h-[44px]"
                >
                  {t(sq.labelKey)}
                </button>
              ))}
            </div>

            <form onSubmit={handleSidequestSubmit} className="flex gap-2">
              <input
                ref={sidequestRef}
                type="text"
                value={sidequestInput}
                onChange={(e) => setSidequestInput(e.target.value)}
                placeholder="pushup 15"
                disabled={submitting}
                className="flex-1 min-w-0 rounded-none border border-border bg-panel px-3 py-2 text-base text-ink shadow-sm placeholder:text-ink-faint focus:border-accent transition-colors disabled:opacity-50 min-h-[44px] sm:text-sm"
              />
              <button
                type="submit"
                disabled={submitting || !sidequestInput.trim()}
                className="brutal-press shrink-0 flex items-center gap-1.5 rounded-none border border-border bg-accent px-4 text-xs font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:opacity-40 disabled:cursor-not-allowed min-h-[44px]"
              >
                {submitting ? (
                  <Loader2 className="animate-spin" size={12} />
                ) : (
                  <Timer size={12} />
                )}
                {t("personal.quickReport.sideQuestSubmit")}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Feedback toast */}
      {feedback && (
        <div
          className={`mt-3 rounded-none border border-border p-3 text-xs ${
            feedback.tone === "success"
              ? "bg-positive-soft text-positive"
              : "bg-danger-soft text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}
    </section>
  );
}
