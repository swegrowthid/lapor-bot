import React from "react";
import { CalendarDays, Flame } from "lucide-react";
import { useLanguage, useTranslation } from "@lapor-bot/i18n";
import { formatNumber, type EnrichedReport } from "@lapor-bot/shared";
import { RankBadge } from "./leaderboard/RankBadge";
import { JobIcon } from "./JobIcon";

interface ChallengerCardProps {
  challenger: EnrichedReport;
  rank: number;
  onClick: () => void;
}

export const ChallengerCard: React.FC<ChallengerCardProps> = ({
  challenger,
  rank,
  onClick,
}) => {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const progress = challenger.season_rank_progress;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t("dashboard.card.ariaLabel", {
        name: challenger.name,
        rank: rank + 1,
        points: formatNumber(challenger.seasonal_points, locale),
        streak: challenger.streak,
      })}
      className="brutal-press relative flex h-full w-full flex-col rounded-lg border border-border bg-panel p-4 text-left shadow-sm hover:border-border-strong hover:shadow-md focus-visible:outline-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <RankBadge rank={rank} />
          <span className="label-mono truncate text-ink-muted">
            {challenger.rank_icon} {challenger.rank_name}
          </span>
        </div>
        {challenger.is_active_today && (
          <span className="label-mono shrink-0 rounded-none border border-border bg-lime px-1.5 py-0.5 text-[10px] text-on-fill">
            {t("dashboard.card.activeToday")}
          </span>
        )}
      </div>

      <h3 className="mt-3 truncate text-base font-bold tracking-tight text-ink">
        {challenger.name}
      </h3>
      <div className="mt-1">
        <span className="label-mono inline-flex items-center gap-1 rounded-none border border-border bg-panel-raised px-1.5 py-0.5 text-[10px] text-ink-soft">
          <JobIcon
            jobId={challenger.job_class}
            fallbackIcon={challenger.job_icon}
            className="h-3.5 w-3.5"
          />{" "}
          {challenger.job_name}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border-soft pt-3">
        <div>
          <p className="flex items-center gap-1 font-mono text-sm font-bold text-ink tabular-nums">
            <Flame
              size={12}
              aria-hidden="true"
              className={
                challenger.streak > 0 ? "text-positive" : "text-ink-faint"
              }
            />
            {challenger.streak}
          </p>
          <p className="text-[11px] text-ink-muted">
            {t("dashboard.card.streakWeeks")}
          </p>
        </div>
        <div>
          <p className="flex items-center gap-1 font-mono text-sm font-bold text-ink tabular-nums">
            <CalendarDays size={12} aria-hidden="true" />
            {formatNumber(challenger.seasonal_activity_count, locale)}
          </p>
          <p className="text-[11px] text-ink-muted">
            {t("dashboard.card.activeDays")}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm font-bold text-ink tabular-nums">
            {formatNumber(challenger.seasonal_points, locale)}
          </p>
          <p className="text-[11px] text-ink-muted">
            {t("dashboard.card.seasonPoints")}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <div className="h-2 overflow-hidden rounded-full border border-border bg-page-sunken">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <p className="mt-1 text-[11px] text-ink-muted">
          {progress.is_max
            ? t("dashboard.card.maxRank")
            : t("dashboard.card.pointsToNext", {
                points: formatNumber(progress.remaining, locale),
                next: progress.next_name,
              })}
        </p>
      </div>
    </button>
  );
};
