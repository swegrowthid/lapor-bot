import { useState } from "react";
import { CalendarDays, Trophy } from "lucide-react";
import { useLanguage, useTranslation } from "@lapor-bot/i18n";
import { formatDecimal, formatNumber, useGuildWar, useHallOfFame } from "@lapor-bot/shared";
import { JobIcon } from "./JobIcon";

function currentMonth(locale: string) {
  const parts = new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

export function GuildWarPanel() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const [month, setMonth] = useState(() => currentMonth(locale));
  const query = useGuildWar(month);
  const result = query.data;
  const winner = result?.scores.find(
    (score) => score.job_class === result.winner,
  );

  return (
    <section className="rounded-lg border border-border bg-panel p-4 shadow-md md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
            <Trophy size={18} className="text-gold" aria-hidden="true" />
            {t("dashboard.guildWar.title")}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            {t("dashboard.guildWar.subtitle")}
          </p>
        </div>
        <label className="flex min-h-[40px] items-center gap-2 rounded-none border border-border bg-panel px-3 text-sm text-ink shadow-sm">
          <CalendarDays size={14} aria-hidden="true" />
          <span className="sr-only">{t("dashboard.guildWar.monthLabel")}</span>
          <input
            type="month"
            value={month}
            max={currentMonth(locale)}
            onChange={(event) => setMonth(event.target.value)}
            className="bg-transparent text-ink"
          />
        </label>
      </div>

      {query.isPending ? (
        <p className="mt-5 text-sm text-ink-muted" role="status">
          {t("dashboard.guildWar.loading")}
        </p>
      ) : query.error ? (
        <p className="mt-5 text-sm text-danger" role="alert">
          {t("dashboard.guildWar.loadError", { message: query.error.message })}
        </p>
      ) : !result?.scores.some((score) => score.active_contributors > 0) ? (
        <p className="mt-5 text-sm text-ink-muted">
          {t("dashboard.guildWar.empty")}
        </p>
      ) : (
        <>
          {winner && (
            <p className="mt-4 flex items-center gap-1.5 rounded-none border border-border bg-yellow px-3 py-2 text-sm font-bold text-on-fill shadow-sm">
              <span>{t("dashboard.guildWar.winner")}</span>
              <JobIcon
                jobId={winner.job_class}
                fallbackIcon={winner.job_icon}
                className="h-4 w-4"
                animated
              />
              <span>{winner.job_name}</span>
            </p>
          )}
          {result?.tied && (
            <p className="mt-4 rounded-none border border-border bg-page-sunken px-3 py-2 text-sm font-bold text-ink-soft">
              {t("dashboard.guildWar.tied")}
            </p>
          )}
          <ol className="mt-4 divide-y divide-border-soft">
            {result?.scores
              .filter((score) => score.active_contributors > 0)
              .map((score, index) => (
                <li
                  key={score.job_class}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-6 font-mono text-sm font-bold text-ink-muted">
                      {index + 1}.
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-ink">
                      <JobIcon
                        jobId={score.job_class}
                        fallbackIcon={score.job_icon}
                        className="h-4 w-4"
                        animated
                      />
                      <span className="truncate">{score.job_name}</span>
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold tabular-nums text-ink">
                      {t("dashboard.guildWar.averagePoints", {
                        points: formatDecimal(score.average_points, locale, 1),
                      })}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {t("dashboard.guildWar.totalLine", {
                        total: formatNumber(score.total_points, locale),
                        count: score.active_contributors,
                      })}
                    </p>
                  </div>
                </li>
              ))}
          </ol>
        </>
      )}
    </section>
  );
}

export function HallOfFamePanel() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const [season, setSeason] = useState<number | undefined>();
  const query = useHallOfFame(season);
  const result = query.data;

  return (
    <section className="rounded-lg border border-border bg-panel p-4 shadow-md md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink">
            <Trophy size={18} className="text-gold" aria-hidden="true" />
            {t("dashboard.hallOfFame.title")}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            {t("dashboard.hallOfFame.subtitle")}
          </p>
        </div>
        {result && result.latest_season > 0 && (
          <label className="flex min-h-[40px] items-center gap-2 rounded-none border border-border bg-panel px-3 text-sm text-ink shadow-sm">
            <span className="sr-only">
              {t("dashboard.hallOfFame.seasonLabel")}
            </span>
            <select
              value={season ?? result.latest_season}
              onChange={(event) => setSeason(Number(event.target.value))}
              className="bg-panel text-ink"
            >
              {Array.from(
                { length: result.latest_season },
                (_, index) => result.latest_season - index,
              ).map((value) => (
                <option key={value} value={value} className="bg-panel text-ink">
                  {t("dashboard.hallOfFame.seasonOption", { season: value })}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {query.isPending ? (
        <p className="mt-5 text-sm text-ink-muted" role="status">
          {t("dashboard.hallOfFame.loading")}
        </p>
      ) : query.error ? (
        <p className="mt-5 text-sm text-danger" role="alert">
          {t("dashboard.hallOfFame.loadError", {
            message: query.error.message,
          })}
        </p>
      ) : !result?.entries.length ? (
        <p className="mt-5 text-sm text-ink-muted">
          {t("dashboard.hallOfFame.empty")}
        </p>
      ) : (
        <ol className="mt-4 divide-y divide-border-soft">
          {result.entries.slice(0, 10).map((entry) => (
            <li
              key={`${entry.season_number}-${entry.user_id}`}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-border text-sm font-bold ${
                    entry.rank === 1
                      ? "bg-gold-soft text-gold"
                      : entry.rank === 2
                        ? "bg-silver-soft text-silver"
                        : entry.rank === 3
                          ? "bg-bronze-soft text-bronze"
                          : "bg-page-sunken text-ink-muted"
                  }`}
                >
                  {entry.rank}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {entry.name}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    <JobIcon
                      jobId={entry.job_class}
                      fallbackIcon={entry.job_icon}
                      className="mr-1 h-3.5 w-3.5"
                    />
                    {t("dashboard.hallOfFame.entryMeta", {
                      job: entry.job_name,
                      days: entry.active_days,
                      streak: entry.max_streak,
                    })}
                  </p>
                </div>
              </div>
              <p className="shrink-0 text-sm font-bold tabular-nums text-ink">
                {t("dashboard.hallOfFame.points", {
                  points: formatNumber(entry.points, locale),
                })}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
