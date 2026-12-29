import React from "react";
import { Trophy } from "lucide-react";
import { useTranslation } from "@lapor-bot/i18n";

interface RankBadgeProps {
  rank: number;
}

/** Top 3 get a calm medal pill (gold/silver/bronze); the ordinal itself plus
    the icon carries the rank, so color alone never conveys it. */
export const RankBadge: React.FC<RankBadgeProps> = ({ rank }) => {
  const { t } = useTranslation();

  if (rank < 3) {
    const Medal = rank === 0 ? Trophy : null;
    const tone =
      rank === 0
        ? "bg-gold-soft text-gold"
        : rank === 1
          ? "bg-silver-soft text-silver"
          : "bg-bronze-soft text-bronze";
    const label = t("leaderboard.rank.label", { rank: rank + 1 });
    return (
      <span
        title={label}
        className={`inline-flex h-7 w-7 items-center justify-center gap-1 rounded-none border border-border font-mono text-xs font-bold tabular-nums shadow-xs animate-pop ${tone}`}
      >
        {Medal && <Medal size={13} strokeWidth={2.5} aria-hidden="true" />}
        <span aria-hidden="true">{rank + 1}</span>
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return (
    <span className="font-mono text-sm font-bold text-ink-soft tabular-nums">
      {rank + 1}
    </span>
  );
};
