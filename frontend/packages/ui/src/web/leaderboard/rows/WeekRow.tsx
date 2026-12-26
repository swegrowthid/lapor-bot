import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { RankBadge } from "../RankBadge";
import { HunterCell } from "../HunterCell";
import { JobCell } from "../JobCell";
import { StreakCell } from "../StreakCell";
import { WeekDots } from "../WeekDots";

interface WeekRowProps {
  hunter: EnrichedReport;
  rank: number;
  rowClass: string;
  onSelectHunter: (hunter: EnrichedReport) => void;
}

export const WeekRow: React.FC<WeekRowProps> = ({
  hunter,
  rank,
  rowClass,
  onSelectHunter,
}) => (
  <tr onClick={() => onSelectHunter(hunter)} className={rowClass}>
    <td className="py-3 px-3 lg:px-2.5 align-middle">
      <div className="flex justify-center">
        <RankBadge rank={rank} />
      </div>
    </td>
    <HunterCell hunter={hunter} onSelect={() => onSelectHunter(hunter)} />
    <JobCell hunter={hunter} />
    <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
      <span className="font-sans text-sm font-bold text-ink tabular-nums">
        {hunter.week_active_days}
      </span>
      <span className="text-xs text-ink-muted"> / 7 hari minggu ini</span>
    </td>
    <td className="py-3 px-3 lg:px-2.5 align-middle">
      <div className="flex justify-center">
        <WeekDots hunter={hunter} />
      </div>
    </td>
    <td className="py-3 px-3 lg:px-2.5 align-middle">
      <div className="flex justify-end">
        <StreakCell weeks={hunter.streak} />
      </div>
    </td>
    <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
      <span className="font-sans text-sm font-bold text-ink tabular-nums">
        {hunter.estimated_weekly_points}
      </span>
      <span className="text-xs text-ink-muted"> poin (estimasi)</span>
    </td>
  </tr>
);
