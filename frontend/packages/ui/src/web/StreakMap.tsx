import { Flame } from "lucide-react";
import type { CSSProperties } from "react";
import type { DailyActivity } from "@lapor-bot/shared";
import {
  DEFAULT_LANGUAGE,
  intlLocale,
  normalizeLanguage,
  useTranslation,
} from "@lapor-bot/i18n";

const DAY_KEYS = [
  "personal.days.sun",
  "personal.days.mon",
  "personal.days.tue",
  "personal.days.wed",
  "personal.days.thu",
  "personal.days.fri",
  "personal.days.sat",
] as const;

interface LegendLevel {
  labelKey?: "personal.streakMap.rest";
  label?: string;
  className: string;
}

const LEGEND_LEVELS: LegendLevel[] = [
  { labelKey: "personal.streakMap.rest", className: "border-border-soft bg-panel" },
  { label: "1x", className: "border-positive/50 bg-positive-soft" },
  { label: "2x", className: "border-positive bg-positive" },
  { label: "3x+", className: "border-border bg-accent" },
];

interface StreakMapProps {
  dailyActivity: DailyActivity[];
  streakWeeks: number;
  longestDailyStreak: number;
  todayStr: string;
}

function formatDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
  }).format(new Date(`${date}T00:00:00`));
}

function formatMonth(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
  }).format(new Date(`${date}T00:00:00`));
}

function chunkWeeks(days: DailyActivity[]) {
  const weeks: DailyActivity[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }
  return weeks;
}

function intensityLevel(day: DailyActivity) {
  if (!day.active || day.count <= 0) return 0;
  if (day.count >= 3) return 3;
  return day.count;
}

function cellClass(day: DailyActivity, isToday: boolean) {
  const level = intensityLevel(day);
  const base =
    level === 0
      ? "border-border-soft bg-panel text-ink-faint"
      : level === 1
        ? "border-positive/50 bg-positive-soft text-positive"
        : level === 2
          ? "border-positive bg-positive text-accent-fg"
          : "border-border bg-accent text-accent-fg shadow-[2px_2px_0_0_var(--shadow-ink)]";
  return `${base} ${isToday ? "ring-2 ring-yellow ring-offset-2 ring-offset-page-sunken" : ""}`;
}

export function StreakMap({
  dailyActivity,
  streakWeeks,
  longestDailyStreak,
  todayStr,
}: StreakMapProps) {
  const { t, i18n } = useTranslation();
  const locale = intlLocale(normalizeLanguage(i18n.language) ?? DEFAULT_LANGUAGE);
  const activeDays = dailyActivity.filter((day) => day.active).length;
  const weeks = chunkWeeks(dailyActivity);
  const startDate = dailyActivity[0]?.date;
  const endDate = dailyActivity.at(-1)?.date;
  const startDay = startDate
    ? new Date(`${startDate}T00:00:00`).getDay()
    : 0;
  const rowLabels = Array.from(
    { length: 7 },
    (_, index) => t(DAY_KEYS[(startDay + index) % 7]),
  );

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-panel shadow-md">
      <div className="border-b border-border-soft bg-page-sunken p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border bg-yellow text-on-fill shadow-sm">
              <Flame size={20} strokeWidth={2.5} aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-lg font-bold tracking-tight text-ink">
                {t("personal.streakMap.title")}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {t("personal.streakMap.subtitle", {
                  count: dailyActivity.length || 35,
                })}
              </p>
              <p className="label-mono mt-2 text-[10px] text-positive tabular-nums">
                {t("personal.streakMap.activeDays", { count: activeDays })}
              </p>
            </div>
          </div>

          <div className="flex items-stretch gap-2">
            <div className="rounded-none border border-border bg-accent px-3 py-2 text-accent-fg shadow-sm">
              <div className="label-mono text-[10px] opacity-80">
                {t("personal.streakMap.weeklyStreak")}
              </div>
              <div className="mt-1 text-2xl font-bold leading-none tabular-nums">
                {t("personal.streakMap.weeks", { count: streakWeeks })}
              </div>
            </div>
            <div className="rounded-none border border-border bg-gold-soft px-3 py-2 shadow-sm">
              <div className="label-mono text-[10px] text-gold">
                {t("personal.streakMap.dailyRecord")}
              </div>
              <div className="mt-1 text-2xl font-bold leading-none text-ink tabular-nums">
                {t("personal.streakMap.days", { count: longestDailyStreak })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {dailyActivity.length > 0 ? (
          <div className="overflow-x-auto pb-1">
            <div
              role="group"
              className="inline-flex min-w-full items-start justify-center gap-2 rounded-none border border-border bg-page-sunken p-3 shadow-sm"
              aria-label={t("personal.streakMap.mapAria", {
                days: dailyActivity.length,
                active: activeDays,
              })}
            >
              <div className="flex shrink-0 flex-col gap-[6px]">
                <div className="h-4" aria-hidden="true" />
                {rowLabels.map((label, index) => (
                  <div
                    key={`${label}-${index}`}
                    className="flex h-6 w-7 items-center justify-center"
                  >
                    <span className="label-mono text-[9px] text-ink-muted">
                      {label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="stagger-children flex items-start gap-[6px]">
                {weeks.map((week, weekIndex) => {
                  const activeInWeek = week.filter((day) => day.active).length;
                  const firstDate = week[0]?.date;
                  const previousFirstDate = weeks[weekIndex - 1]?.[0]?.date;
                  const showMonth =
                    !!firstDate &&
                    (!previousFirstDate ||
                      formatMonth(firstDate, locale) !==
                        formatMonth(previousFirstDate, locale));
                  const weekProgress = Math.round((activeInWeek / 7) * 100);

                  return (
                    <div
                      key={`week-${week[0]?.date ?? weekIndex}`}
                      style={{ "--stagger-i": weekIndex } as CSSProperties}
                      className="flex animate-fade-in-up flex-col items-center gap-[6px]"
                    >
                      <div
                        className="label-mono h-4 w-full text-[9px] leading-none text-ink-muted"
                        aria-hidden="true"
                      >
                        {showMonth && firstDate
                          ? formatMonth(firstDate, locale)
                          : ""}
                      </div>

                      {week.map((day) => {
                        const level = intensityLevel(day);
                        const isToday = day.date === todayStr;
                        const dateLabel = `${formatDate(day.date, locale)}${isToday ? t("personal.streakMap.todaySuffix") : ""}`;
                        const label = day.active
                          ? t("personal.streakMap.report", {
                              date: dateLabel,
                              count: day.count,
                            })
                          : t("personal.streakMap.restReport", {
                              date: dateLabel,
                            });
                        return (
                          <span
                            key={day.date}
                            role="img"
                            aria-label={label}
                            title={label}
                            className={`relative flex h-6 w-6 items-center justify-center border text-[9px] font-bold leading-none transition-transform duration-150 hover:z-10 hover:scale-110 hover:-rotate-2 motion-reduce:transition-none ${cellClass(day, isToday)}`}
                          >
                            {level > 0 ? (
                              level === 3 ? (
                                "3+"
                              ) : (
                                level
                              )
                            ) : isToday ? (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 bg-ink-faint"
                              />
                            ) : null}
                          </span>
                        );
                      })}

                      <div
                        className="mt-0.5 h-1.5 w-full overflow-hidden border border-border-soft bg-panel"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full bg-positive"
                          style={{ width: `${weekProgress}%` }}
                        />
                      </div>
                      <span
                        className={`text-[8px] leading-none tabular-nums ${
                          activeInWeek > 0 ? "text-positive" : "text-ink-muted"
                        }`}
                      >
                        {activeInWeek}/7
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            {t("personal.streakMap.empty")}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
          <div className="label-mono text-[10px] text-ink-soft tabular-nums">
            {startDate ? formatDate(startDate, locale) : "-"} →{" "}
            {endDate ? formatDate(endDate, locale) : "-"}
          </div>
          <div
            className="flex flex-wrap items-center gap-2"
            aria-label={t("personal.streakMap.legendLabel")}
          >
            {LEGEND_LEVELS.map((item) => (
              <span
                key={item.labelKey ?? item.label}
                className="flex items-center gap-1.5"
              >
                <span
                  aria-hidden="true"
                  className={`h-3 w-3 border ${item.className}`}
                />
                <span className="label-mono text-[9px]">
                  {item.labelKey ? t(item.labelKey) : item.label}
                </span>
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-3 w-3 border border-border-soft bg-panel ring-2 ring-yellow"
              />
              <span className="label-mono text-[9px]">
                {t("personal.streakMap.today")}
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
