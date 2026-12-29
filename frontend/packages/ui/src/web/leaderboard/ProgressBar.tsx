import React from "react";
import type { TierProgress } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";

type Tone = "gold" | "blue" | "red" | "green";

interface ProgressBarProps {
  progress: TierProgress;
  valueLabel: string;
  tone?: Tone;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  valueLabel,
}) => {
  const { t } = useTranslation();

  return (
    <div className="min-w-[124px]">
      <div className="flex items-center justify-between gap-1.5 text-[11px] text-ink-muted tabular-nums">
        <span className="font-sans font-bold text-ink tabular-nums">
          {valueLabel}
        </span>
        {progress.is_max ? (
          <span className="font-bold text-positive">
            {t("leaderboard.progress.max")}
          </span>
        ) : (
          <span className="whitespace-nowrap text-[10px]">
            {progress.next_icon}{" "}
            {t("leaderboard.progress.remaining", { count: progress.remaining })}
          </span>
        )}
      </div>
      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-border bg-page-sunken">
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
    </div>
  );
};
