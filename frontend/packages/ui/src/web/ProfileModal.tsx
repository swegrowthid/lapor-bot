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
import { clampAttribute, formatNumber } from "@lapor-bot/shared";
import { useLanguage, useTranslation } from "@lapor-bot/i18n";
import { JobIcon } from "./JobIcon";

interface ProfileModalProps {
  challenger: EnrichedReport | null;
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
    className={`rounded-lg border border-border bg-panel-raised p-4 shadow-sm ${className}`}
  >
    <h3 className="label-mono mb-3 text-ink-muted">{title}</h3>
    {children}
  </div>
);

export const ProfileModal: React.FC<ProfileModalProps> = ({
  challenger,
  onClose,
}) => {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!challenger) return;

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
  }, [challenger, onClose]);

  if (!challenger) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim animate-fade-in">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="relative z-10 w-full max-w-2xl rounded-lg border border-border bg-panel shadow-lg px-5 pb-5 pt-0 md:px-7 md:pb-7 md:pt-0 max-h-[90vh] overflow-y-auto animate-scale-in"
      >
        <div className="sticky top-0 z-10 -mx-5 mb-5 flex items-start justify-between gap-3 border-b border-border-soft bg-panel px-5 pt-5 pb-4 md:-mx-7 md:px-7 md:pt-7">
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h2
                id="profile-modal-title"
                className="text-xl md:text-2xl font-bold tracking-tight text-ink break-words min-w-0"
              >
                {challenger.name}
              </h2>
              <span className="label-mono inline-flex items-center gap-1 rounded-none border border-border bg-panel-raised px-1.5 py-0.5 text-[10px] text-ink-soft whitespace-nowrap">
                <JobIcon
                  jobId={challenger.job_class}
                  fallbackIcon={challenger.job_icon}
                  className="h-3.5 w-3.5"
                  animated
                />{" "}
                {challenger.job_name}
              </span>
            </div>
          </div>
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label={t("personal.profileModal.close")}
            className="brutal-press shrink-0 h-11 w-11 flex items-center justify-center rounded-none border border-border bg-panel text-ink shadow-sm hover:bg-panel-raised"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <Section title={t("personal.profileModal.seasonRank")}>
              <div className="flex justify-between items-start mb-3">
                <div>
                  <span className="text-2xl font-bold" aria-hidden="true">
                    {challenger.rank_icon}
                  </span>
                  <p className="text-sm font-semibold text-ink">
                    {challenger.rank_name}
                  </p>
                </div>
                <div className="text-right">
                  <span className="label-mono text-ink-muted block">
                    {t("personal.profileModal.seasonPoints")}
                  </span>
                  <span className="font-mono text-lg font-bold text-ink tabular-nums">
                    {t("personal.profileModal.points", {
                      points: formatNumber(challenger.seasonal_points, locale),
                    })}
                  </span>
                </div>
              </div>
              <div className="w-full h-2.5 bg-page-sunken rounded-full overflow-hidden border border-border">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-300"
                  style={{
                    width: `${challenger.season_rank_progress.percent}%`,
                  }}
                />
              </div>
              <div className="flex justify-between items-center text-xs text-ink-muted tabular-nums mt-2">
                <span>
                  {challenger.season_rank_progress.is_max
                    ? t("personal.profileModal.rankMax")
                    : t("personal.profileModal.pointsToNext", {
                        remaining: challenger.season_rank_progress.remaining,
                      })}
                </span>
                <span className="font-semibold text-ink-soft">
                  {challenger.season_rank_progress.percent}%
                </span>
              </div>
            </Section>

            <Section title={t("personal.profileModal.attributes")}>
              <div className="space-y-2.5">
                {[
                  {
                    icon: Swords,
                    label: "STR",
                    value: clampAttribute(challenger.str),
                  },
                  {
                    icon: Zap,
                    label: "STA",
                    value: clampAttribute(challenger.sta),
                  },
                  {
                    icon: Shield,
                    label: "AGI",
                    value: clampAttribute(challenger.agi),
                  },
                  {
                    icon: Heart,
                    label: "VIT",
                    value: clampAttribute(challenger.vit),
                  },
                  {
                    icon: Mountain,
                    label: "END",
                    value: clampAttribute(challenger.end),
                  },
                  {
                    icon: Moon,
                    label: "LUK",
                    value: clampAttribute(challenger.luk),
                  },
                ].map(({ icon: Icon, label, value }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-1.5 text-ink-soft">
                      <Icon size={15} aria-hidden="true" />
                      <span className="label-mono text-ink-soft">{label}</span>
                    </div>
                    <span className="font-mono text-sm font-bold text-ink tabular-nums">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </Section>

            <div className="grid grid-cols-2 gap-3">
              <Section title={t("personal.profileModal.sideQuests")}>
                <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                  {challenger.seasonal_side_quests}
                </p>
                <p className="text-xs text-ink-muted mt-1">
                  {t("personal.profileModal.thisSeason")}
                </p>
              </Section>
              <Section title={t("personal.profileModal.goalsCompleted")}>
                <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                  {challenger.goals_completed}
                </p>
                <p className="text-xs text-ink-muted mt-1 inline-flex items-center gap-1">
                  <CalendarCheck size={11} aria-hidden="true" />{" "}
                  {t("personal.profileModal.weeklyTarget")}
                </p>
              </Section>
            </div>
          </div>

          <div className="space-y-4">
            <Section title={t("personal.profileModal.job")}>
              <p className="text-sm text-ink-soft leading-relaxed">
                {challenger.job_description}
              </p>
              {challenger.job_trait && (
                <div className="mt-3 rounded-none bg-panel border border-border shadow-xs px-2.5 py-2 text-xs text-ink-soft">
                  <span className="font-semibold text-ink">
                    {t("personal.profileModal.bonus")}
                  </span>{" "}
                  {challenger.job_trait}
                </div>
              )}
            </Section>

            <Section title={t("personal.profileModal.streakRecord")}>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-panel border border-border rounded-none shadow-xs py-3 flex flex-col items-center">
                  <Flame
                    size={16}
                    className="text-positive mb-1"
                    aria-hidden="true"
                  />
                  <span className="text-lg font-bold text-ink tabular-nums">
                    {challenger.streak}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t("personal.profileModal.currentWeeks")}
                  </span>
                </div>
                <div className="bg-panel border border-border rounded-none shadow-xs py-3 flex flex-col items-center">
                  <Trophy
                    size={16}
                    className="text-gold mb-1"
                    aria-hidden="true"
                  />
                  <span className="text-lg font-bold text-ink tabular-nums">
                    {formatNumber(challenger.max_streak, locale)}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t("personal.profileModal.bestWeeks")}
                  </span>
                </div>
                <div className="bg-panel border border-border rounded-none shadow-xs py-3 flex flex-col items-center">
                  <Compass
                    size={16}
                    className="text-info mb-1"
                    aria-hidden="true"
                  />
                  <span className="text-lg font-bold text-ink tabular-nums">
                    {formatNumber(challenger.seasonal_activity_count, locale)}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {t("personal.profileModal.activeDays")}
                  </span>
                </div>
              </div>
            </Section>

            <Section title={t("personal.profileModal.achievements")}>
              {challenger.achievements.length === 0 &&
              challenger.seasonal_achievements.length === 0 ? (
                <p className="text-xs text-ink-muted italic">
                  {t("personal.profileModal.achievementsEmpty")}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto pr-1">
                  {challenger.achievements.map((badge, idx) => (
                    <span
                      key={`life-${idx}`}
                      className="label-mono inline-flex items-center gap-1 rounded-none border border-border bg-panel px-1.5 py-0.5 text-[10px] text-ink-soft"
                      title={t("personal.profileModal.allTimeTitle")}
                    >
                      <Award
                        size={11}
                        className="text-gold"
                        aria-hidden="true"
                      />
                      {badge}
                    </span>
                  ))}
                  {challenger.seasonal_achievements.map((badge, idx) => (
                    <span
                      key={`season-${idx}`}
                      className="label-mono inline-flex items-center gap-1 rounded-none border border-border bg-gold-soft px-1.5 py-0.5 text-[10px] text-gold"
                      title={t("personal.profileModal.seasonTitle")}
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
