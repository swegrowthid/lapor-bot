import React from "react";
import type { TierProgress } from "@lapor-bot/shared";

type Tone = "gold" | "blue" | "red" | "green";

interface ProgressBarProps {
  progress: TierProgress;
  valueLabel: string;
  tone?: Tone;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  valueLabel,
}) => (
  <div className="min-w-[130px]">
    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
      <span className="font-semibold text-ink">{valueLabel}</span>
      {progress.is_max ? (
        <span className="font-medium text-positive">Maksimal</span>
      ) : (
        <span className="whitespace-nowrap">
          {progress.next_icon} {progress.remaining} lagi
        </span>
      )}
    </div>
    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-page-sunken">
      <div
        className="h-full rounded-full bg-accent transition-all duration-300"
        style={{ width: `${progress.percent}%` }}
      />
    </div>
  </div>
);
