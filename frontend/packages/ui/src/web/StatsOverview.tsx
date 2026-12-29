import React from "react";
import { Users, Flame, Activity, CalendarClock } from "lucide-react";
import { useLanguage, useTranslation } from "@lapor-bot/i18n";
import { formatNumber, type GlobalSummary } from "@lapor-bot/shared";

interface StatsOverviewProps {
  summary: GlobalSummary | null;
  loading: boolean;
}

type StatTone = "accent" | "positive" | "info" | "gold";

interface StatItem {
  key: string;
  label: string;
  value: string;
  icon: React.ElementType;
  tone: StatTone;
}

const TONE_STYLES: Record<StatTone, string> = {
  accent: "bg-cyan text-on-fill",
  positive: "bg-yellow text-on-fill",
  info: "bg-pink text-on-fill",
  gold: "bg-lime text-on-fill",
};

export const StatsOverview: React.FC<StatsOverviewProps> = ({
  summary,
  loading,
}) => {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const stats: StatItem[] = [
    {
      key: "challengers",
      label: t("dashboard.stats.activeChallengers"),
      value: loading ? "-" : formatNumber(summary?.total_participants ?? 0, locale),
      icon: Users,
      tone: "accent",
    },
    {
      key: "streak",
      label: t("dashboard.stats.activeStreaks"),
      value: loading ? "-" : formatNumber(summary?.active_streak_count ?? 0, locale),
      icon: Flame,
      tone: "positive",
    },
    {
      key: "workouts",
      label: t("dashboard.stats.totalReports"),
      value: loading ? "-" : formatNumber(summary?.total_workouts_logged ?? 0, locale),
      icon: Activity,
      tone: "info",
    },
    {
      key: "season",
      label: t("dashboard.stats.season", {
        season: summary?.current_season ?? 1,
      }),
      value: loading
        ? "-"
        : t("dashboard.stats.day", { day: summary?.current_day ?? 1 }),
      icon: CalendarClock,
      tone: "gold",
    },
  ];

  return (
    <section
      aria-label={t("dashboard.stats.sectionLabel")}
      className="grid grid-cols-2 gap-2.5 xl:grid-cols-4"
    >
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.key}
            className="flex items-center gap-3 rounded-lg border border-border bg-panel p-3 shadow-sm md:p-4"
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border shadow-sm ${TONE_STYLES[stat.tone]}`}
            >
              <Icon size={17} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-lg font-bold leading-tight text-ink tabular-nums md:text-xl">
                {stat.value}
              </span>
              <span className="label-mono block leading-tight text-ink-muted">
                {stat.label}
              </span>
            </span>
          </div>
        );
      })}
    </section>
  );
};
