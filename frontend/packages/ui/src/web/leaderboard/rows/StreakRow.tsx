import React from "react";
import type { EnrichedReport, StreakTab } from "@lapor-bot/shared";
import { currentDailyStreak, longestDailyStreak } from "@lapor-bot/shared";
import { RankBadge } from "../RankBadge";
import { HunterCell } from "../HunterCell";
import { JobCell } from "../JobCell";
import { getStreakStatus } from "@lapor-bot/shared";

interface StreakRowProps {
  hunter: EnrichedReport;
  rank: number;
  rowClass: string;
  streakTab: StreakTab;
  onSelectHunter: (hunter: EnrichedReport) => void;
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
  hunter,
  rank,
  rowClass,
  streakTab,
  onSelectHunter,
}) => {
  const daily = streakTab === "daily";
  const current = daily ? currentDailyStreak(hunter) : hunter.streak;
  const best = daily ? longestDailyStreak(hunter) : hunter.max_streak;
  const unit = daily ? "hari" : "minggu";

  return (
    <tr onClick={() => onSelectHunter(hunter)} className={rowClass}>
      <td className="py-3 px-3 lg:px-2.5 align-middle">
        <div className="flex justify-center">
          <RankBadge rank={rank} />
        </div>
      </td>
      <HunterCell hunter={hunter} onSelect={() => onSelectHunter(hunter)} />
      <JobCell hunter={hunter} />
      {numCell(current, `${unit} streak`)}
      {numCell(best, `terbaik`, false)}
      {numCell(hunter.total_active_days, "hari", false)}
      {numCell(hunter.comeback_streak, "comeback", false)}
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        {hunter.centurion_cycles > 0 ? (
          <span className="font-sans text-sm font-bold text-ink tabular-nums">
            {hunter.centurion_cycles}x{" "}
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
          {getStreakStatus(hunter)}
        </span>
      </td>
    </tr>
  );
};
