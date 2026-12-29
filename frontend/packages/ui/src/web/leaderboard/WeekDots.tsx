import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";

interface WeekDotsProps {
  challenger: EnrichedReport;
}

export const WeekDots: React.FC<WeekDotsProps> = ({ challenger }) => {
  const { t } = useTranslation();

  return (
    <div
      className="flex justify-center gap-1"
      aria-label={t("leaderboard.week.activeDays", {
        count: challenger.week_active_days,
      })}
    >
      {challenger.week_activity.map((active, idx) => (
        <span
          key={`${challenger.user_id}-week-${idx}`}
          className={`h-3 w-3 rounded-full border ${
            active
              ? "border-border bg-positive"
              : "border-border-soft bg-page-sunken"
          }`}
          title={
            active ? t("leaderboard.week.active") : t("leaderboard.week.inactive")
          }
        />
      ))}
    </div>
  );
};
