import React from "react";
import { useTranslation } from "@lapor-bot/i18n";

interface QuestBadgeProps {
  completed: number;
  sideQuests: number;
}

export const QuestBadge: React.FC<QuestBadgeProps> = ({
  completed,
  sideQuests,
}) => {
  const { t } = useTranslation();

  if (completed === 0 && sideQuests === 0) {
    return (
      <span
        className="font-mono text-sm text-ink-faint"
        aria-label={t("leaderboard.quest.none")}
      >
        -
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-0.5">
      {completed > 0 && (
        <span className="inline-flex items-center gap-1 font-mono text-sm font-bold text-positive tabular-nums">
          <span aria-hidden="true">🎯</span> {completed}
          <span className="text-xs font-normal text-ink-muted">
            {t("leaderboard.quest.goals")}
          </span>
        </span>
      )}
      {sideQuests > 0 && (
        <span className="inline-flex items-center gap-1 font-mono text-sm font-bold text-info tabular-nums">
          <span aria-hidden="true">⚡</span> {sideQuests}
          <span className="text-xs font-normal text-ink-muted">
            {t("leaderboard.quest.sideQuests")}
          </span>
        </span>
      )}
    </div>
  );
};
