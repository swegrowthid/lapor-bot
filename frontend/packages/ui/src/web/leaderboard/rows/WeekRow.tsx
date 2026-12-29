import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";
import { RankBadge } from "../RankBadge";
import { ChallengerCell } from "../ChallengerCell";
import { JobCell } from "../JobCell";
import { StreakCell } from "../StreakCell";
import { WeekDots } from "../WeekDots";

interface WeekRowProps {
  challenger: EnrichedReport;
  rank: number;
  rowClass: string;
  onSelectChallenger: (challenger: EnrichedReport) => void;
}

export const WeekRow: React.FC<WeekRowProps> = ({
  challenger,
  rank,
  rowClass,
  onSelectChallenger,
}) => {
  const { t } = useTranslation();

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
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        <span className="font-sans text-sm font-bold text-ink tabular-nums">
          {challenger.week_active_days}
        </span>
        <span className="text-xs text-ink-muted">
          {" "}
          {t("leaderboard.week.ofSevenDays")}
        </span>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle">
        <div className="flex justify-center">
          <WeekDots challenger={challenger} />
        </div>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle">
        <div className="flex justify-end">
          <StreakCell weeks={challenger.streak} />
        </div>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        <span className="font-sans text-sm font-bold text-ink tabular-nums">
          {challenger.estimated_weekly_points}
        </span>
        <span className="text-xs text-ink-muted">
          {" "}
          {t("leaderboard.units.pointsEstimated")}
        </span>
      </td>
    </tr>
  );
};
