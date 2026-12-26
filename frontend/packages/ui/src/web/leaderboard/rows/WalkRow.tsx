import React from "react";
import type { EnrichedReport, WalkTab } from "@lapor-bot/shared";
import { formatDistanceID, formatStepsID } from "@lapor-bot/shared";
import { RankBadge } from "../RankBadge";
import { ChallengerCell } from "../ChallengerCell";
import { JobCell } from "../JobCell";

interface WalkRowProps {
  challenger: EnrichedReport;
  rank: number;
  rowClass: string;
  walkTab: WalkTab;
  onSelectChallenger: (challenger: EnrichedReport) => void;
}

export const WalkRow: React.FC<WalkRowProps> = ({
  challenger,
  rank,
  rowClass,
  walkTab,
  onSelectChallenger,
}) => {
  const isDistance = walkTab === "distance";
  const format = isDistance ? formatDistanceID : formatStepsID;
  const unit = isDistance ? "km" : "langkah";
  const weekValue = isDistance
    ? (challenger.week_walk_distance_km ?? 0)
    : (challenger.week_walk_steps ?? 0);
  const seasonValue = isDistance
    ? (challenger.seasonal_walk_distance_km ?? 0)
    : (challenger.seasonal_walk_steps ?? 0);
  const totalValue = isDistance
    ? (challenger.walk_distance_total_km ?? 0)
    : (challenger.walk_steps_total ?? 0);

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
