import React from "react";
import { CalendarDays, Flame } from "lucide-react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { RankBadge } from "./leaderboard/RankBadge";

interface HunterCardProps {
  hunter: EnrichedReport;
  rank: number;
  onClick: () => void;
}

export const HunterCard: React.FC<HunterCardProps> = ({
  hunter,
  rank,
  onClick,
}) => {
  const progress = hunter.season_rank_progress;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${hunter.name}, peringkat ${rank + 1}, ${hunter.seasonal_points} poin, streak ${hunter.streak} minggu`}
      className="relative flex h-full w-full flex-col rounded-lg border border-border bg-panel p-4 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md focus-visible:outline-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <RankBadge rank={rank} />
          <span className="truncate text-xs font-medium text-ink-muted">
            {hunter.rank_icon} {hunter.rank_name}
          </span>
        </div>
        {hunter.is_active_today && (
          <span className="shrink-0 rounded-full bg-positive-soft px-2 py-0.5 text-[10px] font-medium text-positive">
            Aktif hari ini
          </span>
        )}
      </div>

      <h3 className="mt-3 truncate text-base font-semibold text-ink">
        {hunter.name}
      </h3>
      <div className="mt-1">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-page-sunken px-2 py-0.5 text-xs text-ink-soft">
          {hunter.job_icon} {hunter.job_name}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3">
        <div>
          <p className="flex items-center gap-1 text-sm font-semibold text-ink tabular-nums">
            <Flame
              size={12}
              aria-hidden="true"
              className={hunter.streak > 0 ? "text-positive" : "text-ink-faint"}
            />
            {hunter.streak}
          </p>
          <p className="text-[11px] text-ink-muted">minggu streak</p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-sm font-semibold text-ink tabular-nums">
            <CalendarDays size={12} aria-hidden="true" />
            {hunter.seasonal_activity_count}
          </p>
          <p className="text-[11px] text-ink-muted">hari aktif</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold text-ink tabular-nums">
            {hunter.seasonal_points}
          </p>
          <p className="text-[11px] text-ink-muted">poin season</p>
        </div>
      </div>

      <div className="mt-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-page-sunken">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <p className="mt-1 text-[11px] text-ink-muted">
          {progress.is_max
            ? "Peringkat maksimal season ini"
            : `${progress.remaining} poin ke ${progress.next_name}`}
        </p>
      </div>
    </button>
  );
};
