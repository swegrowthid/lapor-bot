import React from "react";
import { createPortal } from "react-dom";
import {
  X,
  Award,
  Shield,
  Heart,
  Zap,
  Swords,
  Flame,
  Trophy,
  Compass,
  Mountain,
  Moon,
  CalendarCheck,
} from "lucide-react";
import { useEffect, useRef } from "react";
import type { EnrichedReport } from "@lapor-bot/shared";
import { clampAttribute } from "@lapor-bot/shared";

interface ProfileModalProps {
  hunter: EnrichedReport | null;
  onClose: () => void;
}

const Section = ({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={`bg-page-sunken border border-border rounded-md p-4 ${className}`}
  >
    <h3 className="text-sm font-semibold text-ink mb-3">{title}</h3>
    {children}
  </div>
);

export const ProfileModal: React.FC<ProfileModalProps> = ({
  hunter,
  onClose,
}) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hunter) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const appRoot = document.getElementById("root");
    appRoot?.setAttribute("inert", "");
    closeRef.current?.focus();

    const focusable = () => {
      const root = dialogRef.current;
      if (!root) return [];
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;

      const items = focusable();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside =
        active instanceof Node && dialogRef.current?.contains(active);

      if (e.shiftKey) {
        if (!inside || active === first) {
          e.preventDefault();
          last.focus();
        }
        return;
      }
      if (!inside || active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
      appRoot?.removeAttribute("inert");
      previousFocus?.focus();
    };
  }, [hunter, onClose]);

  if (!hunter) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fade-in">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="relative z-10 w-full max-w-2xl rounded-xl bg-panel border border-border shadow-lg px-5 pb-5 pt-0 md:px-7 md:pb-7 md:pt-0 max-h-[90vh] overflow-y-auto animate-scale-in"
      >
        <div className="sticky top-0 z-10 -mx-5 mb-5 flex items-start justify-between gap-3 border-b border-border bg-panel px-5 pt-5 pb-4 md:-mx-7 md:px-7 md:pt-7">
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h2
                id="profile-modal-title"
                className="text-xl md:text-2xl font-bold text-ink break-words min-w-0"
              >
                {hunter.name}
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft bg-page-sunken border border-border rounded-full px-2.5 py-1 whitespace-nowrap">
                {hunter.job_icon} {hunter.job_name}
              </span>
            </div>
          </div>
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label="Tutup profil"
            className="shrink-0 h-11 w-11 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-panel-raised rounded-sm transition-colors"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <Section title="Peringkat Season">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <span className="text-2xl font-bold" aria-hidden="true">
                    {hunter.rank_icon}
                  </span>
                  <p className="text-sm font-semibold text-ink">
                    {hunter.rank_name}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-ink-muted block">
                    Poin Season
                  </span>
                  <span className="text-lg font-bold text-ink tabular-nums">
                    {hunter.seasonal_points} poin
                  </span>
                </div>
              </div>
              <div className="w-full h-2.5 bg-panel rounded-full overflow-hidden border border-border">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-300"
                  style={{ width: `${hunter.season_rank_progress.percent}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-xs text-ink-muted tabular-nums mt-2">
                <span>
                  {hunter.season_rank_progress.is_max
                    ? "Rank season ini sudah maksimal"
                    : `${hunter.season_rank_progress.remaining} poin lagi`}
                </span>
                <span className="font-semibold text-ink-soft">
                  {hunter.season_rank_progress.percent}%
                </span>
              </div>
            </Section>

            <Section title="Atribut">
              <div className="space-y-2.5">
                {[
                  {
                    icon: Swords,
                    label: "STR",
                    value: clampAttribute(hunter.str),
                  },
                  {
                    icon: Zap,
                    label: "STA",
                    value: clampAttribute(hunter.sta),
                  },
                  {
                    icon: Shield,
                    label: "AGI",
                    value: clampAttribute(hunter.agi),
                  },
                  {
                    icon: Heart,
                    label: "VIT",
                    value: clampAttribute(hunter.vit),
                  },
                  {
                    icon: Mountain,
                    label: "END",
                    value: clampAttribute(hunter.end),
                  },
                  {
                    icon: Moon,
                    label: "LUK",
                    value: clampAttribute(hunter.luk),
                  },
                ].map(({ icon: Icon, label, value }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-1.5 text-ink-soft">
                      <Icon size={15} aria-hidden="true" />
                      <span className="text-xs font-medium">{label}</span>
                    </div>
                    <span className="text-sm font-bold text-ink tabular-nums">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </Section>

            <div className="grid grid-cols-2 gap-3">
              <Section title="Side Quest">
                <p className="text-2xl font-bold text-ink tabular-nums">
                  {hunter.seasonal_side_quests}
                </p>
                <p className="text-xs text-ink-muted mt-1">Season ini</p>
              </Section>
              <Section title="Target selesai">
                <p className="text-2xl font-bold text-ink tabular-nums">
                  {hunter.goals_completed}
                </p>
                <p className="text-xs text-ink-muted mt-1 inline-flex items-center gap-1">
                  <CalendarCheck size={11} aria-hidden="true" /> Target mingguan
                </p>
              </Section>
            </div>
          </div>

          <div className="space-y-4">
            <Section title="Job Hunter">
              <p className="text-sm text-ink-soft leading-relaxed">
                {hunter.job_description}
              </p>
              {hunter.job_trait && (
                <div className="mt-3 rounded-sm bg-panel border border-border px-2.5 py-2 text-xs text-ink-soft">
                  <span className="font-semibold text-ink">Bonus:</span>{" "}
                  {hunter.job_trait}
                </div>
              )}
            </Section>

            <Section title="Rekor streak">
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-panel border border-border rounded-md py-3 flex flex-col items-center">
                  <Flame
                    size={16}
                    className="text-positive mb-1"
                    aria-hidden="true"
                  />
                  <span className="text-lg font-bold text-ink tabular-nums">
                    {hunter.streak}
                  </span>
                  <span className="text-xs text-ink-muted">
                    minggu sekarang
                  </span>
                </div>
                <div className="bg-panel border border-border rounded-md py-3 flex flex-col items-center">
                  <Trophy
                    size={16}
                    className="text-gold mb-1"
                    aria-hidden="true"
                  />
                  <span className="text-lg font-bold text-ink tabular-nums">
                    {hunter.max_streak}
                  </span>
                  <span className="text-xs text-ink-muted">minggu terbaik</span>
                </div>
                <div className="bg-panel border border-border rounded-md py-3 flex flex-col items-center">
                  <Compass
                    size={16}
                    className="text-info mb-1"
                    aria-hidden="true"
                  />
                  <span className="text-lg font-bold text-ink tabular-nums">
                    {hunter.seasonal_activity_count}
                  </span>
                  <span className="text-xs text-ink-muted">hari aktif</span>
                </div>
              </div>
            </Section>

            <Section title="Pencapaian">
              {hunter.achievements.length === 0 &&
              hunter.seasonal_achievements.length === 0 ? (
                <p className="text-xs text-ink-muted italic">
                  Belum ada pencapaian.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto pr-1">
                  {hunter.achievements.map((badge, idx) => (
                    <span
                      key={`life-${idx}`}
                      className="inline-flex items-center gap-1 text-xs text-ink-soft bg-panel border border-border rounded-full px-2.5 py-1"
                      title="Pencapaian sepanjang waktu"
                    >
                      <Award
                        size={11}
                        className="text-gold"
                        aria-hidden="true"
                      />
                      {badge}
                    </span>
                  ))}
                  {hunter.seasonal_achievements.map((badge, idx) => (
                    <span
                      key={`season-${idx}`}
                      className="inline-flex items-center gap-1 text-xs text-gold bg-gold-soft border border-border rounded-full px-2.5 py-1"
                      title="Pencapaian season ini"
                    >
                      <Award size={11} aria-hidden="true" />
                      {badge}
                    </span>
                  ))}
                </div>
              )}
            </Section>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
