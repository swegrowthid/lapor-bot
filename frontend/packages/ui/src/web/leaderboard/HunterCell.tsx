import React from "react";
import type { EnrichedReport } from "@lapor-bot/shared";

interface HunterCellProps {
  hunter: EnrichedReport;
  onSelect: () => void;
}

export const HunterCell: React.FC<HunterCellProps> = ({ hunter, onSelect }) => (
  <td className="py-2.5 pl-3 pr-2 align-middle">
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      aria-label={`Lihat profil ${hunter.name}`}
      className="flex min-h-[44px] items-center gap-3 rounded-md text-left"
    >
      <span className="relative shrink-0">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-page-sunken text-sm font-semibold text-ink-soft">
          {hunter.name.charAt(0).toUpperCase()}
        </span>
        {hunter.is_active_today && (
          <span
            className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-panel bg-positive"
            title="Aktif hari ini"
          >
            <span className="sr-only">Aktif hari ini</span>
          </span>
        )}
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="block max-w-[12rem] truncate text-sm font-medium text-ink transition-colors group-hover:text-accent">
          {hunter.name}
        </span>
        {hunter.is_active_today && (
          <span className="shrink-0 rounded-full bg-positive-soft px-1.5 py-0.5 text-[10px] font-medium text-positive">
            Aktif
          </span>
        )}
      </span>
    </button>
  </td>
);
