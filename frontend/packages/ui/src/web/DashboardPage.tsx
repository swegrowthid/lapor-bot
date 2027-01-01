import { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  ChevronRight,
  Dumbbell,
  Loader2,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { useTranslation } from "@lapor-bot/i18n";
import type { EnrichedReport } from "@lapor-bot/shared";
import { useReports } from "@lapor-bot/shared";
import { StatsOverview } from "./StatsOverview";
import { LeaderboardTable } from "./LeaderboardTable";
import { ProfileModal } from "./ProfileModal";
import { MotivationBanner } from "./MotivationBanner";
import { GuildWarPanel, HallOfFamePanel } from "./GamificationPanels";
import { JoinGroupCta } from "./JoinGroupCta";

export type DashboardRoute = "commands" | "login" | "personal";

export interface DashboardPageProps {
  onNavigate: (route: DashboardRoute) => void;
  personalUser: EnrichedReport | null;
}

export function DashboardPage({
  onNavigate,
  personalUser,
}: DashboardPageProps) {
  const { t } = useTranslation();
  const {
    summary,
    challengers,
    loading,
    refreshing,
    error,
    refresh,
    updatedAt,
  } = useReports();
  const [selectedChallenger, setSelectedChallenger] =
    useState<EnrichedReport | null>(null);

  const goToReport = () => onNavigate(personalUser ? "personal" : "commands");
  const reportLabel = personalUser
    ? t("dashboard.page.reportNow")
    : t("dashboard.page.howToReport");
  const isEmpty = !loading && !error && challengers.length === 0;

  return (
    <div>
      <section className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between md:mb-7">
        <div className="min-w-0">
          <p className="label-mono flex items-center gap-2 text-accent">
            <span
              className="h-1.5 w-1.5 rounded-full bg-accent"
              aria-hidden="true"
            />
            {summary
              ? t("dashboard.page.seasonDay", {
                  season: summary.current_season,
                  day: summary.current_day,
                })
              : t("dashboard.page.loadingSeason")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink md:text-3xl">
            {t("dashboard.page.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-balance text-sm leading-relaxed text-ink-muted">
            {t("dashboard.page.subtitle")}
          </p>
        </div>
        {!isEmpty &&
          (personalUser ? (
            <button
              type="button"
              onClick={goToReport}
              className="brutal-press inline-flex min-h-[44px] items-center justify-center gap-2 self-start rounded-none border border-border bg-accent px-4 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:self-auto"
            >
              <Dumbbell size={16} aria-hidden="true" />
              {reportLabel}
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <JoinGroupCta variant="primary" />
              <button
                type="button"
                onClick={goToReport}
                className="brutal-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-none border border-border bg-panel px-4 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <BookOpen size={16} aria-hidden="true" />
                {t("dashboard.page.howToReport")}
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
      </section>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-lg border border-border bg-danger-soft p-4 shadow-md"
        >
          <AlertCircle
            size={18}
            className="mt-0.5 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-danger">
              {t("dashboard.page.loadError")}
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {error instanceof Error ? error.message : String(error)}
            </p>
            <button
              type="button"
              onClick={() => refresh()}
              className="brutal-press mt-3 inline-flex min-h-[40px] items-center gap-2 rounded-none border border-border bg-panel px-3 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised"
            >
              <RefreshCw size={13} aria-hidden="true" />
              {t("common.actions.retry")}
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4 md:gap-6">
        <div className="order-2 md:order-1">
          <StatsOverview
            summary={summary ?? null}
            loading={loading || !summary}
          />
        </div>

        <div className="order-1 grid items-start gap-4 md:order-2 md:grid-cols-2 md:gap-6">
          <GuildWarPanel />
          <HallOfFamePanel />
        </div>

        <div className="order-2 md:order-3">
          {loading ? (
            <div
              className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-panel py-16 shadow-md"
              role="status"
              aria-live="polite"
            >
              <Loader2
                size={28}
                className="animate-spin text-ink-faint"
                aria-hidden="true"
              />
              <p className="text-sm text-ink-muted">
                {t("dashboard.page.loading")}
              </p>
            </div>
          ) : error ? null : challengers.length === 0 ? (
            <div className="rounded-lg border border-border bg-panel p-10 text-center shadow-md">
              <Trophy
                size={36}
                className="mx-auto mb-3 text-ink-faint"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold tracking-tight text-ink">
                {t("dashboard.page.empty.title")}
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-muted">
                {t("dashboard.page.empty.bodyBefore")}{" "}
                <span className="font-mono text-ink-soft">/lapor</span>{" "}
                {t("dashboard.page.empty.bodyAfter")}
              </p>
              {personalUser ? (
                <button
                  type="button"
                  onClick={goToReport}
                  className="brutal-press mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-none border border-border bg-accent px-4 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {reportLabel}
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <JoinGroupCta variant="primary" className="mt-4" />
              )}
            </div>
          ) : (
            <LeaderboardTable
              challengers={challengers}
              onSelectChallenger={setSelectedChallenger}
              refreshing={refreshing}
              onRefresh={refresh}
              updatedAt={updatedAt}
            />
          )}
        </div>

        {!loading && !error && challengers.length > 0 && (
          <div className="order-3">
            <MotivationBanner />
          </div>
        )}
      </div>

      {selectedChallenger && (
        <ProfileModal
          challenger={selectedChallenger}
          onClose={() => setSelectedChallenger(null)}
        />
      )}
    </div>
  );
}
