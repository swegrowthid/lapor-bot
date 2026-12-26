import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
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
}) => (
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
      <span className="text-xs text-ink-muted"> hari</span>
    </td>
    <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
      <span className="font-sans text-sm text-ink-soft tabular-nums">
        {challenger.seasonal_max_streak}
      </span>
      <span className="text-xs text-ink-muted"> terbaik</span>
    </td>
    <td className="py-3 px-3 lg:px-2.5 align-middle text-right">
      {challenger.streak_freezes > 0 ? (
        <span
          className="inline-flex items-center justify-end gap-1 font-sans text-sm font-bold text-info tabular-nums"
          title={`${challenger.streak_freezes} streak freeze tersisa`}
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
          valueLabel={`${challenger.seasonal_points} poin`}
        />
      </div>
    </td>
  </tr>
);
