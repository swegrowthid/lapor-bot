import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";

interface ChallengerCellProps {
  challenger: EnrichedReport;
  onSelect: () => void;
}

export const ChallengerCell: React.FC<ChallengerCellProps> = ({
  challenger,
  onSelect,
}) => {
  const { t } = useTranslation();
  const activeToday = t("leaderboard.challenger.activeToday");

  return (
    <td className="py-2.5 pl-3 pr-2 lg:pl-2.5 align-middle">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        aria-label={t("leaderboard.challenger.viewProfile", {
          name: challenger.name,
        })}
        className="flex min-h-[44px] items-center gap-2 rounded-none text-left"
      >
        <span className="relative shrink-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-none border border-border bg-accent-soft text-sm font-bold text-accent">
            {challenger.name.charAt(0).toUpperCase()}
          </span>
          {challenger.is_active_today && (
            <span
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border border-border bg-positive"
              title={activeToday}
            >
              <span className="sr-only">{activeToday}</span>
            </span>
          )}
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="block max-w-[9rem] truncate text-sm font-bold text-ink transition-colors group-hover:text-accent">
            {challenger.name}
          </span>
          {challenger.is_active_today && (
            <span className="label-mono shrink-0 rounded-none border border-border bg-lime px-1 py-0.5 text-[10px] text-on-fill">
              {t("leaderboard.challenger.active")}
            </span>
          )}
        </span>
      </button>
    </td>
  );
};
