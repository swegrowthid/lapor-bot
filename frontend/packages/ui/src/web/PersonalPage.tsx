import {
  Shield,
  Swords,
  Zap,
  Heart,
  Mountain,
  Moon,
  LogOut,
  ScrollText,
  CheckCircle2,
  Circle,
  Target,
  Award,
  TrendingUp,
  Activity,
  Bell,
  Edit2,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useLanguage, useTranslation, type TFunction } from "@lapor-bot/i18n";
import {
  useRepositories,
  clampAttribute,
  attributeBarWidth,
  formatDistance,
  formatNumber,
} from "@lapor-bot/shared";
import { QuickReport } from "../QuickReport";
import type { QuickReportCallbacks } from "../QuickReport";
import { StravaConnectPanel } from "../StravaConnectPanel";
import type {
  EnrichedReport,
  QuestTask,
  JobInfo,
  PersonalGoal,
  GoalDay,
} from "@lapor-bot/shared";
import { JobPickerModal } from "./JobPickerModal";
import { JobIcon } from "./JobIcon";
import { StreakMap } from "./StreakMap";
import { Toast } from "./Toast";
import type { ToastData, ToastTone } from "./Toast";
interface PersonalPageProps {
  user: EnrichedReport;
  /**
   * End the current session (clear token) and return to the leaderboard.
   */
  onLogout: () => void;
  onUserRefresh?: (user: EnrichedReport) => void;
}

function jobTone(jobId: string) {
  switch (jobId?.toLowerCase()) {
    case "fighter":
      return "bg-danger-soft text-danger";
    case "tank":
      return "bg-gold-soft text-gold";
    case "assassin":
      return "bg-info-soft text-info";
    case "mage":
      return "bg-danger-soft text-danger";
    case "ranger":
      return "bg-info-soft text-info";
    case "healer":
      return "bg-positive-soft text-positive";
    default:
      return "bg-panel-raised text-ink-soft";
  }
}

/** Short weekday name in the active language, derived from a YYYY-MM-DD date. */
function weekdayShortLabel(dateStr: string, locale: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatQuestDifficulty(t: TFunction, difficulty: string) {
  if (difficulty === "easy") return t("personal.quest.difficulty.easy");
  if (difficulty === "medium") return t("personal.quest.difficulty.medium");
  if (difficulty === "hard") return t("personal.quest.difficulty.hard");
  return difficulty;
}

function formatQuestTarget(t: TFunction, task: QuestTask, locale: string) {
  if (task.id === "easycardio") return t("personal.quest.easyCardioTarget");
  if (task.unit === "100m")
    return t("personal.quest.kmTarget", {
      km: formatDistance(task.target / 10, locale),
    });
  return t("personal.quest.unitTarget", {
    target: task.target,
    unit: task.unit,
  });
}

function formatQuestProgress(t: TFunction, task: QuestTask, locale: string) {
  if (task.id === "easycardio")
    return task.progress >= task.target
      ? t("personal.quest.done")
      : t("personal.quest.notDone");
  if (task.unit === "100m")
    return t("personal.quest.kmProgress", {
      progress: formatDistance(task.progress / 10, locale),
      target: formatDistance(task.target / 10, locale),
    });
  return t("personal.quest.unitProgress", {
    progress: task.progress,
    target: task.target,
    unit: task.unit,
  });
}

const jakartaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
});

function jakartaDateString(date: Date = new Date()): string {
  return jakartaDateFormatter.format(date);
}

function addDaysToDateString(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return shifted.toISOString().slice(0, 10);
}

/** Build a best-effort optimistic PersonalGoal from form inputs.
 *  Used for instant UI feedback while the server round-trip completes. */
function buildOptimisticGoal(
  locale: string,
  targetDays: number,
  activity: string,
  startDate?: string,
  startHour?: number,
): PersonalGoal {
  const now = new Date();
  const start = startDate
    ? new Date(`${startDate}T${String(startHour ?? 0).padStart(2, "0")}:00:00`)
    : new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        startHour ?? 0,
        0,
        0,
      );
  const end = new Date(start);
  end.setDate(end.getDate() + 7);

  const baseDate = startDate ?? jakartaDateString(now);
  const days: GoalDay[] = [];
  for (let i = 0; i < 7; i++) {
    const dateStr = addDaysToDateString(baseDate, i);
    days.push({
      date: dateStr,
      day_label: weekdayShortLabel(dateStr, locale),
      activity,
      active: false,
    });
  }

  return {
    target_days: targetDays,
    activity,
    start_at: start.toISOString(),
    end_at: end.toISOString(),
    completed_days: 0,
    remaining_days: targetDays,
    percent: 0,
    is_completed: false,
    days,
  };
}

function StatCard({
  label,
  value,
  tone = "text-ink",
}: {
  label: string;
  value: string | number;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-panel shadow-sm p-4">
      <div className={`text-xl font-bold tabular-nums ${tone}`}>{value}</div>
      <div className="label-mono mt-1 text-ink-muted">{label}</div>
    </div>
  );
}

export function PersonalPage({
  user,
  onLogout,
  onUserRefresh,
}: PersonalPageProps) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const { reports: repo } = useRepositories();

  // inline edit states
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(user.name || "");
  const [nameLoading, setNameLoading] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [jobs, setJobs] = useState<JobInfo[]>([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [showJobModal, setShowJobModal] = useState(false);
  const [jobLoading, setJobLoading] = useState(false);
  const [jobError, setJobError] = useState<string | null>(null);

  const [showGoalForm, setShowGoalForm] = useState(false);
  const [targetDays, setTargetDays] = useState<number>(
    user.active_goal?.target_days || 3,
  );
  const [activity, setActivity] = useState<string>(
    user.active_goal?.activity || t("personal.goal.defaultActivity"),
  );
  const [startDate, setStartDate] = useState<string>(""); // YYYY-MM-DD
  const [startHour, setStartHour] = useState<number>(0);
  const [goalLoading, setGoalLoading] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [mentionLoading, setMentionLoading] = useState(false);

  const [localUser, setLocalUser] = useState<EnrichedReport>(user);
  const localUserRef = useRef<EnrichedReport>(user);
  const [prevUser, setPrevUser] = useState(user);

  // Confirmation toasts for mutation success/error feedback.
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastIdRef = useRef(0);
  const showToast = (message: string, tone: ToastTone = "success") => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, message, tone });
  };

  // Keep local state in sync when the parent pushes a new user object.
  // Render-phase adjustment (not an effect) avoids setState-in-effect
  // and re-renders immediately with the new values.
  if (user !== prevUser) {
    setPrevUser(user);
    setLocalUser(user);
    localUserRef.current = user;
    setNameValue(user.name || "");
  }

  const refreshUser = async () => {
    const MAX_ATTEMPTS = 2;
    let lastError: unknown = null;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        const refreshed = await repo.fetchUser();
        localUserRef.current = refreshed;
        setLocalUser(refreshed);
        onUserRefresh?.(refreshed);
        return;
      } catch (err) {
        lastError = err;
        if (attempt < MAX_ATTEMPTS - 1) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }
    }
    throw lastError;
  };

  const onUserRefreshRef = useRef(onUserRefresh);
  onUserRefreshRef.current = onUserRefresh;
  const fetchedProfile = useRef(false);

  // The auth provider restores a cached profile from localStorage. Refresh it
  // once per visit so streak, points, and goals are not a stale login snapshot.
  useEffect(() => {
    if (fetchedProfile.current) return;
    fetchedProfile.current = true;
    repo
      .fetchUser()
      .then((refreshed) => {
        localUserRef.current = refreshed;
        setLocalUser(refreshed);
        onUserRefreshRef.current?.(refreshed);
      })
      .catch(() => {
        // Keep the cached profile when the refresh fails.
      });
  }, [repo]);

  const allowMention = localUser.allow_mention ?? false;

  const handleMentionToggle = async () => {
    if (mentionLoading) return;
    const previous = allowMention;
    const next = !previous;
    setMentionLoading(true);
    const optimistic = { ...localUserRef.current, allow_mention: next };
    localUserRef.current = optimistic;
    setLocalUser(optimistic);
    try {
      const res = await repo.updateMentionPreference(next);
      const saved = res.allow_mention ?? next;
      const updated = { ...localUserRef.current, allow_mention: saved };
      localUserRef.current = updated;
      setLocalUser(updated);
      onUserRefresh?.(updated);
      showToast(
        res.message ||
          (saved
            ? t("personal.reminder.enabled")
            : t("personal.reminder.disabled")),
      );
    } catch (e) {
      const rolledBack = {
        ...localUserRef.current,
        allow_mention: previous,
      };
      localUserRef.current = rolledBack;
      setLocalUser(rolledBack);
      showToast(
        e instanceof Error ? e.message : t("personal.reminder.updateFailed"),
        "error",
      );
    } finally {
      setMentionLoading(false);
    }
  };

  const sideQuests = localUser.today_side_quests ?? [];
  const dailyActivity = localUser.daily_activity ?? [];
  const activeGoal = localUser.active_goal;
  const allBadges = [
    ...localUser.achievements,
    ...localUser.seasonal_achievements,
  ];
  const completedSideQuests = sideQuests.filter(
    (quest) => quest.progress >= quest.target,
  ).length;

  const todayStr = jakartaDateString();
  const todayActivity = dailyActivity.find((d) => d.date === todayStr);
  const hasReportedToday =
    localUser.is_active_today || (todayActivity?.count ?? 0) > 0;
  const activeWindowDays = dailyActivity.length || 35;

  const quickReportCallbacks: QuickReportCallbacks = {
    createReport: (msg, date) =>
      repo.createReport
        ? repo.createReport(msg, date)
        : Promise.reject(new Error("createReport not available")),
    createSidequestReport: (activities) =>
      repo.createSidequestReport
        ? repo.createSidequestReport(activities)
        : Promise.reject(new Error("createSidequestReport not available")),
  };

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          {t("personal.page.title")}
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted mt-1">
          {t("personal.page.subtitle")}
        </p>
      </header>

      <section className="rounded-xl border border-border bg-panel shadow-md p-4 sm:p-6 md:p-8 mb-6">
        <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-none bg-yellow text-on-fill border border-border shadow-sm flex items-center justify-center shrink-0">
              <JobIcon
                jobId={localUser.job_class}
                fallbackIcon={localUser.job_icon}
                className="h-8 w-8 text-3xl sm:h-10 sm:w-10"
                animated
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-ink tracking-tight truncate">
                  {localUser.name}
                </h2>
                <button
                  onClick={() => {
                    setEditingName(true);
                    setNameValue(localUser.name || "");
                    setNameError(null);
                  }}
                  className="brutal-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-border bg-panel text-ink shadow-sm hover:bg-panel-raised"
                  aria-label={t("personal.page.editName")}
                  title={t("personal.page.editName")}
                >
                  <Edit2 size={14} />
                </button>
              </div>
              {editingName && (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    value={nameValue}
                    onChange={(e) => setNameValue(e.target.value)}
                    className="min-w-0 flex-1 rounded-none border border-border bg-panel px-3 py-1.5 text-sm text-ink shadow-sm placeholder:text-ink-faint focus:border-accent"
                    placeholder={t("personal.page.namePlaceholder")}
                  />
                  <button
                    disabled={nameLoading}
                    onClick={async () => {
                      const v = nameValue.trim();
                      if (!v) return;
                      setNameLoading(true);
                      setNameError(null);
                      try {
                        const res = await repo.updateName(v);
                        await refreshUser();
                        setEditingName(false);
                        showToast(res.message || t("personal.page.nameUpdated"));
                      } catch (e) {
                        setNameError(
                          e instanceof Error
                            ? e.message
                            : t("personal.page.nameUpdateFailed"),
                        );
                      } finally {
                        setNameLoading(false);
                      }
                    }}
                    className="brutal-press rounded-none border border-border bg-accent px-3 py-1.5 text-xs font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {nameLoading ? "..." : t("common.actions.save")}
                  </button>
                  <button
                    onClick={() => setEditingName(false)}
                    className="rounded-none px-2 py-1.5 text-xs font-bold text-ink-muted hover:text-ink"
                  >
                    {t("common.actions.cancel")}
                  </button>
                </div>
              )}
              {nameError && (
                <p className="text-xs text-danger mt-1">{nameError}</p>
              )}
              <p className="text-sm text-ink-soft mt-1">
                {localUser.job_name} • {localUser.rank_icon}{" "}
                {localUser.rank_name}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-panel-raised shadow-sm p-4">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <p className="label-mono text-ink-muted">
                  {t("personal.page.seasonRank")}
                </p>
                <p className="text-lg font-bold text-ink">
                  {localUser.rank_icon} {localUser.rank_name}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold text-ink tabular-nums">
                  {formatNumber(localUser.seasonal_points, locale)}
                </p>
                <p className="label-mono text-ink-muted">
                  {t("personal.page.seasonPoints")}
                </p>
              </div>
            </div>
            <div className="h-3 rounded-full bg-page-sunken overflow-hidden p-[2px]">
              <div
                className="h-full rounded-full bg-accent"
                style={{
                  width: `${localUser.season_rank_progress.percent}%`,
                }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-ink-muted tabular-nums">
              <span>
                {t("personal.page.pointsToNext", {
                  remaining: localUser.season_rank_progress.remaining,
                })}
              </span>
              <span className="text-accent font-semibold">
                {localUser.season_rank_progress.is_max
                  ? "MAX"
                  : `${localUser.season_rank_progress.percent}%`}
              </span>
              <span>
                {localUser.season_rank_progress.is_max
                  ? ""
                  : `${localUser.season_rank_progress.next_icon} ${localUser.season_rank_progress.next_name}`}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Report Widget */}
      <QuickReport
        onReported={refreshUser}
        callbacks={quickReportCallbacks}
        hasReportedToday={hasReportedToday}
      />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <StatCard
          label={t("personal.page.seasonPoints")}
          value={formatNumber(localUser.seasonal_points, locale)}
          tone="text-gold"
        />
        <StatCard
          label={t("personal.page.dailyStreak")}
          value={t("personal.page.dailyStreakDays", {
            count: localUser.current_daily_streak ?? 0,
          })}
          tone="text-positive"
        />
        <StatCard
          label={t("personal.page.weeklyStreak")}
          value={t("personal.page.weeklyStreakWeeks", {
            count: localUser.streak,
          })}
          tone="text-positive"
        />
        <StatCard
          label={t("personal.page.activeDays")}
          value={t("personal.page.activeDaysOutOf", {
            active: localUser.active_days_in_window ?? 0,
            total: activeWindowDays,
          })}
          tone="text-info"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <StreakMap
            dailyActivity={dailyActivity}
            streakWeeks={localUser.streak}
            longestDailyStreak={localUser.longest_daily_streak ?? 0}
            todayStr={todayStr}
            streakFreezes={localUser.streak_freezes ?? 0}
          />

          {/* Weekly target - atur, lacak, raih */}
          <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-ink flex items-center gap-2">
                  <Target className="text-accent" size={18} />
                  {t("personal.goal.title")}
                </h3>
                <p className="text-xs text-ink-muted mt-1">
                  {t("personal.goal.subtitle")}
                </p>
              </div>
              {activeGoal && (
                <div className="text-right shrink-0">
                  <div
                    className={`text-sm font-bold tabular-nums ${activeGoal.is_completed ? "text-gold" : "text-ink"}`}
                  >
                    {activeGoal.is_completed
                      ? t("personal.goal.completedBadge")
                      : `${activeGoal.completed_days}/${activeGoal.target_days}`}
                  </div>
                  <div className="label-mono text-[10px] text-ink-muted">
                    {activeGoal.is_completed
                      ? t("personal.goal.targetReached")
                      : t("personal.goal.progress")}
                  </div>
                </div>
              )}
            </div>

            {!activeGoal ? (
              <div className="rounded-lg border border-border bg-page-sunken p-6 text-center">
                <Target className="mx-auto mb-3 text-ink-muted" size={28} />
                <p className="text-sm text-ink-soft">
                  {t("personal.goal.emptyTitle")}
                </p>
                <p className="text-xs text-ink-muted mt-1 mb-4 max-w-xs mx-auto">
                  {t("personal.goal.emptyBody")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowGoalForm(true);
                    setGoalError(null);
                  }}
                  className="brutal-press inline-flex min-h-[44px] items-center gap-2 rounded-none border border-border bg-accent px-4 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90"
                >
                  <Target size={14} />
                  {t("personal.goal.emptyAction")}
                </button>
              </div>
            ) : (
              <div>
                {/* Completed celebration banner */}
                {activeGoal.is_completed && (
                  <div className="mb-4 rounded-lg border border-border bg-gold-soft shadow-sm p-4 text-center">
                    <p className="text-base font-bold text-gold">
                      {t("personal.goal.bannerTitle")}
                    </p>
                    <p className="text-sm text-ink-soft mt-1 tabular-nums">
                      {t("personal.goal.bannerBody", {
                        count: activeGoal.target_days,
                        activity: activeGoal.activity,
                      })}
                    </p>
                    <p className="text-xs text-ink-muted mt-2">
                      {t("personal.goal.bannerFootnote")}
                    </p>
                  </div>
                )}

                {/* Progress bar (hidden when completed - replaced by banner) */}
                {!activeGoal.is_completed && (
                  <div className="mb-4 rounded-lg border border-border bg-panel-raised shadow-sm p-4">
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <p className="text-sm text-ink font-semibold">
                        {t("personal.goal.progressTitle", {
                          count: activeGoal.target_days,
                          activity: activeGoal.activity,
                        })}
                      </p>
                      <p className="text-xs text-accent font-semibold tabular-nums">
                        {activeGoal.percent}%
                      </p>
                    </div>
                    <div className="h-3 rounded-full bg-page-sunken overflow-hidden p-[2px]">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${activeGoal.percent}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-ink-muted">
                      {t("personal.goal.progressRemaining", {
                        count: activeGoal.remaining_days,
                      })}
                    </p>
                  </div>
                )}

                {/* 7-day grid - hari dimulai dari tanggal start user */}
                <div className="grid grid-cols-7 gap-1 sm:gap-2">
                  {activeGoal.days.map((day) => (
                    <div
                      key={day.date}
                      className={`rounded-none border p-1 sm:p-2 text-center ${
                        day.active
                          ? activeGoal.is_completed
                            ? "border-border bg-gold-soft"
                            : "border-border bg-positive-soft"
                          : "border-border-soft bg-page-sunken"
                      }`}
                      title={t(
                        day.active
                          ? "personal.goal.dayActive"
                          : "personal.goal.dayInactive",
                        { day: weekdayShortLabel(day.date, locale) },
                      )}
                    >
                      <div className="text-xs text-ink-muted">
                        {weekdayShortLabel(day.date, locale)}
                      </div>
                      <div className="mt-1 flex justify-center">
                        {day.active ? (
                          <CheckCircle2
                            size={16}
                            className={
                              activeGoal.is_completed
                                ? "text-gold"
                                : "text-positive"
                            }
                          />
                        ) : (
                          <Circle size={16} className="text-ink-faint" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Target setter controls */}
            <div className="mt-4 border-t border-border-soft pt-4">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <button
                  onClick={() => {
                    setShowGoalForm((v) => !v);
                    setGoalError(null);
                    if (localUser.active_goal) {
                      setTargetDays(localUser.active_goal.target_days || 3);
                      setActivity(
                        localUser.active_goal.activity ||
                          t("personal.goal.defaultActivity"),
                      );
                    }
                  }}
                  className="brutal-press min-h-[44px] rounded-none border border-border bg-panel px-3 py-1.5 text-xs font-bold text-ink shadow-sm hover:bg-panel-raised"
                >
                  {showGoalForm
                    ? t("common.actions.close")
                    : localUser.active_goal?.is_completed
                      ? t("personal.goal.setNew")
                      : t("personal.goal.setOrChange")}
                </button>
                {localUser.active_goal &&
                  !localUser.active_goal.is_completed && (
                    <button
                      disabled={resetLoading}
                      onClick={async () => {
                        setResetLoading(true);
                        setGoalError(null);
                        try {
                          const res = await repo.resetGoal!();
                          await refreshUser();
                          showToast(
                            res.message || t("personal.goal.resetSuccess"),
                          );
                        } catch (e) {
                          setGoalError(
                            e instanceof Error
                              ? e.message
                              : t("personal.goal.resetFailed"),
                          );
                        } finally {
                          setResetLoading(false);
                        }
                      }}
                      className="brutal-press min-h-[44px] rounded-none border border-border bg-danger-soft px-3 py-1.5 text-xs font-bold text-danger shadow-sm hover:bg-danger/20"
                    >
                      {resetLoading
                        ? t("personal.goal.resetting")
                        : t("personal.goal.reset")}
                    </button>
                  )}
              </div>

              {showGoalForm && (
                <div className="rounded-lg border border-border bg-page-sunken p-4 space-y-3">
                  <div>
                    <label className="label-mono mb-1 block text-ink-muted">
                      {t("personal.goal.targetDaysLabel")}
                    </label>
                    <select
                      value={targetDays}
                      onChange={(e) => setTargetDays(parseInt(e.target.value))}
                      className="w-full rounded-none border border-border bg-panel px-3 py-2 text-sm text-ink shadow-sm focus:border-accent"
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <option key={d} value={d}>
                          {t("personal.goal.daysPerWeek", { count: d })}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-mono mb-1 block text-ink-muted">
                      {t("personal.goal.activityLabel")}
                    </label>
                    <input
                      value={activity}
                      onChange={(e) => setActivity(e.target.value)}
                      className="w-full rounded-none border border-border bg-panel px-3 py-2 text-sm text-ink shadow-sm focus:border-accent"
                      placeholder={t("personal.goal.activityPlaceholder")}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="label-mono mb-1 block text-ink-muted">
                        {t("personal.goal.startDateLabel")}
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full rounded-none border border-border bg-panel px-3 py-2 text-sm text-ink shadow-sm focus:border-accent"
                      />
                    </div>
                    <div>
                      <label className="label-mono mb-1 block text-ink-muted">
                        {t("personal.goal.startHourLabel")}
                      </label>
                      <select
                        value={startHour}
                        onChange={(e) => setStartHour(parseInt(e.target.value))}
                        className="w-full rounded-none border border-border bg-panel px-3 py-2 text-sm text-ink shadow-sm focus:border-accent"
                      >
                        {Array.from({ length: 24 }, (_, i) => (
                          <option key={i} value={i}>
                            {i.toString().padStart(2, "0")}:00
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {goalError && (
                    <p className="text-xs text-danger">{goalError}</p>
                  )}

                  <div className="flex gap-2">
                    <button
                      disabled={goalLoading}
                      onClick={async () => {
                        setGoalLoading(true);
                        setGoalError(null);
                        try {
                          const startPayload: {
                            startDate?: string;
                            startHour?: number;
                          } = {};
                          if (startDate) startPayload.startDate = startDate;
                          if (startHour || startHour === 0)
                            startPayload.startHour = startHour;
                          const res = await repo.setGoal(
                            targetDays,
                            activity || t("personal.goal.defaultActivity"),
                            startPayload,
                          );
                          // Optimistic update: apply goal to local state
                          // immediately so the UI transitions from empty→active
                          // before the server round-trip completes.
                          const optimisticGoal = buildOptimisticGoal(
                            locale,
                            targetDays,
                            activity || t("personal.goal.defaultActivity"),
                            startDate || undefined,
                            startHour,
                          );
                          const optimisticUser: EnrichedReport = {
                            ...localUser,
                            active_goal: optimisticGoal,
                          };
                          localUserRef.current = optimisticUser;
                          setLocalUser(optimisticUser);
                          onUserRefresh?.(optimisticUser);
                          setShowGoalForm(false);
                          showToast(
                            res.message || t("personal.goal.saveSuccess"),
                          );
                          // Sync with server in background - on success the
                          // server data (with real day statuses) replaces
                          // the optimistic goal. On failure we keep the
                          // optimistic state since the goal was saved.
                          try {
                            await refreshUser();
                          } catch {
                            // Goal saved, UI already showing it - silent
                            // background sync failure is acceptable.
                          }
                        } catch (e) {
                          setGoalError(
                            e instanceof Error
                              ? e.message
                              : t("personal.goal.saveFailed"),
                          );
                        } finally {
                          setGoalLoading(false);
                        }
                      }}
                      className="brutal-press min-h-[44px] flex-1 rounded-none border border-border bg-accent px-4 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {goalLoading
                        ? t("personal.goal.saving")
                        : t("personal.goal.save")}
                    </button>
                    <button
                      onClick={() => setShowGoalForm(false)}
                      className="brutal-press min-h-[44px] rounded-none border border-border bg-panel px-4 text-xs font-bold text-ink shadow-sm hover:bg-panel-raised"
                    >
                      {t("common.actions.cancel")}
                    </button>
                  </div>
                  <p className="text-xs text-ink-muted">
                    {t("personal.goal.note")}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Side Quest Hari Ini (kept intact) */}
          <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-ink flex items-center gap-2">
                  <ScrollText className="text-accent" size={18} />
                  {t("personal.quest.title")}
                </h3>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  {t("personal.quest.howTo")}{" "}
                  <span className="font-mono text-ink-soft">
                    /lapor sidequest push-up 24
                  </span>
                  .
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-bold text-ink tabular-nums">
                  {completedSideQuests}/{sideQuests.length}
                </div>
                <div className="label-mono text-[10px] text-ink-muted">
                  {t("personal.quest.completedLabel")}
                </div>
              </div>
            </div>

            {sideQuests.length === 0 ? (
              <div className="rounded-lg border border-border bg-page-sunken p-4 text-center">
                <p className="text-sm text-ink-soft">
                  {t("personal.quest.lockedTitle")}
                </p>
                <p className="text-xs text-ink-muted mt-1 tabular-nums">
                  {t("personal.quest.lockedBody")}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sideQuests.map((quest) => {
                  const done = quest.progress >= quest.target;
                  return (
                    <div
                      key={quest.id}
                      className="rounded-lg border border-border bg-panel-raised shadow-sm p-4"
                    >
                      <div className="flex items-start gap-3">
                        {done ? (
                          <CheckCircle2
                            className="text-positive shrink-0 mt-0.5"
                            size={18}
                          />
                        ) : (
                          <Circle
                            className="text-ink-faint shrink-0 mt-0.5"
                            size={18}
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                            <p className="text-sm font-semibold text-ink">
                              {quest.name}
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-ink-muted">
                                {formatQuestDifficulty(t, quest.difficulty)}
                              </span>
                              <span className="label-mono inline-flex items-center rounded-none border border-border bg-gold-soft px-1.5 py-0.5 text-[10px] text-gold tabular-nums">
                                {t("personal.quest.rewardPoints", {
                                  count: quest.reward_points,
                                })}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-ink-muted mt-1">
                            {t("personal.quest.targetLabel", {
                              target: formatQuestTarget(t, quest, locale),
                            })}
                          </p>
                          <p className="text-xs text-ink-muted mt-1 tabular-nums">
                            {t("personal.quest.progressLabel", {
                              progress: formatQuestProgress(t, quest, locale),
                            })}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right aside - attributes and achievements post incoming */}
        <aside className="space-y-6">
          {/* Job Profile - same layout as public leaderboard click (ProfileModal) */}
          <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="label-mono text-ink-muted">
                {t("personal.job.title")}
              </h3>
              <button
                onClick={async () => {
                  setJobError(null);
                  setShowJobModal(true);
                  if (jobs.length === 0) {
                    setJobsLoading(true);
                    try {
                      const list = await repo.listJobs();
                      setJobs(list);
                    } catch (e) {
                      setJobError(
                        e instanceof Error
                          ? e.message
                          : t("personal.job.loadFailed"),
                      );
                    } finally {
                      setJobsLoading(false);
                    }
                  }
                }}
                className="brutal-press inline-flex min-h-11 items-center rounded-none border border-border bg-panel px-3 text-xs font-bold text-ink shadow-sm hover:bg-panel-raised"
              >
                {t("personal.job.change")}
              </button>
            </div>
            <div className="mb-3 flex items-center gap-3">
              <JobIcon
                jobId={localUser.job_class}
                fallbackIcon={localUser.job_icon}
                className="h-7 w-7 text-2xl"
                animated
              />
              <span
                className={`label-mono inline-flex items-center rounded-none border border-border px-2 py-0.5 text-[10px] ${jobTone(localUser.job_class)}`}
              >
                {localUser.job_name}
              </span>
            </div>
            <p className="text-sm text-ink-soft leading-relaxed">
              {localUser.job_description}
            </p>
            {localUser.job_trait && (
              <div className="mt-3 p-2.5 rounded-lg bg-page-sunken border border-border text-xs text-ink-soft">
                <span className="text-positive font-semibold">
                  {t("personal.job.bonus")}
                </span>{" "}
                {localUser.job_trait}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
            <h3 className="text-lg font-bold tracking-tight text-ink flex items-center gap-2">
              <Bell className="text-accent" size={18} />
              {t("personal.reminder.title")}
            </h3>
            <div className="mt-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p
                  id="mention-preference-label"
                  className="text-sm font-semibold text-ink"
                >
                  {t("personal.reminder.tagLabel")}
                </p>
                <p
                  id="mention-preference-help"
                  className="text-xs text-ink-muted mt-1 leading-relaxed"
                >
                  {t("personal.reminder.tagHelp")}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowMention}
                  aria-labelledby="mention-preference-label"
                  aria-describedby="mention-preference-help"
                  disabled={mentionLoading}
                  onClick={handleMentionToggle}
                  className={`brutal-press relative inline-flex h-10 w-16 items-center rounded-none border border-border p-1 shadow-sm disabled:cursor-not-allowed disabled:opacity-60 ${
                    allowMention ? "bg-accent" : "bg-page-sunken"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`block h-7 w-7 border border-border bg-panel shadow-xs transition-transform ${
                      allowMention ? "translate-x-6" : "translate-x-0"
                    }`}
                  />
                </button>
                <span
                  aria-hidden="true"
                  className="label-mono text-[10px] text-ink-muted"
                >
                  {allowMention
                    ? t("personal.reminder.on")
                    : t("personal.reminder.off")}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
            <h3 className="text-lg font-bold tracking-tight text-ink flex items-center gap-2 mb-4">
              <Activity className="text-accent" size={18} />
              {t("personal.attributes.title")}
            </h3>
            <div className="space-y-4">
              {[
                {
                  icon: Swords,
                  label: "STR",
                  hint: t("personal.attributes.str"),
                  value: clampAttribute(localUser.str),
                },
                {
                  icon: Zap,
                  label: "STA",
                  hint: t("personal.attributes.sta"),
                  value: clampAttribute(localUser.sta),
                },
                {
                  icon: Shield,
                  label: "AGI",
                  hint: t("personal.attributes.agi"),
                  value: clampAttribute(localUser.agi),
                },
                {
                  icon: Heart,
                  label: "VIT",
                  hint: t("personal.attributes.vit"),
                  value: clampAttribute(localUser.vit),
                },
                {
                  icon: Mountain,
                  label: "END",
                  hint: t("personal.attributes.end"),
                  value: clampAttribute(localUser.end),
                },
                {
                  icon: Moon,
                  label: "LUK",
                  hint: t("personal.attributes.luk"),
                  value: clampAttribute(localUser.luk),
                },
              ].map((stat) => {
                const Icon = stat.icon;
                const width = attributeBarWidth(stat.value);
                return (
                  <div key={stat.label}>
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="flex items-center gap-2">
                        <Icon
                          size={20}
                          className="rounded-none border border-border bg-accent-soft p-[3px] text-accent shadow-sm"
                        />
                        <span className="text-xs font-bold text-ink">
                          {stat.label}
                        </span>
                        <span className="label-mono text-[10px] text-ink-muted">
                          {stat.hint}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-ink tabular-nums">
                        {stat.value}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-page-sunken overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-500"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
            <h3 className="text-lg font-bold tracking-tight text-ink flex items-center gap-2 mb-4">
              <TrendingUp className="text-accent" size={18} />
              {t("personal.seasonSummary.title")}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                label={t("personal.seasonSummary.goalsCompleted")}
                value={formatNumber(localUser.goals_completed, locale)}
                tone="text-gold"
              />
              <StatCard
                label={t("personal.seasonSummary.sideQuests")}
                value={formatNumber(localUser.seasonal_side_quests, locale)}
                tone="text-positive"
              />
              <StatCard
                label={t("personal.seasonSummary.activeDaysSeason")}
                value={formatNumber(localUser.seasonal_activity_count, locale)}
                tone="text-info"
              />
              <StatCard
                label={t("personal.seasonSummary.totalActiveDays")}
                value={formatNumber(localUser.total_active_days, locale)}
              />
            </div>
          </section>

          <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
            <h3 className="text-lg font-bold tracking-tight text-ink flex items-center gap-2 mb-4">
              <Award className="text-accent" size={18} />
              {t("personal.achievements.title")}
            </h3>
            {allBadges.length === 0 ? (
              <p className="text-xs text-ink-muted">
                {t("personal.achievements.empty")}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {localUser.achievements.map((badge) => (
                  <span
                    key={`life-${badge}`}
                    className="label-mono inline-flex items-center gap-1 rounded-none border border-border bg-gold-soft px-2 py-0.5 text-[10px] text-gold"
                  >
                    <Award size={11} /> {badge}
                  </span>
                ))}
                {localUser.seasonal_achievements.map((badge) => (
                  <span
                    key={`season-${badge}`}
                    className="label-mono inline-flex items-center gap-1 rounded-none border border-border bg-info-soft px-2 py-0.5 text-[10px] text-info"
                  >
                    <Award size={11} /> {badge}
                  </span>
                ))}
              </div>
            )}
          </section>

          <StravaConnectPanel onMessage={showToast} />
        </aside>
      </div>

      <div className="mt-6 border-t border-border-soft pt-4">
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-none px-3 text-sm font-bold text-ink-muted hover:text-danger hover:bg-danger-soft"
        >
          <LogOut size={16} />
          {t("personal.page.logout")}
        </button>
      </div>

      {showJobModal && (
        <JobPickerModal
          jobs={jobs}
          loading={jobsLoading}
          error={jobError}
          currentJobId={localUser.job_class}
          selecting={jobLoading}
          onSelect={async (jobId: string) => {
            setJobLoading(true);
            setJobError(null);
            try {
              const res = await repo.selectJob(jobId);
              await refreshUser();
              setShowJobModal(false);
              showToast(res.message || t("personal.job.changeSuccess"));
            } catch (e) {
              setJobError(
                e instanceof Error
                  ? e.message
                  : t("personal.job.changeFailed"),
              );
            } finally {
              setJobLoading(false);
            }
          }}
          onClose={() => {
            setShowJobModal(false);
            setJobError(null);
          }}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
