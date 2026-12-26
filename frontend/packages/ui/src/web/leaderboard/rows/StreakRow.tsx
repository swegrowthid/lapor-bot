import React from "react";
import type { EnrichedReport, StreakTab } from "@lapor-bot/shared";
import { currentDailyStreak, longestDailyStreak } from "@lapor-bot/shared";
import { RankBadge } from "../RankBadge";
import { ChallengerCell } from "../ChallengerCell";
import { JobCell } from "../JobCell";
import { getStreakStatus } from "@lapor-bot/shared";

interface StreakRowProps {
  challenger: EnrichedReport;
  rank: number;
  rowClass: string;
  streakTab: StreakTab;
  onSelectChallenger: (challenger: EnrichedReport) => void;
}

function numCell(value: string | number, unit: string, strong = true) {
  return (
    <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
      <span
        className={`font-sans text-sm tabular-nums ${strong ? "font-bold text-ink" : "text-ink-soft"}`}
      >
        {value}
      </span>
      <span className="text-xs text-ink-muted"> {unit}</span>
    </td>
  );
}

export const StreakRow: React.FC<StreakRowProps> = ({
  challenger,
  rank,
  rowClass,
  streakTab,
  onSelectChallenger,
}) => {
  const daily = streakTab === "daily";
  const current = daily ? currentDailyStreak(challenger) : challenger.streak;
  const best = daily ? longestDailyStreak(challenger) : challenger.max_streak;
  const unit = daily ? "hari" : "minggu";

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
      {numCell(current, `${unit} streak`)}
      {numCell(best, `terbaik`, false)}
      {numCell(challenger.total_active_days, "hari", false)}
      {numCell(challenger.comeback_streak, "comeback", false)}
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        {challenger.centurion_cycles > 0 ? (
          <span className="font-sans text-sm font-bold text-ink tabular-nums">
            {challenger.centurion_cycles}x{" "}
            <span className="text-xs text-ink-muted font-normal">
              centurion
            </span>
          </span>
        ) : (
          <span className="text-sm text-ink-faint">-</span>
        )}
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right">
        <span className="label-mono inline-flex items-center whitespace-nowrap rounded-none border border-border bg-panel-raised px-1.5 py-0.5 text-[10px] text-ink-soft">
          {getStreakStatus(challenger)}
        </span>
      </td>
    </tr>
  );
};
