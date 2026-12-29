import React from "react";
import { Flame } from "lucide-react";
import { useTranslation } from "@lapor-bot/i18n";

interface StreakCellProps {
  weeks: number;
  label?: string;
}

export const StreakCell: React.FC<StreakCellProps> = ({ weeks, label }) => {
  const { t } = useTranslation();

  return (
    <span className="inline-flex items-baseline justify-end gap-1">
      <Flame
        size={14}
        aria-hidden="true"
        className={weeks > 0 ? "text-positive" : "text-ink-faint"}
      />
      <span className="font-sans text-sm font-bold text-ink tabular-nums">
        {weeks}
      </span>
      <span className="text-xs text-ink-muted">
        {label ?? t("leaderboard.units.weeks")}
      </span>
    </span>
  );
};
