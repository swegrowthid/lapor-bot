import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";

interface WeekDotsProps {
  challenger: EnrichedReport;
}

export const WeekDots: React.FC<WeekDotsProps> = ({ challenger }) => (
  <div
    className="flex justify-center gap-1"
    aria-label={`${challenger.week_active_days} dari 7 hari aktif minggu ini`}
  >
    {challenger.week_activity.map((active, idx) => (
      <span
        key={`${challenger.user_id}-week-${idx}`}
        className={`h-3 w-3 rounded-full border ${
          active
            ? "border-border bg-positive"
            : "border-border-soft bg-page-sunken"
        }`}
        title={active ? "Aktif" : "Belum aktif"}
      />
    ))}
  </div>
);
