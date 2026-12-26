import React from "react";
import type { EnrichedReport, WalkTab } from "@lapor-bot/shared";
import { formatDistanceID, formatStepsID } from "@lapor-bot/shared";
import { RankBadge } from "../RankBadge";
import { HunterCell } from "../HunterCell";
import { JobCell } from "../JobCell";

interface WalkRowProps {
  hunter: EnrichedReport;
  rank: number;
  rowClass: string;
  walkTab: WalkTab;
  onSelectHunter: (hunter: EnrichedReport) => void;
}

export const WalkRow: React.FC<WalkRowProps> = ({
  hunter,
  rank,
  rowClass,
  walkTab,
  onSelectHunter,
}) => {
  const isDistance = walkTab === "distance";
  const format = isDistance ? formatDistanceID : formatStepsID;
  const unit = isDistance ? "km" : "langkah";
  const weekValue = isDistance
    ? (hunter.week_walk_distance_km ?? 0)
    : (hunter.week_walk_steps ?? 0);
  const seasonValue = isDistance
    ? (hunter.seasonal_walk_distance_km ?? 0)
    : (hunter.seasonal_walk_steps ?? 0);
  const totalValue = isDistance
    ? (hunter.walk_distance_total_km ?? 0)
    : (hunter.walk_steps_total ?? 0);

  return (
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
          {format(weekValue)}
        </span>
        <span className="text-xs text-ink-muted"> {unit}</span>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        <span className="font-sans text-sm text-ink-soft tabular-nums">
          {format(seasonValue)}
        </span>
        <span className="text-xs text-ink-muted"> {unit}</span>
      </td>
      <td className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums">
        <span className="font-sans text-sm font-bold text-ink tabular-nums">
          {format(totalValue)}
        </span>
        <span className="text-xs text-ink-muted"> {unit}</span>
      </td>
    </tr>
  );
};
