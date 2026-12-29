import React from "react";
import type { EnrichedReport, AttributeTab } from "@lapor-bot/shared";
import { getAttributeAverage, getAttributeValue } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";
import { RankBadge } from "../RankBadge";
import { ChallengerCell } from "../ChallengerCell";
import { JobCell } from "../JobCell";
import { AttributeBar } from "../AttributeBar";

interface AttributeRowProps {
  challenger: EnrichedReport;
  rank: number;
  rowClass: string;
  attributeTab: AttributeTab;
  onSelectChallenger: (challenger: EnrichedReport) => void;
}

export const AttributeRow: React.FC<AttributeRowProps> = ({
  challenger,
  rank,
  rowClass,
  attributeTab,
  onSelectChallenger,
}) => {
  const { t } = useTranslation();
  const isOverall = attributeTab === "overall";
  const primaryValue = isOverall
    ? getAttributeAverage(challenger)
    : getAttributeValue(challenger, attributeTab);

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
      <td className="py-3 px-3 lg:px-2.5 align-middle">
        <AttributeBar
          value={primaryValue}
          label={
            isOverall
              ? t("leaderboard.attribute.average")
              : attributeTab.charAt(0).toUpperCase() + attributeTab.slice(1)
          }
        />
      </td>
      {(["str", "sta", "agi", "vit", "end", "luk"] as const).map((key) => (
        <td
          key={key}
          className="py-3 px-3 lg:px-2.5 align-middle text-right tabular-nums"
        >
          <span
            className={`font-sans text-sm tabular-nums ${
              key === attributeTab ? "font-bold text-ink" : "text-ink-soft"
            }`}
          >
            {challenger[key]}
          </span>
        </td>
      ))}
    </tr>
  );
};
