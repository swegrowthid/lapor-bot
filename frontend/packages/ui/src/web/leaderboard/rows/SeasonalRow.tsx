import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { useLanguage, useTranslation } from "@lapor-bot/i18n";
import { formatNumber } from "@lapor-bot/shared";
import { RankBadge } from "../RankBadge";
import { ChallengerCell } from "../ChallengerCell";
import { JobCell } from "../JobCell";
import { StreakCell } from "../StreakCell";
import { ProgressBar } from "../ProgressBar";
import { Snowflake } from "lucide-react";

interface SeasonalRowProps {
  challenger: EnrichedReport;
  rank: number;
  rowClass: string;
  onSelectChallenger: (challenger: EnrichedReport) => void;
}

export const SeasonalRow: React.FC<SeasonalRowProps> = ({
  challenger,
  rank,
  rowClass,
  onSelectChallenger,
}) => {
  const { t } = useTranslation();
  const { locale } = useLanguage();

  return (
    <tr onClick={() => onSelectChallenger(challenger)} className={rowClass}>
      <td className="py-3 px-3 lg:px-2.5 align-middle">
        <div className="flex justify-center">
          <RankBadge rank={rank} />
        </div>
      </td>
      <ChallengerCell
        challenger={challenger}
        onSelect={() => onSelectChallenger(challenger)}
      />
      <JobCell challenger={challenger} />
      <td className="whitespace-nowrap py-3 px-3 lg:px-2.5 align-middle text-right">
        <span className="text-sm font-bold text-ink">
          {challenger.rank_icon} {challenger.rank_name}
        </span>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right">
        <StreakCell weeks={challenger.streak} />
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        <span className="font-sans text-sm font-bold text-ink tabular-nums">
          {challenger.seasonal_activity_count}
        </span>
        <span className="text-xs text-ink-muted">
          {" "}
          {t("leaderboard.units.days")}
        </span>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        <span className="font-sans text-sm text-ink-soft tabular-nums">
          {challenger.seasonal_max_streak}
        </span>
        <span className="text-xs text-ink-muted">
          {" "}
          {t("leaderboard.units.best")}
        </span>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right">
        {challenger.streak_freezes > 0 ? (
          <span
            className="inline-flex items-center justify-end gap-1 font-sans text-sm font-bold text-info tabular-nums"
            title={t("leaderboard.streak.freezeLeft", {
              count: challenger.streak_freezes,
            })}
          >
            <Snowflake size={12} aria-hidden="true" />
            {challenger.streak_freezes}
          </span>
        ) : (
          <span className="text-sm text-ink-faint">-</span>
        )}
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle">
        <div className="flex justify-end">
          <ProgressBar
            progress={challenger.season_rank_progress}
            valueLabel={t("leaderboard.progress.points", {
              count: formatNumber(challenger.seasonal_points, locale),
            })}
          />
        </div>
      </td>
    </tr>
  );
};
