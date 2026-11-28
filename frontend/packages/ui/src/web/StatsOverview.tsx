import React from "react";
import { Users, Flame, Activity, CalendarClock } from "lucide-react";
import type { GlobalSummary } from "@lapor-bot/shared";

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
  accent: "bg-accent-soft text-accent",
  positive: "bg-positive-soft text-positive",
  info: "bg-info-soft text-info",
  gold: "bg-gold-soft text-gold",
};

export const StatsOverview: React.FC<StatsOverviewProps> = ({
  summary,
  loading,
}) => {
  const stats: StatItem[] = [
    {
      key: "hunters",
      label: "Hunter aktif",
      value: loading ? "-" : String(summary?.total_participants ?? 0),
      icon: Users,
      tone: "accent",
    },
    {
      key: "streak",
      label: "Streak aktif",
      value: loading ? "-" : String(summary?.active_streak_count ?? 0),
      icon: Flame,
      tone: "positive",
    },
    {
      key: "workouts",
      label: "Total laporan",
      value: loading ? "-" : String(summary?.total_workouts_logged ?? 0),
      icon: Activity,
      tone: "info",
    },
    {
      key: "season",
      label: `Season ${summary?.current_season ?? 1}`,
      value: loading ? "-" : `Hari ${summary?.current_day ?? 1}`,
      icon: CalendarClock,
      tone: "gold",
    },
  ];

  return (
    <section
      aria-label="Ringkasan season"
      className="grid grid-cols-2 gap-2.5 xl:grid-cols-4"
    >
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.key}
            className="flex items-center gap-3 rounded-lg border border-border bg-panel p-3 shadow-xs md:p-4"
          >
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${TONE_STYLES[stat.tone]}`}
            >
              <Icon size={17} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-lg font-bold leading-tight text-ink tabular-nums md:text-xl">
                {stat.value}
              </span>
              <span className="block truncate text-xs text-ink-muted">
                {stat.label}
              </span>
            </span>
          </div>
        );
      })}
    </section>
  );
};
